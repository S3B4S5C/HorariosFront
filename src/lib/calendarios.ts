import { api } from '@/lib/http';

export type Calendario = {
  id: number;
  periodo: number;
  dias_habiles?: number;
  hora_inicio: string;          // "HH:MM"
  duracion_bloque_min?: number; // base, p.ej. 45
};

const BASE = '/calendarios/';

export async function listCalendarios(): Promise<Calendario[]> {
  const { data } = await api.get<Calendario[]>(BASE);
  return data;
}

export async function crearCalendario(payload: Omit<Calendario, 'id'>) {
  const { data } = await api.post<Calendario>(BASE, payload);
  return data;
}

export async function actualizarCalendario(id: number, payload: Partial<Omit<Calendario, 'id'>>) {
  const { data } = await api.put<Calendario>(`${BASE}${id}/`, payload);
  return data;
}

export async function eliminarCalendario(id: number) {
  await api.delete(`${BASE}${id}/`);
}