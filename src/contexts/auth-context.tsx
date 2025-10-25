'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/http';

type User = { id: number; username: string; rol_id: number; rol_nombre: string };

type AuthCtx = {
  user: User | null;
  ready: boolean;
  login: (u: string, p: string, rol_id?: number) => Promise<void>;
  logout: () => void;
};

const Ctx = createContext<AuthCtx>({ user: null, ready: false, login: async () => {}, logout: () => {} });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    if (!token) {
      setUser(null);
      setReady(true);
      return;
    }
    // ⬅️ importante: agrega el header antes de pedir /auth/me
    api.defaults.headers.common.Authorization = `Bearer ${token}`;

    api.get('/auth/me/')
      .then(res => setUser(res.data))
      .catch(() => {
        localStorage.removeItem('accessToken');
        delete api.defaults.headers.common.Authorization;
        setUser(null);
      })
      .finally(() => setReady(true));
  }, []);

  async function login(username: string, password: string, rol_id?: number) {
    const { data } = await api.post('/auth/login/', { username, password, rol_id });
    // Si tu backend devuelve accessToken en vez de token, cambia data.token → data.accessToken
    const token: string = data.accessToken ?? data.token;
    localStorage.setItem('token', token);
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
    const me = await api.get('/auth/me/');
    setUser(me.data);
    setReady(true);
  }

  function logout() {
    localStorage.removeItem('accessToken');
    delete api.defaults.headers.common.Authorization;
    setUser(null);
    setReady(true);
  }

  return <Ctx.Provider value={{ user, ready, login, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);