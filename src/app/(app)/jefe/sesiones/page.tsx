'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Modal } from 'bootstrap';
import { useAuthGuard } from '@/hooks/useAuthGuard';
import { useAuth } from '@/contexts/auth-context';
import type { Docente as ApiDocente } from '@/lib/docentes';

// Catálogo periodos desde calendarios (para no pedir IDs)
import { Calendario, listCalendarios } from '@/lib/calendarios';

// Algoritmos
import {
  asignarDocentes,      // POST /api/algoritmos/asignar-docentes/
  validarConflictos,    // POST /api/algoritmos/conflictos/
  totalesPorDocente,    // POST /api/algoritmos/totales-docentes/
} from '@/lib/algoritmos';

// Catálogos para la creación de sesiones
import { listOfertas } from '@/lib/ofertas';
import { listAmbientes } from '@/lib/ambientes';
import { listDocentes } from '@/lib/docentes';
import { listBloques } from '@/lib/bloques';
import { crearSesion } from '@/lib/sesiones';

// ---- Tipos mínimos usados por los selects (coinciden con tu OpenAPI) ----
type Oferta = {
  id: number;
  periodo: number;
  asignatura: number;
  docente: number | null;
  grupo?: any;
};
type Ambiente = {
  id: number;
  codigo: string;
  capacidad: number;
  tipo_nombre?: string;
};
type Docente = {
  id: number;
  nombre_completo: string;
  activo: boolean;
};
type Bloque = {
  id: number;
  calendario: number;
  num_bloque: number;
  hora_ini: string;
  hora_fin: string;
};

// Mapas locales para selects
const TIPOS_SESION: Record<number, string> = { 1: 'Teoría', 2: 'Práctica' };
const DIAS: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
};

type SesionForm = {
  oferta: number | '';
  calendario: number | '';
  ambiente: number | '';
  docente: number | '' | null;
  tipo: number | '';
  dia_semana: number | '';
  bloque_inicio: number | '';
  bloque_duracion: number | '';
  estado: string;
  es_sustitucion: boolean;
};

const EMPTY_SESION: SesionForm = {
  oferta: '' as any,
  calendario: '' as any,
  ambiente: '' as any,
  docente: '' as any,
  tipo: 1 as any,
  dia_semana: 1 as any,
  bloque_inicio: '' as any,
  bloque_duracion: 1 as any,
  estado: 'activo',
  es_sustitucion: false,
};

export default function AsignacionDocentesPage() {
  useAuthGuard(['Jefe de Carrera']);
  const { ready, user } = useAuth();
  const router = useRouter();

  // Periodos disponibles (deducidos de calendarios)
  const [calendarios, setCalendarios] = useState<Calendario[]>([]);
  const periodos = useMemo(
    () => Array.from(new Set(calendarios.map(c => c.periodo))).sort((a, b) => b - a),
    [calendarios]
  );

  // Selección principal
  const [periodo, setPeriodo] = useState<number | ''>('');

  // Estado UI global
  const [loadingCatalogs, setLoadingCatalogs] = useState(false);
  const [running, setRunning] = useState(false);
  const [validating, setValidating] = useState(false);
  const [loadingTotal, setLoadingTotal] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  // Resultados (JSON crudo)
  const [resultAsignar, setResultAsignar] = useState<any>(null);
  const [resultConf, setResultConf] = useState<any>(null);
  const [resultTot, setResultTot] = useState<any>(null);

  // --- Modal confirmar asignación ---
  const confirmRef = useRef<HTMLDivElement>(null);
  const [confirmModal, setConfirmModal] = useState<Modal | null>(null);
  useEffect(() => {
    if (confirmRef.current) setConfirmModal(Modal.getOrCreateInstance(confirmRef.current));
  }, []);
  const openConfirm = () => confirmModal?.show();
  const closeConfirm = () => confirmModal?.hide();

  // --- Modal crear sesión ---
  const sesRef = useRef<HTMLDivElement>(null);
  const [sesModal, setSesModal] = useState<Modal | null>(null);
  useEffect(() => {
    if (sesRef.current) setSesModal(Modal.getOrCreateInstance(sesRef.current));
  }, []);
  const openSes = () => sesModal?.show();
  const closeSes = () => sesModal?.hide();

  // Catálogos para la creación de sesiones
  const [ofertas, setOfertas] = useState<Oferta[]>([]);
  const [ambientes, setAmbientes] = useState<Ambiente[]>([]);
  const [docentes, setDocentes] = useState<ApiDocente[]>([]);
  const [bloques, setBloques] = useState<Bloque[]>([]);
  const [loadingSes, setLoadingSes] = useState(false);
  const [savingSes, setSavingSes] = useState(false);

  // Formulario de sesión
  const [sesForm, setSesForm] = useState<SesionForm>(EMPTY_SESION);

  // Redirección si no autenticado
  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace('/login');
  }, [ready, user, router]);

  // Cargar calendarios => periodos
  useEffect(() => {
    (async () => {
      try {
        setLoadingCatalogs(true);
        setError('');
        const cals = await listCalendarios();
        setCalendarios(cals);
        const unique = Array.from(new Set(cals.map(c => c.periodo))).sort((a, b) => b - a);
        if (unique.length) setPeriodo(p => (p === '' ? unique[0] : p));
      } catch {
        setError('No se pudieron cargar los periodos desde calendarios.');
      } finally {
        setLoadingCatalogs(false);
      }
    })();
  }, []);

  // Cuando cambia el periodo: refrescar ofertas y proponer calendario por defecto
  useEffect(() => {
    (async () => {
      if (!periodo) return;
      try {
        setLoadingSes(true);
        setError('');
        const [ofs, ambs, docs] = await Promise.all([
          listOfertas({ periodo: Number(periodo), ordering: 'id' }),
          listAmbientes(),
          listDocentes(),
        ]);
        setOfertas(ofs);
        setAmbientes(ambs);
        setDocentes(docs);

        // calendario por defecto: el primero que corresponda al periodo
        const calsPeriodo = calendarios.filter(c => c.periodo === Number(periodo));
        const calDefault = calsPeriodo[0]?.id ?? '';
        // preparar form limpio con periodo aplicado
        setSesForm(f => ({
          ...EMPTY_SESION,
          calendario: calDefault as any,
        }));

        // cargar bloques del calendario default
        if (calDefault) {
          const bs = await listBloques(calDefault);
          setBloques(bs.sort((a, b) => a.num_bloque - b.num_bloque));
          setSesForm(f => ({
            ...f,
            bloque_inicio: bs[0]?.num_bloque ?? ('' as any),
          }));
        } else {
          setBloques([]);
        }
      } catch {
        setError('No se pudieron cargar los catálogos para crear sesiones.');
      } finally {
        setLoadingSes(false);
      }
    })();
  }, [periodo, calendarios]);

  // Cargar bloques al cambiar calendario en el formulario
  useEffect(() => {
    (async () => {
      if (!sesForm.calendario) { setBloques([]); return; }
      try {
        const bs = await listBloques(Number(sesForm.calendario));
        setBloques(bs.sort((a, b) => a.num_bloque - b.num_bloque));
        setSesForm(f => ({
          ...f,
          bloque_inicio: bs[0]?.num_bloque ?? ('' as any),
        }));
      } catch {
        setError('No se pudieron cargar los bloques del calendario seleccionado.');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sesForm.calendario]);

  // Acción principal: Asignar docentes
  async function onAsignar() {
    if (!periodo) return;
    setRunning(true);
    setError('');
    setInfo('');
    setResultAsignar(null);
    try {
      const data = await asignarDocentes({ periodo: Number(periodo) });
      setResultAsignar(data ?? { ok: true });
      setInfo('Asignación ejecutada correctamente.');
      closeConfirm();
    } catch (err: any) {
      const msg = err?.response?.data
        ? (typeof err.response.data === 'string' ? err.response.data : JSON.stringify(err.response.data))
        : 'No se pudo ejecutar la asignación automática.';
      setError(msg);
    } finally {
      setRunning(false);
    }
  }

  // Opcional: validar conflictos con el mismo periodo
  async function onValidar() {
    if (!periodo) return;
    setValidating(true);
    setError('');
    setInfo('');
    setResultConf(null);
    try {
      const data = await validarConflictos({ periodo: Number(periodo) });
      setResultConf(data ?? { ok: true });
    } catch (err: any) {
      const msg = err?.response?.data
        ? (typeof err.response.data === 'string' ? err.response.data : JSON.stringify(err.response.data))
        : 'No se pudo validar conflictos.';
      setError(msg);
    } finally {
      setValidating(false);
    }
  }

  // Opcional: totales por docente
  async function onTotales() {
    if (!periodo) return;
    setLoadingTotal(true);
    setError('');
    setInfo('');
    setResultTot(null);
    try {
      const data = await totalesPorDocente({ periodo: Number(periodo) });
      setResultTot(data ?? { ok: true });
    } catch (err: any) {
      const msg = err?.response?.data
        ? (typeof err.response.data === 'string' ? err.response.data : JSON.stringify(err.response.data))
        : 'No se pudieron obtener los totales por docente.';
      setError(msg);
    } finally {
      setLoadingTotal(false);
    }
  }

  // Abrir modal "Crear sesión"
  function onOpenCrearSesion() {
    setInfo('');
    setError('');
    // preseleccionar oferta si existe
    setSesForm(f => ({
      ...f,
      oferta: f.oferta || (ofertas[0]?.id ?? ('' as any)),
      tipo: f.tipo || (1 as any),
      dia_semana: f.dia_semana || (1 as any),
      estado: 'activo',
      es_sustitucion: false,
    }));
    openSes();
  }

  // Guardar sesión
  async function onCrearSesion(ev: React.FormEvent) {
    ev.preventDefault();
    setSavingSes(true);
    setError('');
    setInfo('');
    try {
      if (
        !sesForm.oferta ||
        !sesForm.calendario ||
        !sesForm.ambiente ||
        !sesForm.tipo ||
        !sesForm.dia_semana ||
        !sesForm.bloque_inicio ||
        !sesForm.bloque_duracion
      ) {
        setSavingSes(false);
        setError('Completa todos los campos obligatorios.');
        return;
      }

      const payload = {
        oferta: Number(sesForm.oferta),
        calendario: Number(sesForm.calendario),
        ambiente: Number(sesForm.ambiente),
        docente: sesForm.docente === '' ? null : Number(sesForm.docente),
        tipo: Number(sesForm.tipo),
        dia_semana: Number(sesForm.dia_semana),
        bloque_inicio: Number(sesForm.bloque_inicio),
        bloque_duracion: Number(sesForm.bloque_duracion),
        estado: sesForm.estado || 'activo',
        es_sustitucion: !!sesForm.es_sustitucion,
      };

      const res = await crearSesion(payload);
      setInfo(`Sesión creada correctamente${res?.id ? ` (ID ${res.id})` : ''}.`);
      closeSes();
    } catch (err: any) {
      const msg = err?.response?.data
        ? (typeof err.response.data === 'string' ? err.response.data : JSON.stringify(err.response.data))
        : 'No se pudo crear la sesión.';
      setError(msg);
    } finally {
      setSavingSes(false);
    }
  }

  // Helpers para labels
  const calsPeriodo = useMemo(
    () => (periodo ? calendarios.filter(c => c.periodo === Number(periodo)) : []),
    [periodo, calendarios]
  );
  const bloqueOptions = useMemo(() => bloques.map(b => b.num_bloque), [bloques]);
  const durMax = useMemo(() => (bloques.length ? bloques.length : 1), [bloques]);
  const durOptions = useMemo(() => {
    const max = durMax;
    return Array.from({ length: max }, (_, i) => i + 1);
  }, [durMax]);

  return (
    <>
      <div className="d-flex flex-wrap gap-2 justify-content-between align-items-end mb-4">
        <div>
          <h3 className="mb-1">Asignación automática de docentes</h3>
          <small className="text-muted">
            HU011 · Respeta disponibilidad, carga máxima y habilitación por asignatura.
          </small>
        </div>

        <div className="d-flex flex-wrap gap-2 align-items-end">
          <div>
            <label className="form-label mb-1">Periodo</label>
            <select
              className="form-select"
              disabled={loadingCatalogs}
              value={periodo ?? ''}
              onChange={(e) => setPeriodo(e.target.value === '' ? '' : Number(e.target.value))}
            >
              <option value="">Seleccione…</option>
              {periodos.map(p => (
                <option key={p} value={p}>{`Periodo #${p}`}</option>
              ))}
            </select>
          </div>

          <button
            className="btn btn-primary"
            disabled={!periodo || running || loadingCatalogs}
            onClick={openConfirm}
          >
            {running ? 'Asignando…' : 'Asignar docentes automáticamente'}
          </button>

          <button
            className="btn btn-outline-warning"
            disabled={!periodo || validating}
            onClick={onValidar}
            title="HU012 - Validar conflictos (opcional)"
          >
            {validating ? 'Validando…' : 'Validar conflictos'}
          </button>

          <button
            className="btn btn-outline-secondary"
            disabled={!periodo || loadingTotal}
            onClick={onTotales}
            title="Totales por docente (bloques y horas)"
          >
            {loadingTotal ? 'Calculando…' : 'Ver totales por docente'}
          </button>

          <button
            className="btn btn-success"
            disabled={!periodo || loadingSes}
            onClick={onOpenCrearSesion}
            title="Crear sesión programada"
          >
            + Crear sesión
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {info && <div className="alert alert-success">{info}</div>}

      {/* Resultado de asignación */}
      <div className="card shadow-sm mb-3">
        <div className="card-header d-flex justify-content-between align-items-center">
          <strong>Resultado de la asignación</strong>
          {periodo && <span className="badge bg-light text-dark border">Periodo #{periodo}</span>}
        </div>
        <div className="card-body">
          {!resultAsignar && <div className="text-muted">Ejecuta la asignación para ver el resultado.</div>}
          {resultAsignar && (
            <div className="small">
              <pre className="mb-0 bg-light p-3 rounded border" style={{ whiteSpace: 'pre-wrap' }}>
                {JSON.stringify(resultAsignar, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>

      {/* Resultado de conflictos (opcional) */}
      <div className="card shadow-sm mb-3">
        <div className="card-header"><strong>Conflictos detectados (docente & ambiente)</strong></div>
        <div className="card-body">
          {!resultConf && <div className="text-muted">Aún no hay validación. Usa “Validar conflictos”.</div>}
          {resultConf && (
            <pre className="mb-0 bg-light p-3 rounded border small" style={{ whiteSpace: 'pre-wrap' }}>
              {JSON.stringify(resultConf, null, 2)}
            </pre>
          )}
        </div>
      </div>

      {/* Totales por docente (opcional) */}
      <div className="card shadow-sm">
        <div className="card-header"><strong>Totales por docente</strong></div>
        <div className="card-body">
          {!resultTot && <div className="text-muted">Pulsa “Ver totales por docente”.</div>}
          {resultTot && (
            <pre className="mb-0 bg-light p-3 rounded border small" style={{ whiteSpace: 'pre-wrap' }}>
              {JSON.stringify(resultTot, null, 2)}
            </pre>
          )}
        </div>
      </div>

      {/* Modal de confirmación */}
      <div className="modal fade" id="confirmModal" tabIndex={-1} aria-hidden="true" ref={confirmRef}>
        <div className="modal-dialog">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">Confirmar asignación automática</h5>
              <button type="button" className="btn-close" onClick={closeConfirm} />
            </div>
            <div className="modal-body">
              <p className="mb-2">
                Se asignarán docentes a las sesiones <strong>sin docente</strong> del <strong>Periodo #{periodo || '—'}</strong>.
              </p>
              <ul className="small text-muted mb-0">
                <li>Respeta disponibilidad (día/bloque) y carga máxima semanal.</li>
                <li>Elige el docente habilitado con menor carga actual.</li>
              </ul>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={closeConfirm}>Cancelar</button>
              <button className="btn btn-primary" disabled={!periodo || running} onClick={onAsignar}>
                {running ? 'Asignando…' : 'Sí, asignar ahora'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Crear Sesión */}
      <div className="modal fade" id="sesionModal" tabIndex={-1} aria-hidden="true" ref={sesRef}>
        <div className="modal-dialog">
          <div className="modal-content">
            <form onSubmit={onCrearSesion}>
              <div className="modal-header">
                <h5 className="modal-title">Crear sesión programada</h5>
                <button type="button" className="btn-close" onClick={closeSes} />
              </div>
              <div className="modal-body">
                {loadingSes && <div className="alert alert-info py-2 mb-3">Cargando catálogos…</div>}

                <div className="row g-3">
                  <div className="col-12">
                    <label className="form-label">Calendario</label>
                    <select
                      className="form-select"
                      value={sesForm.calendario}
                      onChange={(e) =>
                        setSesForm(f => ({ ...f, calendario: e.target.value === '' ? '' as any : Number(e.target.value) }))
                      }
                      required
                    >
                      <option value="">Seleccione…</option>
                      {calsPeriodo.map(c => (
                        <option key={c.id} value={c.id}>{`Calendario #${c.id} (Periodo ${c.periodo})`}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-12">
                    <label className="form-label">Oferta</label>
                    <select
                      className="form-select"
                      value={sesForm.oferta}
                      onChange={(e) => setSesForm(f => ({ ...f, oferta: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                      required
                    >
                      <option value="">Seleccione…</option>
                      {ofertas.map(o => (
                        <option key={o.id} value={o.id}>
                          {`#${o.id} · Asig ${o.asignatura}${o.grupo?.codigo ? ` · Grupo ${o.grupo.codigo}` : ''}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-12">
                    <label className="form-label">Ambiente</label>
                    <select
                      className="form-select"
                      value={sesForm.ambiente}
                      onChange={(e) => setSesForm(f => ({ ...f, ambiente: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                      required
                    >
                      <option value="">Seleccione…</option>
                      {ambientes.map(a => (
                        <option key={a.id} value={a.id}>
                          {`${a.codigo} · ${a.tipo_nombre || 'Ambiente'} · Cap. ${a.capacidad}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-12">
                    <label className="form-label">Docente (opcional)</label>
                    <select
                      className="form-select"
                      value={sesForm.docente === null ? '' : (sesForm.docente as any)}
                      onChange={(e) =>
                        setSesForm(f => ({
                          ...f,
                          docente: e.target.value === '' ? '' as any : Number(e.target.value),
                        }))
                      }
                    >
                      <option value="">Sin docente</option>
                      {docentes.map(d => (
                        <option key={d.id} value={d.id}>{d.nombre_completo}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-6">
                    <label className="form-label">Tipo</label>
                    <select
                      className="form-select"
                      value={sesForm.tipo}
                      onChange={(e) => setSesForm(f => ({ ...f, tipo: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                      required
                    >
                      <option value="">Seleccione…</option>
                      {Object.entries(TIPOS_SESION).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-6">
                    <label className="form-label">Día de semana</label>
                    <select
                      className="form-select"
                      value={sesForm.dia_semana}
                      onChange={(e) => setSesForm(f => ({ ...f, dia_semana: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                      required
                    >
                      <option value="">Seleccione…</option>
                      {Object.entries(DIAS).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-6">
                    <label className="form-label">Bloque inicio</label>
                    <select
                      className="form-select"
                      value={sesForm.bloque_inicio}
                      onChange={(e) => setSesForm(f => ({ ...f, bloque_inicio: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                      required
                      disabled={!bloques.length}
                    >
                      <option value="">{bloques.length ? 'Seleccione…' : '—'}</option>
                      {bloques.map(b => (
                        <option key={b.id} value={b.num_bloque}>
                          {`B${b.num_bloque} ${b.hora_ini}–${b.hora_fin}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-6">
                    <label className="form-label">Duración (bloques)</label>
                    <select
                      className="form-select"
                      value={sesForm.bloque_duracion}
                      onChange={(e) => setSesForm(f => ({ ...f, bloque_duracion: e.target.value === '' ? '' as any : Number(e.target.value) }))}
                      required
                      disabled={!bloques.length}
                    >
                      {durOptions.map(n => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-8">
                    <label className="form-label">Estado</label>
                    <input
                      className="form-control"
                      value={sesForm.estado}
                      onChange={(e) => setSesForm(f => ({ ...f, estado: e.target.value }))}
                    />
                    <div className="form-text">Por defecto: “activo”.</div>
                  </div>

                  <div className="col-4 d-flex align-items-center">
                    <div className="form-check mt-4">
                      <input
                        id="sustCheck"
                        type="checkbox"
                        className="form-check-input"
                        checked={!!sesForm.es_sustitucion}
                        onChange={(e) => setSesForm(f => ({ ...f, es_sustitucion: e.target.checked }))}
                      />
                      <label className="form-check-label" htmlFor="sustCheck">Es sustitución</label>
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeSes}>Cancelar</button>
                <button type="submit" className="btn btn-success" disabled={savingSes || loadingSes}>
                  {savingSes ? 'Creando…' : 'Crear sesión'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
