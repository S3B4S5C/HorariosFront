'use client';
import { useAuth } from '@/contexts/auth-context';
import { useAuthGuard } from '@/hooks/useAuthGuard';

export default function DashboardPage() {
  useAuthGuard(['Administrador','Jefe de Carrera','Docente','Estudiante']);
  const { user } = useAuth();

  return (
    <div>
      <h1 className="h4 mb-3">Dashboard</h1>
      <p className="text-secondary">Hola {user?.username}, rol: {user?.rol_nombre}</p>
      <div className="alert alert-info">Aquí mostraremos tarjetas/menús según tu rol.</div>
    </div>
  );
}