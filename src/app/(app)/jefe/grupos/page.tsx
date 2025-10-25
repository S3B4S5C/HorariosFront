'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Modal } from 'bootstrap';
import { useAuthGuard } from '@/hooks/useAuthGuard';
import { useAuth } from '@/contexts/auth-context';

import {
  Grupo,
  listGrupos,
  crearGrupoConOferta, // NUEVO
  actualizarGrupo,
  eliminarGrupo,
} from '@/lib/grupos';
import { PlanEstudio, getPlanActual, listPlanes } from '@/lib/planes';
import { SemestrePlan, listSemestresDePlan } from '@/lib/semestresPlan';

// ===== NUEVOS helpers de catálogos para selects =====
import { Asignatura, listAsignaturas } from '@/lib/asignaturas';
import { Docente, listDocentes } from '@/lib/docentes';
import { listCalendarios } from '@/lib/calendarios';

// Mapping local (no endpoint en el OpenAPI para turnos)
const TURNOS: Record<number, string> = { 1: 'Mañana', 2: 'Tarde', 3: 'Noche' };
const TURNO_KEYS = Object.keys(TURNOS).map(Number);
const TURNO_LETRA: Record<number, string> = { 1: 'M', 2: 'T', 3: 'N' };

type Filtros = { plan?: number; semestre_plan?: number; turno?: number; q?: string };

type FormState = {
  // Grupo
  plan: number | '';
  semestre_plan: number | '';
  turno: number | '';
  nombre: string;
  codigo: string;
  capacidad: number | '';

  // Oferta (mínimos requeridos por el endpoint)
  periodo: number | '';
  asignatura: number | '';
  docente: number | ''; // opcional, se envía null si va vacío

  // Oferta (valores operativos, con defaults razonables)
  sesion_teoria_semana: number | '';
  practica_semana: number | '';
  duracion_bloque_teoria: number | '';
  duracion_bloque_practica: number | '';
  estado: string;
};

const EMPTY: FormState = {
  // Grupo
  plan: '' as any,
  semestre_plan: '' as any,
  turno: '' as any,
  nombre: '',
  codigo: '',
  capacidad: 25,

  // Oferta (IDs)
  periodo: '' as any,
  asignatura: '' as any,
  docente: '' as any,

  // Oferta (operativos)
  sesion_teoria_semana: 2,
  practica_semana: 1,
  duracion_bloque_teoria: 1,
  duracion_bloque_practica: 2,
  estado: 'planificada',
};

export default function GruposPage() {
  useAuthGuard(['Jefe de Carrera']);
  const { ready, user } = useAuth();
  const router = useRouter();

  // Datos
  const [planes, setPlanes] = useState<PlanEstudio[]>([]);
  const [planActual, setPlanActual] = useState<PlanEstudio | null>(null);
  const [semestres, setSemestres] = useState<SemestrePlan[]>([]);
  const [rows, setRows] = useState<Grupo[]>([]);

  // ===== NUEVOS catálogos para selects =====
  const [asignaturas, setAsignaturas] = useState<Asignatura[]>([]);
  const [docentes, setDocentes] = useState<Docente[]>([]);
  const [periodos, setPeriodos] = useState<number[]>([]); // únicos desde /calendarios/

  // Estado UI
  const [filtros, setFiltros] = useState<Filtros>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Crear/editar
  const [editing, setEditing] = useState<Grupo | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);

  // Modal crear/editar
  const modalRef = useRef<HTMLDivElement>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  useEffect(() => { if (modalRef.current) setModal(Modal.getOrCreateInstance(modalRef.current)); }, []);
  const openModal = () => modal?.show();
  const closeModal = () => modal?.hide();

  // Modal sugerencias
  const sugRef = useRef<HTMLDivElement>(null);
  const [sugModal, setSugModal] = useState<Modal | null>(null);
  useEffect(() => { if (sugRef.current) setSugModal(Modal.getOrCreateInstance(sugRef.current)); }, []);
  const openSug = () => sugModal?.show();
  const closeSug = () => sugModal?.hide();

  // Estado sugerencias (incluye datos de oferta)
  const [sug, setSug] = useState({
    plan: '' as any as number | '',
    semestre_plan: '' as any as number | '',
    turno: 1,
    inscritos: 0,
    capacidadBase: 25,
    prefijoCodigo: 'G',

    // Oferta mínima
    periodo: '' as any as number | '',
    asignatura: '' as any as number | '',
    docente: '' as any as number | '',

    // Operativos de oferta
    sesion_teoria_semana: 2,
    practica_semana: 1,
    duracion_bloque_teoria: 1,
    duracion_bloque_practica: 2,
    estado: 'planificada',
  });

  const sugeridos = useMemo(() => {
    const base = Number(sug.capacidadBase) || 25;
    const inscritos = Number(sug.inscritos) || 0;
    return Math.max(0, Math.ceil(inscritos / base));
  }, [sug]);

  // Cargar plan actual + planes
  useEffect(() => {
    if (!ready) return;
    if (!user) return router.replace('/login');

    (async () => {
      try {
        setError('');
        const [vigente, lista] = await Promise.all([
          getPlanActual().catch(() => null),
          listPlanes({ ordering: '-anio' }),
        ]);
        setPlanes(lista);
        const pick = vigente ?? lista[0] ?? null;
        setPlanActual(pick);
        setFiltros(f => ({ ...f, plan: pick?.id }));
      } catch {
        setError('No se pudieron cargar los planes.');
      }
    })();
  }, [ready, user, router]);

  // ===== Cargar catálogos para selects (Asignaturas, Docentes, Periodos) =====
  useEffect(() => {
    if (!ready) return;
    (async () => {
      try {
        const [asigs, docs, cals] = await Promise.all([
          listAsignaturas(),
          listDocentes(),
          listCalendarios(),
        ]);
        setAsignaturas(asigs);
        setDocentes(docs);
        const uniques = Array.from(new Set(cals.map((c: any) => c.periodo))).sort((a, b) => b - a);
        setPeriodos(uniques);
      } catch {
        setError('No se pudieron cargar catálogos (asignaturas/docentes/periodos).');
      }
    })();
  }, [ready]);

  // Default de periodo en sugerencias (si no hay)
  useEffect(() => {
    if (periodos.length && !sug.periodo) {
      setSug(v => ({ ...v, periodo: periodos[0] as any }));
    }
  }, [periodos, sug.periodo]);

  // Cargar semestres cuando cambia el plan en filtros
  useEffect(() => {
    if (!filtros.plan) { setSemestres([]); return; }
    (async () => {
      try {
        const data = await listSemestresDePlan(filtros.plan);
        setSemestres(data);
      } catch {
        setError('No se pudieron cargar los semestres del plan.');
        setSemestres([]);
      }
    })();
  }, [filtros.plan]);

  // Cargar lista de grupos con filtros remotos
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError('');
        const data = await listGrupos({
          codigo: filtros.q || undefined,
          turno: filtros.turno || undefined,
          semestre_plan: filtros.semestre_plan || undefined,
        });
        setRows(data);
      } catch {
        setError('No se pudo cargar la lista de grupos.');
      } finally {
        setLoading(false);
      }
    })();
  }, [filtros.q, filtros.turno, filtros.semestre_plan]);

  // Buscar local por nombre/código (además del filtro remoto por código)
  const visibles = useMemo(() => {
    const s = (filtros.q ?? '').toLowerCase().trim();
    if (!s) return rows;
    return rows.filter(r => (r.codigo + ' ' + r.nombre).toLowerCase().includes(s));
  }, [rows, filtros.q]);

  // Helpers
  const semestresById = useMemo(() => Object.fromEntries(semestres.map(s => [s.id, s])), [semestres]);

  // ---- CRUD ----
  function nuevo() {
    setEditing(null);
    const planSel = filtros.plan ?? planActual?.id ?? '';
    setForm({
      ...EMPTY,
      plan: planSel as any,
      semestre_plan: '' as any,
      turno: '' as any,
      capacidad: 25,
      periodo: (periodos[0] ?? '') as any, // default al más reciente
    });
    openModal();
  }

  function editar(row: Grupo) {
    const planSel = filtros.plan ?? planActual?.id ?? '';
    setEditing(row);
    setForm(prev => ({
      ...EMPTY,
      // Grupo desde row
      plan: planSel as any,
      semestre_plan: (row.semestre_plan ?? '') as any,
      turno: row.turno as any,
      nombre: row.nombre,
      codigo: row.codigo,
      capacidad: (row.capacidad ?? 25) as any,
      // Oferta queda con defaults (la edición sigue siendo solo del grupo)
    }));
    openModal();
  }

  async function refreshListaActual() {
    const data = await listGrupos({
      codigo: filtros.q || undefined,
      turno: filtros.turno || undefined,
      semestre_plan: filtros.semestre_plan || undefined,
    });
    setRows(data);
  }

  async function onGuardar(ev: React.FormEvent) {
    ev.preventDefault();
    setSaving(true);
    setError('');

    // Payload del grupo
    const grupoPayload = {
      semestre_plan: form.semestre_plan === '' ? null : Number(form.semestre_plan),
      turno: Number(form.turno),
      nombre: (form.nombre || '').trim(),
      codigo: (form.codigo || '').trim(),
      capacidad: form.capacidad === '' ? 25 : Number(form.capacidad),
    };

    if (!grupoPayload.turno || !grupoPayload.nombre || !grupoPayload.codigo) {
      setSaving(false);
      setError('Completa turno, nombre y código (semestre es opcional).');
      return;
    }

    try {
      if (editing) {
        // La edición sigue siendo sobre el grupo
        await actualizarGrupo(editing.id, grupoPayload);
      } else {
        // ===== SIEMPRE crear Grupo + Oferta =====
        if (!form.periodo || !form.asignatura) {
          setSaving(false);
          setError('Debes indicar Periodo y Asignatura para crear la oferta.');
          return;
        }
        await crearGrupoConOferta({
          periodo: Number(form.periodo),
          asignatura: Number(form.asignatura),
          docente: form.docente === '' ? null : Number(form.docente),
          sesion_teoria_semana: Number(form.sesion_teoria_semana) || 0,
          practica_semana: Number(form.practica_semana) || 0,
          duracion_bloque_teoria: Number(form.duracion_bloque_teoria) || 0,
          duracion_bloque_practica: Number(form.duracion_bloque_practica) || 0,
          estado: form.estado || 'planificada',
          grupo: grupoPayload,
        });
      }
      await refreshListaActual();
      closeModal();
    } catch (err: any) {
      const msg = err?.response?.data
        ? (typeof err.response.data === 'string' ? err.response.data : JSON.stringify(err.response.data))
        : 'Error al guardar.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(row: Grupo) {
    if (!confirm(`¿Eliminar grupo ${row.codigo} – ${row.nombre}?`)) return;
    try {
      await eliminarGrupo(row.id);
      setRows(prev => prev.filter(r => r.id !== row.id));
    } catch {
      alert('No se pudo eliminar el grupo.');
    }
  }

  // ---- Sugerencias (1/25) ----
  useEffect(() => {
    if (!sug.plan && filtros.plan) setSug(v => ({ ...v, plan: filtros.plan! }));
  }, [filtros.plan, sug.plan]);

  useEffect(() => {
    (async () => {
      if (!sug.plan) return;
      try {
        const data = await listSemestresDePlan(Number(sug.plan));
        setSemestres(data);
        const ids = new Set(data.map(s => s.id));
        setSug(v => ({ ...v, semestre_plan: v.semestre_plan && ids.has(Number(v.semestre_plan)) ? v.semestre_plan : '' as any }));
      } catch { /* no-op */ }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sug.plan]);

  async function generarSugeridos() {
    setSaving(true);
    setError('');
    try {
      const grupos = sugeridos;
      if (!grupos) {
        setSaving(false);
        setError('Necesitas al menos 1 inscrito para sugerir grupos.');
        return;
      }
      const turno = Number(sug.turno);
      if (!turno) {
        setSaving(false);
        setError('Selecciona un turno.');
        return;
      }
      if (!sug.periodo || !sug.asignatura) {
        setSaving(false);
        setError('Debes indicar Periodo y Asignatura para crear las ofertas sugeridas.');
        return;
      }

      const semestrePlanId = sug.semestre_plan === '' ? null : Number(sug.semestre_plan);
      const base = Number(sug.capacidadBase) || 25;
      const letraTurno = TURNO_LETRA[turno] || 'X';
      const sp = semestrePlanId ? semestresById[semestrePlanId] : undefined;
      const etiquetaSem = sp ? `S${sp.numero}` : 'S/A';

      for (let i = 1; i <= grupos; i++) {
        const codigo = `${sug.prefijoCodigo}-${letraTurno}${String(i).padStart(2, '0')}`;
        const nombre = `Grupo ${etiquetaSem} ${TURNOS[turno]} ${i}`;

        await crearGrupoConOferta({
          periodo: Number(sug.periodo),
          asignatura: Number(sug.asignatura),
          docente: sug.docente === '' ? null : Number(sug.docente),
          sesion_teoria_semana: Number(sug.sesion_teoria_semana) || 0,
          practica_semana: Number(sug.practica_semana) || 0,
          duracion_bloque_teoria: Number(sug.duracion_bloque_teoria) || 0,
          duracion_bloque_practica: Number(sug.duracion_bloque_practica) || 0,
          estado: sug.estado || 'planificada',
          grupo: {
            semestre_plan: semestrePlanId,
            turno,
            codigo,
            nombre,
            capacidad: base,
          },
        });
      }

      await refreshListaActual();
      closeSug();
    } catch (err: any) {
      const msg = err?.response?.data
        ? (typeof err.response.data === 'string' ? err.response.data : JSON.stringify(err.response.data))
        : 'No se pudieron crear los grupos sugeridos.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  // Cuando cambia el plan en el formulario de crear/editar, recargamos semestres y limpiamos selección
  async function onChangeFormPlan(newPlan: number | '') {
    setForm(f => ({ ...f, plan: newPlan, semestre_plan: '' as any }));
    if (newPlan) {
      try {
        const data = await listSemestresDePlan(Number(newPlan));
        setSemestres(data);
      } catch {/* ignore */}
    }
  }

  return (
    <>
      <div className="d-flex flex-wrap gap-2 justify-content-between align-items-end mb-4">
        <div>
          <h3 className="mb-1">Grupos</h3>
          <small className="text-muted">
            Código, capacidad, semestre del plan y turno
          </small>
        </div>

        {/* Filtros */}
        <div className="d-flex flex-wrap gap-2 align-items-end">
          <div>
            <label className="form-label mb-1">Plan</label>
            <select
              className="form-select"
              value={filtros.plan ?? ''}
              onChange={(e) => {
                const plan = e.target.value ? Number(e.target.value) : undefined;
                setFiltros(f => ({ ...f, plan, semestre_plan: undefined }));
              }}
            >
              <option value="">Selecciona…</option>
              {planes.map(p => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label mb-1">Semestre</label>
            <select
              className="form-select"
              value={filtros.semestre_plan ?? ''}
              onChange={(e) => setFiltros(f => ({
                ...f,
                semestre_plan: e.target.value ? Number(e.target.value) : undefined,
              }))}
              disabled={!filtros.plan}
            >
              <option value="">Todos</option>
              {semestres.map(s => (
                <option key={s.id} value={s.id}>
                  {`S${s.numero} – ${s.nombre}`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label mb-1">Turno</label>
            <select
              className="form-select"
              value={filtros.turno ?? ''}
              onChange={(e) => setFiltros(f => ({
                ...f,
                turno: e.target.value ? Number(e.target.value) : undefined,
              }))}
            >
              <option value="">Todos</option>
              {TURNO_KEYS.map(t => (
                <option key={t} value={t}>{TURNOS[t]}</option>
              ))}
            </select>
          </div>

          <div className="input-group">
            <span className="input-group-text">🔎</span>
            <input
              className="form-control"
              placeholder="Buscar por código o nombre"
              value={filtros.q ?? ''}
              onChange={e => setFiltros(f => ({ ...f, q: e.target.value }))}
            />
          </div>

          <button className="btn btn-primary" onClick={nuevo}>+ Nuevo</button>
          <button className="btn btn-outline-success" onClick={openSug}>
            Sugerir por inscritos (1/25)
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card shadow-sm">
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>#</th>
                <th>Código</th>
                <th>Nombre</th>
                <th>Turno</th>
                <th>Capacidad</th>
                <th>Semestre</th>
                <th className="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={7} className="text-center py-4">Cargando…</td></tr>
              )}

              {!loading && visibles.map(r => {
                const sp = r.semestre_plan ? semestresById[r.semestre_plan] : undefined;
                return (
                  <tr key={r.id}>
                    <td>{r.id}</td>
                    <td className="fw-medium">{r.codigo}</td>
                    <td>{r.nombre}</td>
                    <td>
                      <span className="badge bg-info-subtle text-dark border">
                        {TURNOS[r.turno] || r.turno}
                      </span>
                    </td>
                    <td>{r.capacidad ?? '-'}</td>
                    <td title={sp ? `Plan ${sp.plan}` : ''}>
                      {sp ? `S${sp.numero} – ${sp.nombre}` : '—'}
                    </td>
                    <td className="text-end">
                      <div className="btn-group">
                        <button className="btn btn-sm btn-outline-secondary" onClick={() => editar(r)}>Editar</button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => onDelete(r)}>Eliminar</button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!loading && !visibles.length && (
                <tr><td colSpan={7} className="text-center text-muted py-4">Sin resultados</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Crear/Editar */}
      <div className="modal fade" id="grupoModal" tabIndex={-1} aria-hidden="true" ref={modalRef}>
        <div className="modal-dialog">
          <div className="modal-content">
            <form onSubmit={onGuardar}>
              <div className="modal-header">
                <h5 className="modal-title">{editing ? 'Editar grupo' : 'Nuevo grupo'}</h5>
                <button type="button" className="btn-close" onClick={closeModal}/>
              </div>
              <div className="modal-body">
                {error && <div className="alert alert-danger py-2">{error}</div>}
                <div className="row g-3">
                  {/* ---- Grupo ---- */}
                  <div className="col-12">
                    <label className="form-label">Plan</label>
                    <select
                      className="form-select"
                      value={form.plan}
                      onChange={(e) => onChangeFormPlan(e.target.value === '' ? '' : Number(e.target.value))}
                    >
                      <option value="">(opcional) Selecciona un plan</option>
                      {planes.map(p => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                    <div className="form-text">El semestre se carga en base al plan seleccionado.</div>
                  </div>

                  <div className="col-12">
                    <label className="form-label">Semestre del plan</label>
                    <select
                      className="form-select"
                      value={form.semestre_plan}
                      onChange={(e) => setForm(f => ({ ...f, semestre_plan: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                      disabled={!form.plan}
                    >
                      <option value="">(opcional) Sin semestre</option>
                      {semestres.map(s => (
                        <option key={s.id} value={s.id}>{`S${s.numero} – ${s.nombre}`}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-6">
                    <label className="form-label">Turno</label>
                    <select
                      className="form-select"
                      value={form.turno}
                      onChange={(e) => setForm(f => ({ ...f, turno: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                      required
                    >
                      <option value="">Seleccione…</option>
                      {TURNO_KEYS.map(t => <option key={t} value={t}>{TURNOS[t]}</option>)}
                    </select>
                  </div>

                  <div className="col-6">
                    <label className="form-label">Capacidad máx.</label>
                    <input
                      type="number"
                      className="form-control"
                      min={1}
                      value={form.capacidad}
                      onChange={(e) => setForm(f => ({ ...f, capacidad: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                    />
                  </div>

                  <div className="col-6">
                    <label className="form-label">Código</label>
                    <input
                      className="form-control"
                      value={form.codigo}
                      onChange={e => setForm(f => ({ ...f, codigo: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label">Nombre</label>
                    <input
                      className="form-control"
                      value={form.nombre}
                      onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))}
                      required
                    />
                  </div>

                  {/* ---- Oferta (solo al crear) ---- */}
                  {!editing && (
                    <>
                      <hr className="mt-3" />
                      <div className="col-12">
                        <label className="form-label">Periodo</label>
                        <select
                          className="form-select"
                          value={form.periodo}
                          onChange={(e) => setForm(f => ({ ...f, periodo: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                          required
                        >
                          <option value="">Seleccione…</option>
                          {periodos.map(p => <option key={p} value={p}>{`Periodo #${p}`}</option>)}
                        </select>
                      </div>

                      <div className="col-12">
                        <label className="form-label">Asignatura</label>
                        <select
                          className="form-select"
                          value={form.asignatura}
                          onChange={(e) => setForm(f => ({ ...f, asignatura: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                          required
                        >
                          <option value="">Seleccione…</option>
                          {asignaturas.map(a => (
                            <option key={a.id} value={a.id}>{`${a.sigla} – ${a.nombre}`}</option>
                          ))}
                        </select>
                      </div>

                      <div className="col-12">
                        <label className="form-label">Docente (opcional)</label>
                        <select
                          className="form-select"
                          value={form.docente}
                          onChange={(e) => setForm(f => ({ ...f, docente: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                        >
                          <option value="">Sin docente asignado</option>
                          {docentes.map(d => <option key={d.id} value={d.id}>{d.nombre_completo}</option>)}
                        </select>
                      </div>

                      {/* Parámetros de la oferta */}
                      <div className="col-3">
                        <label className="form-label">Sesión teoría/sem.</label>
                        <input
                          type="number"
                          className="form-control"
                          min={0}
                          value={form.sesion_teoria_semana}
                          onChange={(e) => setForm(f => ({ ...f, sesion_teoria_semana: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                        />
                      </div>
                      <div className="col-3">
                        <label className="form-label">Práctica/sem.</label>
                        <input
                          type="number"
                          className="form-control"
                          min={0}
                          value={form.practica_semana}
                          onChange={(e) => setForm(f => ({ ...f, practica_semana: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                        />
                      </div>
                      <div className="col-3">
                        <label className="form-label">Bloques (teoría)</label>
                        <input
                          type="number"
                          className="form-control"
                          min={0}
                          value={form.duracion_bloque_teoria}
                          onChange={(e) => setForm(f => ({ ...f, duracion_bloque_teoria: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                        />
                      </div>
                      <div className="col-3">
                        <label className="form-label">Bloques (práctica)</label>
                        <input
                          type="number"
                          className="form-control"
                          min={0}
                          value={form.duracion_bloque_practica}
                          onChange={(e) => setForm(f => ({ ...f, duracion_bloque_practica: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label">Estado</label>
                        <select
                          className="form-select"
                          value={form.estado}
                          onChange={(e) => setForm(f => ({ ...f, estado: e.target.value }))}
                        >
                          <option value="planificada">Planificada</option>
                          <option value="publicada">Publicada</option>
                          <option value="cerrada">Cerrada</option>
                        </select>
                      </div>
                    </>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Guardando…' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Modal Sugerencias */}
      <div className="modal fade" id="sugModal" tabIndex={-1} aria-hidden="true" ref={sugRef}>
        <div className="modal-dialog">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">Sugerir grupos por inscritos</h5>
              <button type="button" className="btn-close" onClick={closeSug}/>
            </div>
            <div className="modal-body">
              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label">Plan</label>
                  <select
                    className="form-select"
                    value={sug.plan}
                    onChange={(e) => setSug(v => ({ ...v, plan: e.target.value === '' ? '' as any : Number(e.target.value), semestre_plan: '' as any }))}
                  >
                    <option value="">(opcional) Selecciona un plan</option>
                    {planes.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </div>

                <div className="col-12">
                  <label className="form-label">Semestre del plan</label>
                  <select
                    className="form-select"
                    value={sug.semestre_plan}
                    onChange={(e) => setSug(v => ({ ...v, semestre_plan: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                    disabled={!sug.plan}
                  >
                    <option value="">(opcional) Sin semestre</option>
                    {semestres.map(s => <option key={s.id} value={s.id}>{`S${s.numero} – ${s.nombre}`}</option>)}
                  </select>
                </div>

                <div className="col-6">
                  <label className="form-label">Turno</label>
                  <select
                    className="form-select"
                    value={sug.turno}
                    onChange={(e) => setSug(v => ({ ...v, turno: Number(e.target.value) }))}
                  >
                    {TURNO_KEYS.map(t => <option key={t} value={t}>{TURNOS[t]}</option>)}
                  </select>
                </div>

                <div className="col-6">
                  <label className="form-label">Inscritos (estimado)</label>
                  <input
                    type="number"
                    className="form-control"
                    min={0}
                    value={sug.inscritos}
                    onChange={(e) => setSug(v => ({ ...v, inscritos: Number(e.target.value) }))}
                  />
                </div>

                <div className="col-6">
                  <label className="form-label">Capacidad por grupo</label>
                  <input
                    type="number"
                    className="form-control"
                    min={1}
                    value={sug.capacidadBase}
                    onChange={(e) => setSug(v => ({ ...v, capacidadBase: Number(e.target.value || 25) }))}
                  />
                  <div className="form-text">Base 25 (1 grupo por cada 25).</div>
                </div>

                <div className="col-6">
                  <label className="form-label">Prefijo código</label>
                  <input
                    className="form-control"
                    value={sug.prefijoCodigo}
                    onChange={(e) => setSug(v => ({ ...v, prefijoCodigo: e.target.value || 'G' }))}
                  />
                  <div className="form-text">Se generará como G-M01, G-T02…</div>
                </div>

                <hr className="mt-3" />

                {/* Oferta mínima para todos los sugeridos */}
                <div className="col-12">
                  <label className="form-label">Periodo</label>
                  <select
                    className="form-select"
                    value={sug.periodo}
                    onChange={(e) => setSug(v => ({ ...v, periodo: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                  >
                    <option value="">Seleccione…</option>
                    {periodos.map(p => <option key={p} value={p}>{`Periodo #${p}`}</option>)}
                  </select>
                </div>

                <div className="col-12">
                  <label className="form-label">Asignatura</label>
                  <select
                    className="form-select"
                    value={sug.asignatura}
                    onChange={(e) => setSug(v => ({ ...v, asignatura: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                  >
                    <option value="">Seleccione…</option>
                    {asignaturas.map(a => (
                      <option key={a.id} value={a.id}>{`${a.sigla} – ${a.nombre}`}</option>
                    ))}
                  </select>
                </div>

                <div className="col-12">
                  <label className="form-label">Docente (opcional)</label>
                  <select
                    className="form-select"
                    value={sug.docente}
                    onChange={(e) => setSug(v => ({ ...v, docente: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                  >
                    <option value="">Sin docente asignado</option>
                    {docentes.map(d => <option key={d.id} value={d.id}>{d.nombre_completo}</option>)}
                  </select>
                </div>

                <div className="col-3">
                  <label className="form-label">Sesión teoría/sem.</label>
                  <input
                    type="number"
                    className="form-control"
                    min={0}
                    value={sug.sesion_teoria_semana}
                    onChange={(e) => setSug(v => ({ ...v, sesion_teoria_semana: Number(e.target.value || 0) }))}
                  />
                </div>
                <div className="col-3">
                  <label className="form-label">Práctica/sem.</label>
                  <input
                    type="number"
                    className="form-control"
                    min={0}
                    value={sug.practica_semana}
                    onChange={(e) => setSug(v => ({ ...v, practica_semana: Number(e.target.value || 0) }))}
                  />
                </div>
                <div className="col-3">
                  <label className="form-label">Bloques (teoría)</label>
                  <input
                    type="number"
                    className="form-control"
                    min={0}
                    value={sug.duracion_bloque_teoria}
                    onChange={(e) => setSug(v => ({ ...v, duracion_bloque_teoria: Number(e.target.value || 0) }))}
                  />
                </div>
                <div className="col-3">
                  <label className="form-label">Bloques (práctica)</label>
                  <input
                    type="number"
                    className="form-control"
                    min={0}
                    value={sug.duracion_bloque_practica}
                    onChange={(e) => setSug(v => ({ ...v, duracion_bloque_practica: Number(e.target.value || 0) }))}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label">Estado</label>
                  <select
                    className="form-select"
                    value={sug.estado}
                    onChange={(e) => setSug(v => ({ ...v, estado: e.target.value || 'planificada' }))}
                  >
                    <option value="planificada">Planificada</option>
                    <option value="publicada">Publicada</option>
                    <option value="cerrada">Cerrada</option>
                  </select>
                </div>
              </div>

              <div className="alert alert-info mt-3 mb-0">
                Sugerirá <strong>{sugeridos}</strong> grupo(s) para <strong>{TURNOS[sug.turno]}</strong>.
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={closeSug}>Cerrar</button>
              <button className="btn btn-success" onClick={generarSugeridos} disabled={saving || !sugeridos}>
                {saving ? 'Creando…' : 'Crear sugeridos'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
