'use client';
import { useRouter } from 'next/navigation';
import { logout } from '@/lib/auth';

export default function LogoutButton() {
  const router = useRouter();

  const onClick = async () => {
    try { await logout(); } catch {}
    localStorage.removeItem('accessToken');
    router.replace('/login');
  };

  return (
    <button onClick={onClick} className="btn btn-outline-danger w-100">
      Cerrar sesión
    </button>
  );
}