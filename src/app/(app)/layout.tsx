'use client';

import { AuthProvider, useAuth } from '@/contexts/auth-context';
import AppShell from '@/components/layout/AppShell';

function Inner({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();

  if (!ready) {
    return (
      <div className="p-4 d-flex align-items-center gap-2">
        <div className="spinner-border" role="status" aria-hidden="true" />
        <span>Cargando…</span>
      </div>
    );
  }

  if (!user) return null;

  return <AppShell>{children}</AppShell>;
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <Inner>{children}</Inner>
    </AuthProvider>
  );
}
