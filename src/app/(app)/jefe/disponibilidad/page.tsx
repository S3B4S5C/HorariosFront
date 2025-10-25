'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useAuthGuard } from '@/hooks/useAuthGuard';

import { listDocentes, Docente } from '@/lib/docentes';
import { listCalendarios } from '@/lib/calendarios';
import { listBloques } from '@/lib/bloques';
import { listMarcas, keyDB } from '@/lib/disponibilidad-grilla';

function toMin(hhmm: string) { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; }
function toHHMM(mins: number) { const h = Math.floor(mins / 60), m = mins % 60;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`; }

export default function DisponibilidadJefaturaPage() {
  useAuthGuard(['Jefe de Carrera']);
  const { user, ready } = useAuth();
  const router = useRouter();

  const [docentes, setDocentes] = useState<Docente[]>([]);
  const [docenteId, setDocenteId] = useState<number|''>('');
  const [diasHabiles, setDiasHabiles] = useState(6);
  const [bloquesLabels, setBloquesLabels] = useState<string[]>([]);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ready) return;
    if (!user) { router.replace('/login'); return; }
    (async () => {
      const ds = await listDocentes();
      setDocentes(ds);
      setDocenteId(ds[0]?.id ?? '');
      const cals = await listCalendarios();
      const cal = cals[0];
      setDiasHabiles(cal?.dias_habiles ?? 6);
      let labels: string[] = [];
      if (cal) {
        const bs = await listBloques(cal.id);
        if (bs.length) labels = bs.sort((a,b)=>a.num_bloque-b.num_bloque).map(b=>`${b.hora_ini}–${b.hora_fin}`);
      }
      if (!labels.length) {
        const start = toMin('07:00'), end = toMin('22:00'), step = 45, n = Math.floor((end-start)/step);
        labels = Array.from({length:n}, (_,i)=>`${toHHMM(start+i*step)}–${toHHMM(start+(i+1)*step)}`);
      }
      setBloquesLabels(labels);
      setLoading(false);
    })();
  }, [ready, user, router]);

  useEffect(() => {
    if (!docenteId) { setSelectedKeys(new Set()); return; }
    (async () => {
      const all = await listMarcas();
      const mias = all.filter(x => x.docente === docenteId);
      const s = new Set<string>();
      for (const m of mias) s.add(m.valor);
      setSelectedKeys(s);
    })();
  }, [docenteId]);

  const dias = useMemo(() => (['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']).slice(0, diasHabiles), [diasHabiles]);

  if (loading) return <div className="p-4"><div className="spinner-border" /> Cargando…</div>;

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h3 className="mb-0">Disponibilidad de docentes</h3>
          <small className="text-muted">Vista de grilla por docente</small>
        </div>
        <select className="form-select" style={{minWidth:280}} value={docenteId}
          onChange={(e)=>setDocenteId(Number(e.target.value))}>
          {docentes.map(d => <option key={d.id} value={d.id}>{d.nombre_completo || d.username}</option>)}
        </select>
      </div>

      <div className="card shadow-sm">
        <div className="table-responsive">
          <table className="table table-sm align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th style={{width:120}}>Bloque</th>
                {dias.map((d, i) => <th key={i} className="text-center">{d}</th>)}
              </tr>
            </thead>
            <tbody>
              {bloquesLabels.map((lbl, bi) => (
                <tr key={bi}>
                  <td className="text-muted">{lbl}</td>
                  {dias.map((_, di) => {
                    const k = keyDB(di+1, bi+1);
                    const activo = selectedKeys.has(k);
                    return (
                      <td key={di} className="text-center">
                        <span className={`badge ${activo ? 'bg-success' : 'bg-secondary'}`}>{activo ? 'Disp.' : '—'}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
              {!bloquesLabels.length && (
                <tr><td colSpan={dias.length+1} className="text-center text-muted py-4">Sin bloques definidos.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
