import { api } from '@/lib/http';

export type Ambiente = {
  id: number;
  edificio: number;
  tipo: number;
  codigo: string;
  capacidad: number;
  piso: number;
  edificio_nombre?: string; // readOnly
  tipo_nombre?: string;     // readOnly
};

const BASE = '/ambientes/';

export async function listAmbientes(params?: { capacidad?: number; edificio?: number; piso?: number; tipo?: number; }) {
  const { data } = await api.get<Ambiente[]>(BASE, { params });
  return data;
}

export async function crearAmbiente(payload: Omit<Ambiente, 'id' | 'edificio_nombre' | 'tipo_nombre'>) {
  const { data } = await api.post<Ambiente>(BASE, payload);
  return data;
}

export async function actualizarAmbiente(id: number, payload: Partial<Omit<Ambiente, 'id' | 'edificio_nombre' | 'tipo_nombre'>>) {
  const { data } = await api.put<Ambiente>(`${BASE}${id}/`, payload);
  return data;
}

export async function eliminarAmbiente(id: number) {
  await api.delete(`${BASE}${id}/`);
}