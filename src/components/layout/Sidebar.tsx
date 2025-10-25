"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useAuth } from "@/contexts/auth-context";
import LogoutButton from "@/components/auth/LogoutButton";

type Item = { label: string; href: string; roles: string[] };
const MENU: Item[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    roles: ["Administrador", "Jefe de Carrera", "Docente", "Estudiante"],
  },
  { label: "Usuarios", href: "/admin/roles", roles: ["Administrador"] },
  {
    label: "Docentes",
    href: "/jefe/docentes",
    roles: ["Administrador", "Jefe de Carrera"],
  },
  {
    label: "Asignaturas",
    href: "/jefe/asignaturas",
    roles: ["Administrador", "Jefe de Carrera"],
  },
  {
    label: "Malla",
    href: "/jefe/asignaturas-plan",
    roles: ["Administrador", "Jefe de Carrera"],
  },
  {
    label: "Edificios",
    href: "/jefe/edificios",
    roles: ["Administrador", "Jefe de Carrera"],
  },
  {
    label: "Ambientes",
    href: "/jefe/ambientes",
    roles: ["Administrador", "Jefe de Carrera"],
  },
  {
    label: "Bloques",
    href: "/jefe/bloques",
    roles: ["Administrador", "Jefe de Carrera"],
  },
  {
    href: "/docente/disponibilidad",
    label: "Mi disponibilidad",
    roles: ["Docente"],
  },
  {
    href: "/jefe/disponibilidad",
    label: "Disponibilidad docentes",
    roles: ["Jefe de Carrera"],
  },
  {
    href: "/jefe/grupos",
    label: "Grupos",
    roles: ["Jefe de Carrera"],
  },
  {
    href: "/jefe/asignar",
    label: "Asignación",
    roles: ["Jefe de Carrera"],
  },
  {
    href: "/jefe/sesiones",
    label: "Sesiones",
    roles: ["Jefe de Carrera"],
  },
];

export default function Sidebar() {
  const { user } = useAuth();

  const visible = useMemo(() => {
    if (!user) return [];
    if (user.rol_nombre === "Administrador") return MENU;
    return MENU.filter((m) => m.roles.includes(user.rol_nombre));
  }, [user]);

  return (
    <aside className="col-12 col-md-3 col-lg-2 bg-white border-end d-flex flex-column p-0">
      <div className="p-3 border-bottom">
        <strong>Horario</strong>
        <div className="small text-secondary mt-1">
          {user ? `${user.username} · ${user.rol_nombre}` : "—"}
        </div>
      </div>

      <nav className="nav flex-column p-2">
        {visible.map((item) => (
          <Link key={item.href} href={item.href} className="nav-link">
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="mt-auto p-3 border-top">
        <LogoutButton />
      </div>
    </aside>
  );
}
