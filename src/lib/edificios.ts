import { api } from '@/lib/http';

export type Edificio = {
  id: number;
  codigo: string;
  nombre: string;
  direccion?: string;
};

const BASE = '/edificios/';

export async function listEdificios(params?: { codigo?: string; nombre?: string }): Promise<Edificio[]> {
  const { data } = await api.get<Edificio[]>(BASE, { params });
  return data;
}

export async function crearEdificio(payload: Omit<Edificio, 'id'>): Promise<Edificio> {
  const { data } = await api.post<Edificio>(BASE, payload);
  return data;
}

export async function actualizarEdificio(id: number, payload: Partial<Omit<Edificio, 'id'>>) {
  const { data } = await api.put<Edificio>(`${BASE}${id}/`, payload);
  return data;
}

export async function eliminarEdificio(id: number) {
  await api.delete(`${BASE}${id}/`);
}
