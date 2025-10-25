'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useAuthGuard } from '@/hooks/useAuthGuard';

import { listCalendarios } from '@/lib/calendarios';
import { listBloques } from '@/lib/bloques';
import { listDocentes } from '@/lib/docentes';
import {
  listMarcas,
  guardarDiferencias,
  keyDB,
  MarcaGrilla,
} from '@/lib/disponibilidad-grilla';


function toMin(hhmm: string) { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; }
function toHHMM(mins: number) { const h = Math.floor(mins / 60), m = mins % 60;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`; }

export default function DisponibilidadDocentePage() {
  useAuthGuard(['Docente']);
  const { user, ready } = useAuth();
  const router = useRouter();

  const [docenteId, setDocenteId] = useState<number|null>(null);
  const [diasHabiles, setDiasHabiles] = useState(6);
  const [bloquesLabels, setBloquesLabels] = useState<string[]>([]);
  const [existentes, setExistentes] = useState<MarcaGrilla[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');


  useEffect(() => {
    if (!ready) return;
    if (!user) { router.replace('/login'); return; }
    (async () => {
      try {
        const docentes = await listDocentes();
        const yo = docentes.find(d => (d as any).usuario === user.id);
        if (!yo) { setError('Tu usuario no está vinculado a un docente.'); setLoading(false); return; }
        setDocenteId(yo.id);

        const cals = await listCalendarios();
        const cal = cals[0];
        const dias = cal?.dias_habiles ?? 6;
        setDiasHabiles(dias);

        let labels: string[] = [];
        if (cal) {
          const bs = await listBloques(cal.id);
          if (bs.length) labels = bs.sort((a,b)=>a.num_bloque-b.num_bloque).map(b => `${b.hora_ini}–${b.hora_fin}`);
        }
        if (!labels.length) {
          const start = toMin('07:00'), end = toMin('22:00'), step = 45;
          const n = Math.floor((end - start) / step);
          labels = Array.from({length: n}, (_,i)=>{
            const a = start + i*step, b = a + step;
            return `${toHHMM(a)}–${toHHMM(b)}`;
          });
        }
        setBloquesLabels(labels);

        const todas = await listMarcas();
        const mias = todas.filter(m => m.docente === yo.id);
        setExistentes(mias);
        const s = new Set<string>();
        for (const m of mias) s.add(m.valor);
        setSel(s);
      } catch {
        setError('No se pudo cargar la disponibilidad.');
      } finally { setLoading(false); }
    })();
  }, [ready, user, router]);

  const dias = useMemo(() => (['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']).slice(0, diasHabiles), [diasHabiles]);

  function toggle(d: number, b: number) {
    const k = keyDB(d, b);
    const s = new Set(sel);
    s.has(k) ? s.delete(k) : s.add(k);
    setSel(s);
  }

  async function onGuardar() {
    if (!docenteId) return;
    setSaving(true);
    setError('');
    try {
      await guardarDiferencias(docenteId, existentes, sel);
      setExistentes(Array.from(sel).map(v => ({ id: 0, docente: docenteId, tipo: '', valor: v } as any)));
    } catch {
      setError('No se pudo guardar tu disponibilidad.');
    } finally { setSaving(false); }
  }

  if (loading) {
    return <div className="p-4 d-flex align-items-center gap-2">
      <div className="spinner-border" role="status" aria-hidden="true" /><span>Cargando…</span>
    </div>;
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h3 className="mb-0">Mi disponibilidad</h3>
          <small className="text-muted">Marca bloques de 45’ desde 07:00 (o los del calendario activo).</small>
        </div>
        <button className="btn btn-primary" onClick={onGuardar} disabled={saving || !docenteId}>
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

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
                    const d = di + 1, b = bi + 1;
                    const k = keyDB(d, b);
                    const activo = sel.has(k);
                    return (
                      <td key={d} className="text-center">
                        <button
                          type="button"
                          className={`btn btn-sm ${activo ? 'btn-success' : 'btn-outline-secondary'}`}
                          onClick={() => toggle(d, b)}
                        >
                          {activo ? '✓' : ''}
                        </button>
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
