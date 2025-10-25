'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Modal } from 'bootstrap';
import { useAuth } from '@/contexts/auth-context';
import { useAuthGuard } from '@/hooks/useAuthGuard';
import {
  Edificio,
  listEdificios,
  crearEdificio,
  actualizarEdificio,
  eliminarEdificio,
} from '@/lib/edificios';

type FormState = {
  codigo: string;
  nombre: string;
  direccion: string; // ← reemplaza "ubicacion"
};

const EMPTY: FormState = { codigo: '', nombre: '', direccion: '' };

export default function EdificiosPage() {
  // Solo Jefe de Carrera
  useAuthGuard(['Jefe de Carrera']);
  const { user, ready } = useAuth();
  const router = useRouter();

  const [items, setItems] = useState<Edificio[]>([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Edificio | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);

  // Modal programático Bootstrap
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
      try { setItems(await listEdificios()); }
      catch { setError('No se pudo cargar la lista de edificios.'); }
    })();
  }, [ready, user, router]);

  const filtrados = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items.filter(e =>
      (e.codigo + ' ' + e.nombre + ' ' + (e.direccion ?? '')).toLowerCase().includes(s)
    );
  }, [items, q]);

  function nuevo() {
    setEditing(null);
    setForm(EMPTY);
    setError('');
    openModal();
  }

  function editar(e: Edificio) {
    setEditing(e);
    setForm({
      codigo: e.codigo ?? '',
      nombre: e.nombre ?? '',
      direccion: e.direccion ?? '',
    });
    setError('');
    openModal();
  }

  async function onGuardar(ev: React.FormEvent) {
    ev.preventDefault();
    setError('');

    const codigo = (form.codigo ?? '').trim().toUpperCase();
    const nombre = (form.nombre ?? '').trim();
    const direccion = (form.direccion ?? '').trim();

    // Validación básica y duplicados (front)
    if (!nombre || (!editing && !codigo)) {
      setError('Código y nombre son obligatorios.');
      return;
    }
    if (!editing && items.some(i => i.codigo.toUpperCase() === codigo)) {
      setError('Ya existe un edificio con ese código.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await actualizarEdificio(editing.id, { nombre, direccion });
      } else {
        await crearEdificio({ codigo, nombre, direccion });
      }
      setItems(await listEdificios());
      closeModal();
    } catch (err: any) {
      const msg = err?.response?.data
        ? (typeof err.response.data === 'string' ? err.response.data : JSON.stringify(err.response.data))
        : 'Error al guardar.';
      setError(msg);
    } finally { setSaving(false); }
  }

  async function onDelete(e: Edificio) {
    if (!confirm(`¿Eliminar el edificio ${e.codigo} – ${e.nombre}?`)) return;
    try {
      await eliminarEdificio(e.id);
      setItems(await listEdificios());
    } catch {
      alert('No se pudo eliminar (puede estar en uso).');
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="mb-0">Edificios</h3>
          <small className="text-muted">Código único, nombre y dirección</small>
        </div>
        <div className="d-flex gap-2">
          <div className="input-group">
            <span className="input-group-text">🔎</span>
            <input
              className="form-control"
              placeholder="Buscar por código, nombre o dirección"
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
                <th>Nombre</th>
                <th>Dirección</th>
                <th className="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((e) => (
                <tr key={e.id}>
                  <td>{e.id}</td>
                  <td className="fw-medium">{e.codigo}</td>
                  <td>{e.nombre}</td>
                  <td className="text-muted">{e.direccion || '-'}</td>
                  <td className="text-end">
                    <div className="btn-group">
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => editar(e)}>Editar</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => onDelete(e)}>Eliminar</button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtrados.length && (
                <tr>
                  <td colSpan={5} className="text-center text-muted py-4">Sin resultados</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Crear/Editar */}
      <div className="modal fade" id="edifModal" tabIndex={-1} aria-hidden="true" ref={modalRef}>
        <div className="modal-dialog">
          <div className="modal-content">
            <form onSubmit={onGuardar}>
              <div className="modal-header">
                <h5 className="modal-title">{editing ? 'Editar edificio' : 'Nuevo edificio'}</h5>
                <button type="button" className="btn-close" onClick={closeModal} />
              </div>
              <div className="modal-body">
                {error && <div className="alert alert-danger">{error}</div>}
                <div className="row g-3">
                  {!editing && (
                    <div className="col-md-4">
                      <label className="form-label">Código (único)</label>
                      <input
                        className="form-control"
                        value={form.codigo}
                        onChange={(e) => setForm({ ...form, codigo: e.target.value.toUpperCase() })}
                        required
                      />
                    </div>
                  )}
                  <div className={editing ? 'col-12' : 'col-md-8'}>
                    <label className="form-label">Nombre</label>
                    <input
                      className="form-control"
                      value={form.nombre}
                      onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label">Dirección</label>
                    <input
                      className="form-control"
                      value={form.direccion}
                      onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                      placeholder="(opcional) dirección, referencia…"
                    />
                  </div>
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
