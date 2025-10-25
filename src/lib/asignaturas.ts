import { api } from '@/lib/http';
export type Asignatura = { id: number; sigla: string; nombre: string };

export async function listAsignaturas(): Promise<Asignatura[]> {
  const { data } = await api.get('/asignaturas/'); return data;
}
export async function crearAsignatura(p: Omit<Asignatura,'id'>): Promise<Asignatura> {
  const { data } = await api.post('/asignaturas/', p); return data;
}
export async function actualizarAsignatura(id: number, p: Partial<Omit<Asignatura,'id'>>) {
  const { data } = await api.patch(`/asignaturas/${id}/`, p); return data as Asignatura;
}
export async function eliminarAsignatura(id: number) {
  await api.delete(`/asignaturas/${id}/`);
}
