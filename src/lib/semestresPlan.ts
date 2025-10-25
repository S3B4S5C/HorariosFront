// src/lib/semestresPlan.ts
import { api } from '@/lib/http';

export type SemestrePlan = {
  id: number;
  plan: number;
  numero: number;    // 1..10
  nombre: string;    // "Semestre I", etc.
};

const unwrap = <T>(p: Promise<{ data: T }>) => p.then(r => r.data);

export const SemestresPlanApi = {
  // GET /semestres-plan/?plan=<id>
  listByPlan(planId: number): Promise<SemestrePlan[]> {
    return unwrap(api.get('/semestres-plan/', { params: { plan: planId } }));
  },
};

export async function listSemestresDePlan(plan?: number) {
  const { data } = await api.get<SemestrePlan[]>('/semestres-plan/', {
    params: { plan, ordering: 'numero' },
  });
  return data;
}