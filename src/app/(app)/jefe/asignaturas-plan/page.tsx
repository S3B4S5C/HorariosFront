// src/app/(app)/jefe/asignaturas-plan/page.tsx
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Modal } from 'bootstrap';

import { useAuth } from '@/contexts/auth-context';
import { useAuthGuard } from '@/hooks/useAuthGuard';

import { listAsignaturas, Asignatura } from '@/lib/asignaturas';
import { AsignaturaPlanApi, AsignaturaPlan } from '@/lib/asignaturasPlan';
import { PlanesApi, PlanEstudio } from '@/lib/planes';
import { SemestresPlanApi, SemestrePlan } from '@/lib/semestresPlan';

type FormState = {
  plan: number | null;
  semestre: number | null;
  asignatura: number | null;
  hora_teoria_semana: number;
  hora_practica_semana: number;
};

const EMPTY: FormState = {
  plan: null,
  semestre: null,
  asignatura: null,
  hora_teoria_semana: 0,
  hora_practica_semana: 0,
};

export default function AsignaturasPlanPage() {
  useAuthGuard(['Administrador', 'Jefe de Carrera']);
  const { user, ready } = useAuth();
  const router = useRouter();

  const [items, setItems] = useState<AsignaturaPlan[]>([]);
  const [asigs, setAsigs] = useState<Asignatura[]>([]);
  const [planes, setPlanes] = useState<PlanEstudio[]>([]);
  const [semestres, setSemestres] = useState<SemestrePlan[]>([]);
  const [planSel, setPlanSel] = useState<number | null>(null);

  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<AsignaturaPlan | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);

  // Modal
  const modalRef = useRef<HTMLDivElement>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  useEffect(() => {
    if (modalRef.current) setModal(Modal.getOrCreateInstance(modalRef.current));
  }, []);
  const openModal = () => modal?.show();
  const closeModal = () => modal?.hide();

  // Carga inicial
  useEffect(() => {
    if (!ready) return;
    if (!user) return router.replace('/login');

    (async () => {
      try {
        const [ap, a, p] = await Promise.all([
          AsignaturaPlanApi.list(),
          listAsignaturas(),
          PlanesApi.list(),              // ⬅️ requiere endpoint
        ]);
        setItems(ap);
        setAsigs(a);

        // elegir plan "actual": sin vigente_hasta o el de mayor anio
        const actual =
          p.find(pl => !pl.vigente_hasta) ??
          [...p].sort((x, y) => (y.anio ?? 0) - (x.anio ?? 0))[0];

        setPlanes(p);
        if (actual) {
          setPlanSel(actual.id);
          const sems = await SemestresPlanApi.listByPlan(actual.id);   // ⬅️ requiere endpoint
          setSemestres(sems);
        }
      } catch (e) {
        setError('No se pudo cargar datos iniciales (planes/semestres/asignaturas).');
      }
    })();
  }, [ready, user, router]);

  // cuando cambia plan seleccionado, recargar semestres
  useEffect(() => {
    if (!planSel) return;
    (async () => {
      try {
        const sems = await SemestresPlanApi.listByPlan(planSel);
        setSemestres(sems);
      } catch {
        setError('No se pudo cargar semestres del plan.');
      }
    })();
  }, [planSel]);

  // filtro en tabla
  const filtrados = useMemo(() => {
    const s = q.toLowerCase();
    return items.filter(it => {
      const label = `${it.plan_label} ${it.asignatura_sigla}`;
      return label.toLowerCase().includes(s);
    });
  }, [items, q]);

  function nuevo() {
    setEditing(null);
    const semestreMasAlto =
      semestres.length ? [...semestres].sort((a, b) => b.numero - a.numero)[0].id : null;
    setForm({
      plan: planSel,
      semestre: semestreMasAlto,
      asignatura: null,
      hora_teoria_semana: 0,
      hora_practica_semana: 0,
    });
    openModal();
  }

  function editar(row: AsignaturaPlan) {
    setEditing(row);
    setPlanSel(row.plan); // fijamos plan en el selector superior
    setForm({
      plan: row.plan,
      semestre: row.semestre ?? null,
      asignatura: row.asignatura,
      hora_teoria_semana: row.hora_teoria_semana ?? 0,
      hora_practica_semana: row.hora_practica_semana ?? 0,
    });
    openModal();
  }

  async function onGuardar(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);

    try {
      if (editing) {
        // No cambiamos plan/asignatura por unique_together; solo horas/semestre
        await AsignaturaPlanApi.patch(editing.id, {
          semestre: form.semestre,
          hora_teoria_semana: form.hora_teoria_semana,
          hora_practica_semana: form.hora_practica_semana,
        });
      } else {
        if (!form.plan || !form.asignatura) {
          setError('Selecciona plan, semestre y asignatura.');
          setSaving(false);
          return;
        }
        await AsignaturaPlanApi.create({
          plan: form.plan,
          semestre: form.semestre ?? null,
          asignatura: form.asignatura,
          hora_teoria_semana: form.hora_teoria_semana,
          hora_practica_semana: form.hora_practica_semana,
        });
      }
      // refrescar tabla
      setItems(await AsignaturaPlanApi.list());
      closeModal();
    } catch (err: any) {
      const msg = err?.response?.data
        ? typeof err.response.data === 'string'
          ? err.response.data
          : JSON.stringify(err.response.data)
        : 'Error al guardar.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(row: AsignaturaPlan) {
    if (!confirm(`¿Eliminar ${row.plan_label} · ${row.asignatura_sigla}?`)) return;
    try {
      await AsignaturaPlanApi.remove(row.id);
      setItems(await AsignaturaPlanApi.list());
    } catch {
      alert('No se pudo eliminar.');
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="mb-0">Malla: Asignaturas por Plan/Semestre</h3>
          <small className="text-muted">
            Relaciona asignaturas con el plan y semestre; define horas teóricas/prácticas por semana.
          </small>
        </div>
        <div className="d-flex gap-2">
          <div className="input-group">
            <span className="input-group-text">🔎</span>
            <input
              className="form-control"
              placeholder="Buscar por plan o sigla"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" onClick={nuevo}>+ Nuevo</button>
        </div>
      </div>

      <div className="card mb-3 p-3">
        <div className="row g-2 align-items-end">
          <div className="col-md-4">
            <label className="form-label">Plan de estudio</label>
            <select
              className="form-select"
              value={planSel ?? ''}
              onChange={(e) => setPlanSel(Number(e.target.value) || null)}
            >
              <option value="">— Seleccione plan —</option>
              {planes.map(pl => (
                <option key={pl.id} value={pl.id}>
                  {pl.label ?? `${pl.carrera}-${pl.anio}`}{pl.vigente_hasta ? '' : ' (vigente)'}
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-8">
            <div className="text-muted small">
              {planSel
                ? `Semestres disponibles: ${semestres.map(s => s.numero).join(', ') || '—'}`
                : 'Seleccione un plan para cargar semestres.'
              }
            </div>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card shadow-sm">
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>#</th>
                <th>Plan</th>
                <th>Asignatura</th>
                <th>Semestre</th>
                <th>T (h/sem)</th>
                <th>P (h/sem)</th>
                <th className="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map(row => (
                <tr key={row.id}>
                  <td>{row.id}</td>
                  <td>{row.plan_label}</td>
                  <td><span className="fw-medium">{row.asignatura_sigla}</span></td>
                  <td>{row.semestre ?? '—'}</td>
                  <td>{row.hora_teoria_semana ?? 0}</td>
                  <td>{row.hora_practica_semana ?? 0}</td>
                  <td className="text-end">
                    <div className="btn-group">
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => editar(row)}>Editar</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => onDelete(row)}>Eliminar</button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtrados.length && (
                <tr><td colSpan={7} className="text-center text-muted py-4">Sin resultados</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Crear/Editar */}
      <div className="modal fade" id="asigPlanModal" tabIndex={-1} aria-hidden="true" ref={modalRef}>
        <div className="modal-dialog">
          <div className="modal-content">
            <form onSubmit={onGuardar}>
              <div className="modal-header">
                <h5 className="modal-title">{editing ? 'Editar relación' : 'Nueva relación'}</h5>
                <button type="button" className="btn-close" onClick={closeModal}/>
              </div>
              <div className="modal-body">
                {error && <div className="alert alert-danger">{error}</div>}

                {/* Plan (solo crear) */}
                {!editing && (
                  <div className="mb-3">
                    <label className="form-label">Plan</label>
                    <select
                      className="form-select"
                      value={form.plan ?? planSel ?? ''}
                      onChange={e => setForm({ ...form, plan: Number(e.target.value) || null })}
                      required
                    >
                      <option value="">— Seleccione plan —</option>
                      {planes.map(pl => (
                        <option key={pl.id} value={pl.id}>
                          {pl.label ?? `${pl.carrera}-${pl.anio}`}{pl.vigente_hasta ? '' : ' (vigente)'}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Semestre */}
                <div className="mb-3">
                  <label className="form-label">Semestre</label>
                  <select
                    className="form-select"
                    value={form.semestre ?? (() => {
                      const ultimo = semestres.length ? [...semestres].sort((a,b)=>b.numero-a.numero)[0].id : '';
                      return ultimo;
                    })()}
                    onChange={e => setForm({ ...form, semestre: Number(e.target.value) || null })}
                  >
                    {semestres.map(s => (
                      <option key={s.id} value={s.id}>{s.nombre} (#{s.numero})</option>
                    ))}
                  </select>
                  <div className="form-text">Si dejas vacío, se guardará sin semestre (opcional).</div>
                </div>

                {/* Asignatura (solo crear) */}
                {!editing && (
                  <div className="mb-3">
                    <label className="form-label">Asignatura</label>
                    <select
                      className="form-select"
                      value={form.asignatura ?? ''}
                      onChange={e => setForm({ ...form, asignatura: Number(e.target.value) || null })}
                      required
                    >
                      <option value="">— Seleccione —</option>
                      {asigs.map(a => (
                        <option key={a.id} value={a.id}>{a.sigla} — {a.nombre}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label">Horas teóricas / semana</label>
                    <input
                      type="number" min={0} className="form-control"
                      value={form.hora_teoria_semana}
                      onChange={e => setForm({ ...form, hora_teoria_semana: Number(e.target.value) })}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Horas prácticas / semana</label>
                    <input
                      type="number" min={0} className="form-control"
                      value={form.hora_practica_semana}
                      onChange={e => setForm({ ...form, hora_practica_semana: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="form-text mt-2">
                  * En edición no se cambia Asignatura ni Plan (debido a la unicidad plan+asignatura).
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
    </>
  );
}
