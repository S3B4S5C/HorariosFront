'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Modal } from 'bootstrap';
import { useAuthGuard } from '@/hooks/useAuthGuard';
import { useAuth } from '@/contexts/auth-context';

// Catálogo periodos desde calendarios (para no pedir IDs)
import { Calendario, listCalendarios } from '@/lib/calendarios';

// Algoritmos
import {
  asignarDocentes,      // POST /api/algoritmos/asignar-docentes/
  validarConflictos,    // POST /api/algoritmos/conflictos/
  totalesPorDocente,    // POST /api/algoritmos/totales-docentes/
} from '@/lib/algoritmos';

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

  // Selección
  const [periodo, setPeriodo] = useState<number | ''>('');

  // Estado UI
  const [loadingCatalogs, setLoadingCatalogs] = useState(false);
  const [running,      setRunning]      = useState(false);
  const [validating,   setValidating]   = useState(false);
  const [loadingTotal, setLoadingTotal] = useState(false);
  const [error, setError] = useState('');

  // Resultados (mostramos JSON crudo para ser robustos con cualquier shape)
  const [resultAsignar, setResultAsignar] = useState<any>(null);
  const [resultConf,    setResultConf]    = useState<any>(null);
  const [resultTot,     setResultTot]     = useState<any>(null);

  // Modal de confirmación
  const confirmRef = useRef<HTMLDivElement>(null);
  const [confirmModal, setConfirmModal] = useState<Modal | null>(null);
  useEffect(() => { if (confirmRef.current) setConfirmModal(Modal.getOrCreateInstance(confirmRef.current)); }, []);
  const openConfirm = () => confirmModal?.show();
  const closeConfirm = () => confirmModal?.hide();

  // Redirección si no autenticado
  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace('/login');
  }, [ready, user, router]);

  // Cargar calendarios => periodos (para el select)
  useEffect(() => {
    (async () => {
      try {
        setLoadingCatalogs(true);
        setError('');
        const cals = await listCalendarios();
        setCalendarios(cals);
        // set default al más reciente
        const unique = Array.from(new Set(cals.map(c => c.periodo))).sort((a, b) => b - a);
        if (unique.length) setPeriodo(p => (p === '' ? unique[0] : p));
      } catch (e) {
        setError('No se pudieron cargar los periodos desde calendarios.');
      } finally {
        setLoadingCatalogs(false);
      }
    })();
  }, []);

  // Acción principal: Asignar docentes
  async function onAsignar() {
    if (!periodo) return;
    setRunning(true);
    setError('');
    setResultAsignar(null);
    try {
      const data = await asignarDocentes({ periodo: Number(periodo) });
      setResultAsignar(data ?? { ok: true });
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

  async function onValidar() {
    if (!periodo) return;
    setValidating(true);
    setError('');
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

  async function onTotales() {
    if (!periodo) return;
    setLoadingTotal(true);
    setError('');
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
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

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
    </>
  );
}
