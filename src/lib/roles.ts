// src/lib/roles.ts
import { api } from '@/lib/http';
import type { Rol } from '@/types/models';

export async function getRoles(): Promise<Rol[]> {
  const { data } = await api.get('/roles/');
  return data;
}
