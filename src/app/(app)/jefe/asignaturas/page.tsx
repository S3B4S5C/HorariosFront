"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import {
  Asignatura,            // => { id: number; sigla: string; nombre: string }
  listAsignaturas,       // GET /asignaturas/
  crearAsignatura,       // POST /asignaturas/
  actualizarAsignatura,  // PATCH /asignaturas/{id}/
  eliminarAsignatura,    // DELETE /asignaturas/{id}/
} from "@/lib/asignaturas";
import { Modal } from "bootstrap";

type FormState = {
  sigla: string;
  nombre: string;
};

const EMPTY: FormState = { sigla: "", nombre: "" };

export default function AsignaturasPage() {
  useAuthGuard(["Administrador", "Jefe de Carrera"]); // Admin pasa siempre
  const { user, ready } = useAuth();
  const router = useRouter();

  const [items, setItems] = useState<Asignatura[]>([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Asignatura | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);

  // Modal programático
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
    if (!user) return router.replace("/login");
    (async () => {
      try {
        setItems(await listAsignaturas());
      } catch {
        setError("No se pudo cargar las asignaturas.");
      }
    })();
  }, [ready, user, router]);

  // Búsqueda por sigla o nombre
  const filtrados = useMemo(() => {
    const s = q.toLowerCase();
    return items.filter((a) =>
      (a.sigla + " " + a.nombre).toLowerCase().includes(s)
    );
  }, [items, q]);

  function nuevo() {
    setEditing(null);
    setForm(EMPTY);
    setError("");
    openModal();
  }

  function editar(a: Asignatura) {
    setEditing(a);
    setForm({ sigla: a.sigla ?? "", nombre: a.nombre ?? "" });
    setError("");
    openModal();
  }

  async function onGuardar(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const sigla = (form.sigla ?? "").trim();
    const nombre = (form.nombre ?? "").trim();

    if (!sigla || !nombre) {
      setError("Sigla y nombre son obligatorios.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await actualizarAsignatura(editing.id, { sigla, nombre });
      } else {
        await crearAsignatura({ sigla, nombre });
      }
      setItems(await listAsignaturas());
      closeModal();
    } catch (err: any) {
      const msg = err?.response?.data
        ? typeof err.response.data === "string"
          ? err.response.data
          : JSON.stringify(err.response.data)
        : "Error al guardar.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(a: Asignatura) {
    if (!confirm(`¿Eliminar la asignatura ${a.sigla} – ${a.nombre}?`)) return;
    try {
      await eliminarAsignatura(a.id);
      setItems(await listAsignaturas());
    } catch {
      alert("No se pudo eliminar.");
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="mb-0">Asignaturas (base)</h3>
          <small className="text-muted">
            Catálogo de asignaturas (sigla + nombre)
          </small>
        </div>
        <div className="d-flex gap-2">
          <div className="input-group">
            <span className="input-group-text">🔎</span>
            <input
              className="form-control"
              placeholder="Buscar por sigla o nombre"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" onClick={nuevo}>
            + Nueva
          </button>
        </div>
      </div>

      {error && !modal && <div className="alert alert-danger">{error}</div>}

      <div className="card shadow-sm">
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>#</th>
                <th>Sigla</th>
                <th>Nombre</th>
                <th className="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((a) => (
                <tr key={a.id}>
                  <td>{a.id}</td>
                  <td className="fw-medium">{a.sigla}</td>
                  <td>{a.nombre}</td>
                  <td className="text-end">
                    <div className="btn-group">
                      <button
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => editar(a)}
                      >
                        Editar
                      </button>
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => onDelete(a)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtrados.length && (
                <tr>
                  <td colSpan={4} className="text-center text-muted py-4">
                    Sin resultados
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Crear/Editar */}
      <div
        className="modal fade"
        id="asigModal"
        tabIndex={-1}
        aria-hidden="true"
        ref={modalRef}
      >
        <div className="modal-dialog">
          <div className="modal-content">
            <form onSubmit={onGuardar}>
              <div className="modal-header">
                <h5 className="modal-title">
                  {editing ? "Editar asignatura" : "Nueva asignatura"}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={closeModal}
                />
              </div>
              <div className="modal-body">
                {error && <div className="alert alert-danger">{error}</div>}
                <div className="row g-3">
                  <div className="col-md-4">
                    <label className="form-label">Sigla (única)</label>
                    <input
                      className="form-control"
                      value={form.sigla}
                      onChange={(e) =>
                        setForm({ ...form, sigla: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="col-md-8">
                    <label className="form-label">Nombre</label>
                    <input
                      className="form-control"
                      value={form.nombre}
                      onChange={(e) =>
                        setForm({ ...form, nombre: e.target.value })
                      }
                      required
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeModal}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Guardando…" : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
