// src/lib/users.ts
import { api } from '@/lib/http';
import type { UsuarioList } from '@/types/models';

export async function getUsers(): Promise<UsuarioList[]> {
  const { data } = await api.get('/usuarios/');
  return data;
}

// ✅ este endpoint ahora manda rol_id
export async function assignUserRole(userId: number, rol_id: number) {
  const { data } = await api.post(`/usuarios/${userId}/asignar-rol/`, { rol_id });
  return data as UsuarioList;
}
