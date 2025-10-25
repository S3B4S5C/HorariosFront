"use client";
import { useEffect, useState } from "react";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { getUsers, assignUserRole } from "@/lib/users";
import { getRoles } from "@/lib/roles";
import type { Rol, UsuarioList } from "@/types/models";

export default function AssignRolesPage() {
  useAuthGuard(["Administrador"]);

  const [users, setUsers] = useState<UsuarioList[]>([]);
  const [roles, setRoles] = useState<Rol[]>([]);
  const [pending, setPending] = useState<Record<number, number | "">>({}); 
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([getUsers(), getRoles()])
      .then(([u, r]) => {
        setRoles(r);

        
        const docenteRoleId = r.find(
          (x) => x.nombre?.toLowerCase() === "docente"
        )?.id;
        const filteredUsers = u.filter((usr) => {
          const byId = docenteRoleId ? usr.rol_id !== docenteRoleId : true;
          const byName = (usr.rol_nombre || "").toLowerCase() !== "docente";
          return byId && byName;
        });

        setUsers(filteredUsers);
      })
      .catch(() => setError("No se pudo cargar usuarios/roles."));
  }, []);

  const setUserRol = (userId: number, value: string) => {
    setPending((p) => ({ ...p, [userId]: value === "" ? "" : Number(value) }));
  };

  async function onAssign(u: UsuarioList) {
    setError("");
    const chosen = pending[u.id] !== undefined ? pending[u.id] : u.rol_id ?? "";
    if (chosen === "" || chosen === null) {
      setError("Selecciona un rol antes de asignar.");
      return;
    }
    const rol_id = Number(chosen); 

    try {
      setSavingId(u.id);
      const updated = await assignUserRole(u.id, rol_id); 
      setUsers((prev) => prev.map((p) => (p.id === u.id ? updated : p)));
      setPending((p) => {
        const { [u.id]: _omit, ...rest } = p;
        return rest;
      });
    } catch {
      setError("No se pudo asignar el rol.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <h1 className="h4 m-0">Usuarios · Asignación de roles</h1>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card shadow-sm">
        <div className="card-body">
          <div className="table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Rol actual</th>
                  <th>Nuevo rol</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="fw-medium">{u.username}</td>
                    <td>
                      <span className="badge bg-secondary">
                        {u.rol_nombre || "—"}
                      </span>
                    </td>
                    <td style={{ minWidth: 220 }}>
                      <select
                        className="form-select"
                        value={
                          pending[u.id] !== undefined
                            ? pending[u.id]
                            : u.rol_id ?? ""
                        }
                        onChange={(e) => setUserRol(u.id, e.target.value)}
                      >
                        <option value="">— Seleccionar —</option>
                        {roles
                          .filter((r) => r.nombre.toLowerCase() !== "docente") 
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.nombre}
                            </option>
                          ))}
                      </select>
                    </td>
                    <td className="text-end">
                      <button
                        className="btn btn-primary"
                        disabled={
                          savingId === u.id ||
                          (pending[u.id] ?? u.rol_id ?? "") === ""
                        }
                        onClick={() => onAssign(u)}
                      >
                        {savingId === u.id && (
                          <span className="spinner-border spinner-border-sm me-2" />
                        )}
                        Asignar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-secondary small mb-0">
            El menú visible depende del rol asignado.
          </p>
        </div>
      </div>
    </div>
  );
}
