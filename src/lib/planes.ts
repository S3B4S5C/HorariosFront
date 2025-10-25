import { api } from '@/lib/http';

export type PlanEstudio = {
  id: number;
  carrera: number;
  anio: number;
  vigente_desde: string; 
  vigente_hasta: string | null;
  label?: string;
};

const unwrap = <T>(p: Promise<{ data: T }>) => p.then(r => r.data);

export const PlanesApi = {
  // GET /planes/?ordering=-anio
  list(): Promise<PlanEstudio[]> {
    return unwrap(api.get('/planes/'));
  },
};

export async function getPlanActual() {
  const { data } = await api.get<PlanEstudio>('/planes/actual/');
  return data;
}

export async function listPlanes(params?: { carrera?: number; anio?: number; ordering?: string }) {
  const { data } = await api.get<PlanEstudio[]>('/planes/', { params });
  return data;
}