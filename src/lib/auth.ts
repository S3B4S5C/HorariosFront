// src/lib/auth.ts
import { api } from '@/lib/http';
import type { Login, TokenLoginResponse, Usuario } from '@/types/models';

export async function login(data: Login): Promise<TokenLoginResponse> {
  const { data: res } = await api.post('/auth/login/', data);
  return res;
}

export async function me(): Promise<Usuario> {
  const { data } = await api.get('/auth/me/');
  return data;
}

export async function refresh(): Promise<void> {
  await api.post('/auth/refresh/'); // solo reemite access token usando cookie
}

export async function logout(): Promise<void> {
  await api.post('/auth/logout/');
}
