'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import {
  Docente,
  listDocentes,
  crearDocenteConUsuario,
  actualizarDocente,
  eliminarDocente,
} from '@/lib/docentes';
import { Modal } from 'bootstrap';

type FormState = {
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  password: string,
  nombre_completo: string;
  cmin: number;
  cmax: number;
  activo: boolean;
};

const EMPTY_FORM: FormState = {
  username: '',
  first_name: '',
  last_name: '',
  email: '',
  password: '',
  nombre_completo: '',
  cmin: 0,
  cmax: 0,
  activo: true,
};

export default function DocentesPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [items, setItems] = useState<Docente[]>([]);
  const [q, setQ] = useState('');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Docente | null>(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  // ---- Modal programático (Bootstrap) ----
  const modalRef = useRef<HTMLDivElement>(null);
  const modalInstanceRef = useRef<Modal | null>(null);
  useEffect(() => {
    // Cargar el JS de Bootstrap si no lo tienes ya global
    import('bootstrap/dist/js/bootstrap.bundle.min.js').then((m) => {
      if (modalRef.current && !modalInstanceRef.current) {
        // @ts-ignore
        modalInstanceRef.current = new m.Modal(modalRef.current);
      }
    });
  }, []);
  const openModal = () => modalInstanceRef.current?.show();
  const closeModal = () => modalInstanceRef.current?.hide();

  // ---- Guard + carga inicial ----
  useEffect(() => {
    if (loading) return;
    if (!user) return router.replace('/login');
    if (user.rol_nombre !== 'Jefe de Carrera') return router.replace('/dashboard');

    (async () => {
      try {
        const data = await listDocentes();
        setItems(data);
      } catch {
        setError('No se pudo cargar la lista de docentes.');
      }
    })();
  }, [loading, user, router]);

  const filtrados = useMemo(() => {
    const s = q.toLowerCase();
    return items.filter((d) =>
      (d.username + ' ' + d.nombre_completo + ' ' + d.email).toLowerCase().includes(s),
    );
  }, [items, q]);

  // ---- Abrir modal en modo crear/editar ----
  function nuevo() {
    setEditing(null);
    setForm(EMPTY_FORM);
    openModal();
  }
  function editar(d: Docente) {
    setEditing(d);
    setForm({
      username: d.username ?? '',
      first_name: d.first_name ?? '',
      last_name: d.last_name ?? '',
      email: d.email ?? '',
      password: '',
      nombre_completo: d.nombre_completo ?? '',
      cmin: d.carga_min_semanal ?? 0,
      cmax: d.carga_max_semanal ?? 0,
      activo: d.activo ?? true,
    });
    openModal();
  }

  // ---- Guardar (crear/editar) ----
  async function onGuardar(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (form.cmin > form.cmax) {
      setError('La carga mínima no puede ser mayor que la máxima.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await actualizarDocente(editing.id, {
          nombre_completo: form.nombre_completo,
          carga_min_semanal: form.cmin,
          carga_max_semanal: form.cmax,
          activo: form.activo,
        });
      } else {
        await crearDocenteConUsuario({
          username: form.username,
          first_name: form.first_name,
          last_name: form.last_name,
          email: form.email,
          password: form.password,
          nombre_completo: form.nombre_completo,
          carga_min_semanal: form.cmin,
          carga_max_semanal: form.cmax,
          activo: form.activo,
        });
      }
      setItems(await listDocentes());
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

  // ---- Eliminar ----
  async function onDelete(d: Docente) {
    if (!confirm(`¿Eliminar al docente ${d.nombre_completo}?`)) return;
    try {
      await eliminarDocente(d.id);
      setItems(await listDocentes());
    } catch {
      alert('No se pudo eliminar.');
    }
  }

  // ---- Toggle activo ----
  async function toggleActivo(d: Docente) {
    try {
      await actualizarDocente(d.id, { activo: !d.activo });
      setItems(await listDocentes());
    } catch {
      alert('No se pudo cambiar el estado.');
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="mb-0">Docentes</h3>
          <small className="text-muted">Gestione alta, edición y estado</small>
        </div>
        <div className="d-flex gap-2">
          <div className="input-group">
            <span className="input-group-text">🔎</span>
            <input
              className="form-control"
              placeholder="Buscar por nombre o usuario"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" onClick={nuevo}>
            + Nuevo docente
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
                <th>Usuario</th>
                <th>Nombre</th>
                <th>Email</th>
                <th>Min/Max semanal</th>
                <th>Estado</th>
                <th className="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((d) => (
                <tr key={d.id}>
                  <td>{d.id}</td>
                  <td>{d.username}</td>
                  <td>{d.nombre_completo}</td>
                  <td>{d.email}</td>
                  <td>
                    {d.carga_min_semanal ?? 0} / {d.carga_max_semanal ?? 0}
                  </td>
                  <td>
                    <span className={`badge ${d.activo ? 'bg-success' : 'bg-secondary'}`}>
                      {d.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="text-end">
                    <div className="btn-group">
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => editar(d)}>
                        Editar
                      </button>
                      <button
                        className={`btn btn-sm btn-outline-${d.activo ? 'warning' : 'success'}`}
                        onClick={() => toggleActivo(d)}
                      >
                        {d.activo ? 'Deshabilitar' : 'Activar'}
                      </button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => onDelete(d)}>
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtrados.length && (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-4">
                    Sin resultados
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL */}
      <div className="modal fade" id="docenteModal" tabIndex={-1} aria-hidden="true" ref={modalRef}>
        <div className="modal-dialog modal-lg modal-dialog-scrollable">
          <div className="modal-content">
            <form onSubmit={onGuardar}>
              <div className="modal-header">
                <h5 className="modal-title">{editing ? 'Editar Docente' : 'Nuevo Docente'}</h5>
                <button type="button" className="btn-close" onClick={closeModal} />
              </div>

              <div className="modal-body">
                {/* Campos de Usuario SOLO en crear */}
                {!editing && (
                  <div className="row g-3">
                    <div className="col-md-4">
                      <label className="form-label">Usuario</label>
                      <input
                        className="form-control"
                        required
                        value={form.username}
                        onChange={(e) => setForm({ ...form, username: e.target.value })}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label">Nombres</label>
                      <input
                        className="form-control"
                        required
                        value={form.first_name}
                        onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label">Apellidos</label>
                      <input
                        className="form-control"
                        required
                        value={form.last_name}
                        onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Email</label>
                      <input
                        type="email"
                        className="form-control"
                        required
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Contraseña</label>
                      <input
                        type="password"
                        className="form-control"
                        required
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                      />
                    </div>
                  </div>
                )}

                <div className="row g-3 mt-1">
                  <div className="col-md-6">
                    <label className="form-label">Nombre completo</label>
                    <input
                      className="form-control"
                      required
                      value={form.nombre_completo}
                      onChange={(e) => setForm({ ...form, nombre_completo: e.target.value })}
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label">Carga mínima semanal (hrs)</label>
                    <input
                      type="number"
                      min={0}
                      className="form-control"
                      value={form.cmin}
                      onChange={(e) => setForm({ ...form, cmin: Number(e.target.value) })}
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label">Carga máxima semanal (hrs)</label>
                    <input
                      type="number"
                      min={0}
                      className="form-control"
                      value={form.cmax}
                      onChange={(e) => setForm({ ...form, cmax: Number(e.target.value) })}
                    />
                  </div>
                  <div className="col-md-3 d-flex align-items-end">
                    <div className="form-check">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id="activo"
                        checked={form.activo}
                        onChange={(e) => setForm({ ...form, activo: e.target.checked })}
                      />
                      <label className="form-check-label" htmlFor="activo">
                        Activo
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancelar
                </button>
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
