// src/lib/asignaturasPlan.ts
import { api } from '@/lib/http';

export type AsignaturaPlan = {
  id: number;
  plan: number;
  plan_label: string;          // readOnly
  asignatura: number;
  asignatura_sigla: string;    // readOnly
  hora_teoria_semana?: number;
  hora_practica_semana?: number;
  semestre?: number | null;
};

const unwrap = <T>(p: Promise<{ data: T }>) => p.then(r => r.data);

export const AsignaturaPlanApi = {
  list(): Promise<AsignaturaPlan[]> {
    return unwrap(api.get('/asignaturas-plan/'));
  },
  create(payload: Omit<AsignaturaPlan, 'id' | 'plan_label' | 'asignatura_sigla'>): Promise<AsignaturaPlan> {
    return unwrap(api.post('/asignaturas-plan/', payload));
  },
  patch(id: number, payload: Partial<Omit<AsignaturaPlan, 'id' | 'plan_label' | 'asignatura_sigla'>>): Promise<AsignaturaPlan> {
    return unwrap(api.patch(`/asignaturas-plan/${id}/`, payload));
  },
  remove(id: number): Promise<void> {
    return api.delete(`/asignaturas-plan/${id}/`).then(() => undefined);
  },
};
