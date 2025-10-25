'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Modal } from 'bootstrap';
import { useAuth } from '@/contexts/auth-context';
import { useAuthGuard } from '@/hooks/useAuthGuard';

import { Calendario, listCalendarios, crearCalendario, actualizarCalendario } from '@/lib/calendarios';
import { Bloque, listBloques, crearBloque, actualizarBloque, eliminarBloque } from '@/lib/bloques';

// ---------- helpers tiempo ----------
function toMin(hhmm: string | undefined | null): number | null {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}
function toHHMM(mins: number | null): string {
  if (mins == null || Number.isNaN(mins)) return '';
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
function diffMinutes(start: string, end: string): number | null {
  const a = toMin(start), b = toMin(end);
  if (a == null || b == null) return null;
  if (b < a) return null;
  return b - a;
}

type BlockForm = {
  num_bloque: number;
  hora_ini: string;   // requerido
  hora_fin: string;   // opcional (auto)
  duracion: number;   // opcional (auto, min)
};

const EMPTY_BLOCK: BlockForm = { num_bloque: 1, hora_ini: '', hora_fin: '', duracion: 45 };

type CalForm = {
  periodo: number;
  hora_inicio: string;
  duracion_bloque_min: number;
  dias_habiles: number;
};
const EMPTY_CAL: CalForm = { periodo: new Date().getFullYear(), hora_inicio: '07:00', duracion_bloque_min: 45, dias_habiles: 6 };

export default function BloquesPage() {
  // Solo Jefe de Carrera
  useAuthGuard(['Jefe de Carrera']);
  const { user, ready } = useAuth();
  const router = useRouter();

  const [cals, setCals] = useState<Calendario[]>([]);
  const [cal, setCal] = useState<Calendario | null>(null);
  const [bloques, setBloques] = useState<Bloque[]>([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  // ----- modal bloque -----
  const modalRef = useRef<HTMLDivElement>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Bloque | null>(null);
  const [bf, setBf] = useState<BlockForm>(EMPTY_BLOCK);

  useEffect(() => { if (modalRef.current) setModal(Modal.getOrCreateInstance(modalRef.current)); }, []);
  const openModal = () => modal?.show();
  const closeModal = () => modal?.hide();

  // ----- modal calendario -----
  const calModalRef = useRef<HTMLDivElement>(null);
  const [calModal, setCalModal] = useState<Modal | null>(null);
  const [calSaving, setCalSaving] = useState(false);
  const [cf, setCf] = useState<CalForm>(EMPTY_CAL);
  useEffect(() => { if (calModalRef.current) setCalModal(Modal.getOrCreateInstance(calModalRef.current)); }, []);
  const openCalModal = () => calModal?.show();
  const closeCalModal = () => calModal?.hide();

  // Carga inicial
  useEffect(() => {
    if (!ready) return;
    if (!user) return router.replace('/login');
    (async () => {
      try {
        const data = await listCalendarios();
        setCals(data);
        setCal(data[0] ?? null);
      } catch {
        setError('No se pudo cargar calendarios.');
      }
    })();
  }, [ready, user, router]);

  // Cargar bloques del calendario seleccionado
  useEffect(() => {
    if (!cal) { setBloques([]); return; }
    (async () => {
      try {
        const bs = await listBloques(cal.id);
        setBloques(bs);
      } catch {
        setError('No se pudo cargar bloques del calendario.');
      }
    })();
  }, [cal]);

  // ----------- búsqueda simple -----------
  const filtrados = useMemo(() => {
    const s = q.trim().toLowerCase();
    return bloques.filter(b =>
      (`${b.num_bloque} ${b.hora_ini} ${b.hora_fin}`).toLowerCase().includes(s)
    ).sort((a, b) => a.num_bloque - b.num_bloque);
  }, [bloques, q]);

  // ----------- abrir modal bloque -----------
  function nuevoBloque() {
    if (!cal) return;
    const base = cal?.duracion_bloque_min ?? 45;
    const nextN = (bloques.length ? Math.max(...bloques.map(b => b.num_bloque)) + 1 : 1);
    setEditing(null);
    setBf({ num_bloque: nextN, hora_ini: cal.hora_inicio ?? '07:00', hora_fin: '', duracion: base });
    setError('');
    openModal();
  }
  function editarBloque(b: Bloque) {
    setEditing(b);
    const dur = diffMinutes(b.hora_ini, b.hora_fin) ?? (cal?.duracion_bloque_min ?? 45);
    setBf({ num_bloque: b.num_bloque, hora_ini: b.hora_ini, hora_fin: b.hora_fin, duracion: dur });
    setError('');
    openModal();
  }

  // ----------- lógica de prioridad (Inicio > Fin > Duración) -----------
  function onChangeInicio(v: string) {
    const inicio = v;
    let fin = bf.hora_fin;
    let dur = bf.duracion;

    if (fin) {                // si hay fin, recalculo duración a partir de inicio & fin
      const d = diffMinutes(inicio, fin);
      if (d == null) { dur = 0; } else { dur = d; }
    } else if (dur) {         // si no hay fin pero hay duración, calculo fin
      const start = toMin(inicio);
      if (start != null) fin = toHHMM(start + dur);
    }
    setBf({ ...bf, hora_ini: inicio, hora_fin: fin, duracion: dur });
  }

  function onChangeFin(v: string) {
    const inicio = bf.hora_ini;
    const fin = v;
    let dur = bf.duracion;

    if (inicio) {             // prioridad: mantenemos inicio; al cambiar fin, ajusto duración
      const d = diffMinutes(inicio, fin);
      if (d == null) { dur = 0; } else { dur = d; }
    }
    setBf({ ...bf, hora_fin: fin, duracion: dur });
  }

  function onChangeDuracion(v: string) {
    const inicio = bf.hora_ini;
    const dur = Math.max(0, Number(v) || 0);
    let fin = bf.hora_fin;

    if (inicio) {            // si hay inicio, duración define el fin (fin < inicio se corrige)
      const start = toMin(inicio);
      if (start != null) fin = toHHMM(start + dur);
    }
    setBf({ ...bf, duracion: dur, hora_fin: fin });
  }

  // ----------- guardar bloque -----------
  async function onGuardarBloque(e: React.FormEvent) {
    e.preventDefault();
    if (!cal) return;

    // Validación: inicio requerido y (fin o duración)
    if (!bf.hora_ini || (!bf.hora_fin && !bf.duracion)) {
      setError('Proporcione hora inicio y (hora fin o duración).');
      return;
    }

    // Coherencia final
    let hora_fin = bf.hora_fin;
    if (!hora_fin && bf.duracion && bf.hora_ini) {
      const start = toMin(bf.hora_ini)!;
      hora_fin = toHHMM(start + bf.duracion);
    }
    const d = diffMinutes(bf.hora_ini, hora_fin!);
    if (d == null || d <= 0) {
      setError('La hora fin debe ser mayor que la hora inicio.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await actualizarBloque(editing.id, {
          num_bloque: bf.num_bloque,
          hora_ini: bf.hora_ini,
          hora_fin: hora_fin!,
        });
      } else {
        await crearBloque({
          calendario: cal.id,
          num_bloque: bf.num_bloque,
          hora_ini: bf.hora_ini,
          hora_fin: hora_fin!,
        });
      }
      setBloques(await listBloques(cal.id));
      closeModal();
    } catch (err: any) {
      const msg = err?.response?.data
        ? (typeof err.response.data === 'string' ? err.response.data : JSON.stringify(err.response.data))
        : 'Error al guardar el bloque.';
      setError(msg);
    } finally { setSaving(false); }
  }

  async function onDeleteBloque(b: Bloque) {
    if (!confirm(`¿Eliminar bloque #${b.num_bloque} (${b.hora_ini}–${b.hora_fin})?`)) return;
    try {
      await eliminarBloque(b.id);
      if (cal) setBloques(await listBloques(cal.id));
    } catch { alert('No se pudo eliminar.'); }
  }

  // ----------- crear/editar calendario -----------
  function nuevoCalendario() {
    setCf(EMPTY_CAL);
    openCalModal();
  }
  function editarCalendario() {
    if (!cal) return;
    setCf({
      periodo: cal.periodo,
      hora_inicio: cal.hora_inicio,
      duracion_bloque_min: cal.duracion_bloque_min ?? 45,
      dias_habiles: cal.dias_habiles ?? 6,
    });
    openCalModal();
  }

  async function onGuardarCalendario(e: React.FormEvent) {
    e.preventDefault();
    setCalSaving(true);
    try {
      if (cal) {
        const upd = await actualizarCalendario(cal.id, {
          periodo: cf.periodo,
          hora_inicio: cf.hora_inicio,
          duracion_bloque_min: cf.duracion_bloque_min,
          dias_habiles: cf.dias_habiles,
        });
        const all = await listCalendarios();
        setCals(all);
        setCal(all.find(x => x.id === upd.id) ?? upd);
      } else {
        const nuevo = await crearCalendario({
          periodo: cf.periodo,
          hora_inicio: cf.hora_inicio,
          duracion_bloque_min: cf.duracion_bloque_min,
          dias_habiles: cf.dias_habiles,
        });
        const all = await listCalendarios();
        setCals(all);
        setCal(all.find(x => x.id === nuevo.id) ?? nuevo);
      }
      closeCalModal();
    } catch {
      alert('No se pudo guardar el calendario.');
    } finally { setCalSaving(false); }
  }

  return (
    <>
      {/* Header y selector de calendario */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="mb-0">Bloques horarios</h3>
          <small className="text-muted">Configura hora inicio, fin y duración (base 45’)</small>
        </div>
        <div className="d-flex gap-2">
          <select
            className="form-select"
            style={{ minWidth: 220 }}
            value={cal?.id ?? ''}
            onChange={e => setCal(cals.find(x => x.id === Number(e.target.value)) ?? null)}
          >
            <option value="">— Selecciona calendario —</option>
            {cals.map(c => (
              <option key={c.id} value={c.id}>Periodo {c.periodo} • Inicio {c.hora_inicio} • Base {c.duracion_bloque_min ?? 45}’</option>
            ))}
          </select>
          <button className="btn btn-outline-secondary" onClick={editarCalendario} disabled={!cal}>Editar calendario</button>
          <button className="btn btn-primary" onClick={nuevoCalendario}>+ Nuevo calendario</button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Buscador + nuevo */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div className="input-group" style={{ maxWidth: 360 }}>
          <span className="input-group-text">🔎</span>
          <input className="form-control" placeholder="Buscar por #, inicio o fin" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <button className="btn btn-success" onClick={nuevoBloque} disabled={!cal}>+ Nuevo bloque</button>
      </div>

      {/* Tabla bloques */}
      <div className="card shadow-sm">
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>#</th>
                <th>Inicio</th>
                <th>Fin</th>
                <th>Duración</th>
                <th className="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map(b => (
                <tr key={b.id}>
                  <td>{b.num_bloque}</td>
                  <td>{b.hora_ini}</td>
                  <td>{b.hora_fin}</td>
                  <td>{diffMinutes(b.hora_ini, b.hora_fin) ?? 0} min</td>
                  <td className="text-end">
                    <div className="btn-group">
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => editarBloque(b)}>Editar</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => onDeleteBloque(b)}>Eliminar</button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtrados.length && (
                <tr><td colSpan={5} className="text-center text-muted py-4">Sin bloques</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Bloque */}
      <div className="modal fade" id="blkModal" tabIndex={-1} aria-hidden="true" ref={modalRef}>
        <div className="modal-dialog">
          <div className="modal-content">
            <form onSubmit={onGuardarBloque}>
              <div className="modal-header">
                <h5 className="modal-title">{editing ? 'Editar bloque' : 'Nuevo bloque'}</h5>
                <button type="button" className="btn-close" onClick={() => modal?.hide()} />
              </div>
              <div className="modal-body">
                {error && <div className="alert alert-danger">{error}</div>}
                <div className="row g-3">
                  <div className="col-4">
                    <label className="form-label"># Bloque</label>
                    <input type="number" min={1} className="form-control"
                      value={bf.num_bloque}
                      onChange={(e) => setBf({ ...bf, num_bloque: Math.max(1, Number(e.target.value) || 1) })}
                      required />
                  </div>

                  <div className="col-4">
                    <label className="form-label">Hora inicio</label>
                    <input type="time" className="form-control"
                      step={60}
                      value={bf.hora_ini}
                      onChange={(e) => onChangeInicio(e.target.value)}
                      required />
                  </div>

                  <div className="col-4">
                    <label className="form-label">Hora fin</label>
                    <input type="time" className="form-control"
                      step={60}
                      value={bf.hora_fin}
                      onChange={(e) => onChangeFin(e.target.value)} />
                  </div>

                  <div className="col-12">
                    <label className="form-label">Duración (min)</label>
                    <input type="number" min={0} className="form-control"
                      value={bf.duracion}
                      onChange={(e) => onChangeDuracion(e.target.value)} />
                    <div className="form-text">
                      Escribe **dos** campos y el tercero se completa solo.  
                      Prioridad: <strong>Inicio</strong> &gt; <strong>Fin</strong> &gt; <strong>Duración</strong>.
                    </div>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => modal?.hide()}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Modal Calendario */}
      <div className="modal fade" id="calModal" tabIndex={-1} aria-hidden="true" ref={calModalRef}>
        <div className="modal-dialog">
          <div className="modal-content">
            <form onSubmit={onGuardarCalendario}>
              <div className="modal-header">
                <h5 className="modal-title">{cal ? 'Editar calendario' : 'Nuevo calendario'}</h5>
                <button type="button" className="btn-close" onClick={closeCalModal} />
              </div>
              <div className="modal-body">
                <div className="row g-3">
                  <div className="col-4">
                    <label className="form-label">Periodo</label>
                    <input type="number" className="form-control" value={cf.periodo}
                      onChange={(e) => setCf({ ...cf, periodo: Number(e.target.value) || new Date().getFullYear() })} required />
                  </div>
                  <div className="col-4">
                    <label className="form-label">Hora inicio base</label>
                    <input type="time" step={60} className="form-control" value={cf.hora_inicio}
                      onChange={(e) => setCf({ ...cf, hora_inicio: e.target.value })} required />
                  </div>
                  <div className="col-4">
                    <label className="form-label">Duración base (min)</label>
                    <input type="number" min={1} className="form-control" value={cf.duracion_bloque_min}
                      onChange={(e) => setCf({ ...cf, duracion_bloque_min: Math.max(1, Number(e.target.value) || 45) })} />
                  </div>
                  <div className="col-12">
                    <label className="form-label">Días hábiles</label>
                    <input type="number" min={1} max={7} className="form-control" value={cf.dias_habiles}
                      onChange={(e) => setCf({ ...cf, dias_habiles: Math.min(7, Math.max(1, Number(e.target.value) || 6)) })} />
                  </div>
                </div>
                <div className="form-text mt-2">Si no especificas nada, la duración base será 45’.</div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeCalModal}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={calSaving}>{calSaving ? 'Guardando…' : 'Guardar'}</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
