import { api } from '@/lib/http';

export type Bloque = {
  id: number;
  calendario: number;
  num_bloque: number;
  hora_ini: string;
  hora_fin: string;
};

const BASE = '/bloques/';

export async function listBloques(calendario: number) {
  const { data } = await api.get<Bloque[]>(BASE, { params: { calendario } });
  return data;
}

export async function crearBloque(payload: Omit<Bloque, 'id'>) {
  const { data } = await api.post<Bloque>(BASE, payload);
  return data;
}

export async function actualizarBloque(id: number, payload: Partial<Omit<Bloque, 'id'>>) {
  const { data } = await api.put<Bloque>(`${BASE}${id}/`, payload);
  return data;
}

export async function eliminarBloque(id: number) {
  await api.delete(`${BASE}${id}/`);
}