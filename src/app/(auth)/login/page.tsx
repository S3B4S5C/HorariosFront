'use client';
import LoginForm from '@/components/auth/LoginForm';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function LoginPage() {
  const { user, ready } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!ready) return;       // espera a que el contexto termine de cargar
    if (user) router.replace('/dashboard');
  }, [user, ready, router]);
  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-12 col-md-8 col-lg-5">
          <div className="card shadow border-0 rounded-4">
            <div className="card-body p-4 p-sm-5">
              <div className="text-center mb-4">
                <h1 className="h4 d-inline">Acceso al Sistema</h1>
                <p className="text-secondary mt-2 mb-0">
                  Jefe de Carrera • Administrador • Docente • Estudiante
                </p>
              </div>
              <LoginForm />
              <hr className="my-4" />
              <p className="text-center text-secondary small mb-0">
                Bloqueo temporal tras múltiples intentos fallidos.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
