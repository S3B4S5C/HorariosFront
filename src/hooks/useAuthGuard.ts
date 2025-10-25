'use client';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';

export function useAuthGuard(allowedRoles?: string[]) {
  const { user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!ready) return;               // ⬅️ evita saltar antes de tiempo

    if (!user) {
      if (pathname !== '/login') router.replace('/login');
      return;
    }

    // Admin ve todo
    if (!allowedRoles || !allowedRoles.length) return;
    if (user.rol_nombre === 'Administrador') return;

    if (!allowedRoles.includes(user.rol_nombre)) {
      if (pathname !== '/dashboard') router.replace('/dashboard');
    }
  }, [ready, user, allowedRoles, router, pathname]);
}