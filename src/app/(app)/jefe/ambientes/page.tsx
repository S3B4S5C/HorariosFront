// src/app/jefe/ambientes/page.tsx
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Modal } from 'bootstrap';
import { useAuth } from '@/contexts/auth-context';
import { useAuthGuard } from '@/hooks/useAuthGuard';

import { listAmbientes, crearAmbiente, actualizarAmbiente, eliminarAmbiente, Ambiente } from '@/lib/ambientes';
import { listTiposAmbiente, TipoAmbiente } from '@/lib/tipos-ambiente';
import { listEdificios, Edificio } from '@/lib/edificios';

type FormState = {
  edificio: number | null;
  tipo: number | null;
  codigo: string;
  capacidad: number;
  piso: number;
};

const EMPTY: FormState = { edificio: null, tipo: null, codigo: '', capacidad: 30, piso: 1 };

export default function AmbientesPage() {
  useAuthGuard(['Jefe de Carrera']); // solo jefe
  const { user, ready } = useAuth();
  const router = useRouter();

  const [items, setItems] = useState<Ambiente[]>([]);
  const [tipos, setTipos] = useState<TipoAmbiente[]>([]);
  const [edificios, setEdificios] = useState<Edificio[]>([]);

  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Ambiente | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);

  // Modal Bootstrap
  const modalRef = useRef<HTMLDivElement>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  useEffect(() => { if (modalRef.current) setModal(Modal.getOrCreateInstance(modalRef.current)); }, []);
  const openModal = () => modal?.show();
  const closeModal = () => modal?.hide();

  // Carga inicial
  useEffect(() => {
    if (!ready) return;
    if (!user) return router.replace('/login');
    (async () => {
      try {
        const [ambs, ts, eds] = await Promise.all([listAmbientes(), listTiposAmbiente(), listEdificios()]);
        setItems(ambs);
        setTipos(ts);
        setEdificios(eds);
      } catch {
        setError('No se pudo cargar ambientes/tipos/edificios.');
      }
    })();
  }, [ready, user, router]);

  // Búsqueda simple
  const filtrados = useMemo(() => {
    const s = q.toLowerCase().trim();
    return items.filter(a => {
      const ed = a.edificio_nombre ?? '';
      const tp = a.tipo_nombre ?? '';
      return (a.codigo + ' ' + ed + ' ' + tp + ' ' + a.capacidad + ' ' + a.piso).toLowerCase().includes(s);
    });
  }, [items, q]);

  function nuevo() {
    setEditing(null);
    setForm(EMPTY);
    setError('');
    openModal();
  }

  function editar(a: Ambiente) {
    setEditing(a);
    setForm({
      edificio: a.edificio ?? null,
      tipo: a.tipo ?? null,
      codigo: a.codigo ?? '',
      capacidad: a.capacidad ?? 0,
      piso: a.piso ?? 0,
    });
    setError('');
    openModal();
  }

  async function onGuardar(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const edificio = form.edificio ?? null;
    const tipo = form.tipo ?? null;
    const codigo = (form.codigo ?? '').trim().toUpperCase();
    const capacidad = Number.isFinite(form.capacidad) ? Number(form.capacidad) : 0;
    const piso = Number.isFinite(form.piso) ? Number(form.piso) : 0;

    if (!edificio || !tipo || !codigo) {
      setError('Edificio, tipo y código son obligatorios.');
      return;
    }
    if (capacidad <= 0) {
      setError('La capacidad debe ser mayor a 0.');
      return;
    }

    // Duplicados por (edificio, codigo)
    const yaExiste = items.some(
      (a) => a.edificio === edificio && a.codigo.toUpperCase() === codigo && (!editing || a.id !== editing.id)
    );
    if (yaExiste) {
      setError('Ya existe un ambiente con ese código en el edificio seleccionado.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await actualizarAmbiente(editing.id, { edificio, tipo, codigo, capacidad, piso });
      } else {
        await crearAmbiente({ edificio, tipo, codigo, capacidad, piso });
      }
      setItems(await listAmbientes());
      closeModal();
    } catch (err: any) {
      const msg =
        err?.response?.data
          ? typeof err.response.data === 'string'
            ? err.response.data
            : JSON.stringify(err.response.data)
          : 'Error al guardar.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(a: Ambiente) {
    if (!confirm(`¿Eliminar ${a.codigo} (${a.edificio_nombre})?`)) return;
    try {
      await eliminarAmbiente(a.id);
      setItems(await listAmbientes());
    } catch {
      alert('No se pudo eliminar (puede estar en uso).');
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="mb-0">Ambientes (aulas / laboratorios)</h3>
          <small className="text-muted">Tipo y capacidad por edificio</small>
        </div>
        <div className="d-flex gap-2">
          <div className="input-group">
            <span className="input-group-text">🔎</span>
            <input
              className="form-control"
              placeholder="Buscar por código, edificio, tipo…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" onClick={nuevo}>+ Nuevo</button>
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
                <th>Edificio</th>
                <th>Tipo</th>
                <th>Capacidad</th>
                <th>Piso</th>
                <th className="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map(a => (
                <tr key={a.id}>
                  <td>{a.id}</td>
                  <td className="fw-medium">{a.codigo}</td>
                  <td>{a.edificio_nombre}</td>
                  <td>{a.tipo_nombre}</td>
                  <td>{a.capacidad}</td>
                  <td>{a.piso}</td>
                  <td className="text-end">
                    <div className="btn-group">
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => editar(a)}>Editar</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => onDelete(a)}>Eliminar</button>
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
      <div className="modal fade" id="ambModal" tabIndex={-1} aria-hidden="true" ref={modalRef}>
        <div className="modal-dialog">
          <div className="modal-content">
            <form onSubmit={onGuardar}>
              <div className="modal-header">
                <h5 className="modal-title">{editing ? 'Editar ambiente' : 'Nuevo ambiente'}</h5>
                <button type="button" className="btn-close" onClick={closeModal}/>
              </div>
              <div className="modal-body">
                {error && <div className="alert alert-danger">{error}</div>}
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label">Edificio</label>
                    <select
                      className="form-select"
                      value={form.edificio ?? ''}
                      onChange={(e) => setForm({ ...form, edificio: Number(e.target.value) || null })}
                      required
                    >
                      <option value="">— Seleccione —</option>
                      {edificios.map(ed => (
                        <option key={ed.id} value={ed.id}>{ed.codigo} — {ed.nombre}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Tipo</label>
                    <select
                      className="form-select"
                      value={form.tipo ?? ''}
                      onChange={(e) => setForm({ ...form, tipo: Number(e.target.value) || null })}
                      required
                    >
                      <option value="">— Seleccione —</option>
                      {tipos.map(t => (<option key={t.id} value={t.id}>{t.nombre}</option>))}
                    </select>
                  </div>

                  <div className="col-md-4">
                    <label className="form-label">Código (aula)</label>
                    <input
                      className="form-control"
                      value={form.codigo}
                      onChange={(e) => setForm({ ...form, codigo: e.target.value.toUpperCase() })}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Capacidad</label>
                    <input
                      type="number" min={1}
                      className="form-control"
                      value={form.capacidad}
                      onChange={(e) => setForm({ ...form, capacidad: Number(e.target.value) })}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Piso</label>
                    <input
                      type="number" min={0}
                      className="form-control"
                      value={form.piso}
                      onChange={(e) => setForm({ ...form, piso: Number(e.target.value) })}
                      required
                    />
                  </div>
                </div>
                <div className="form-text mt-2">
                  * Validamos capacidad &gt; 0 y duplicados por edificio + código.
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
