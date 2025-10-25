import { api } from '@/lib/http';

export type Grupo = {
  id: number;
  semestre_plan: number | null; // FK
  turno: number;                // 1=mañana, 2=tarde, 3=noche (mapping local)
  nombre: string;
  codigo: string;
  capacidad?: number | null;
};

export async function listGrupos(params?: {
  codigo?: string;
  semestre_plan?: number;
  turno?: number;
}) {
  const { data } = await api.get<Grupo[]>('/grupos/', { params });
  return data;
}

export async function crearGrupo(payload: Omit<Grupo, 'id'>) {
  // Se mantiene por compatibilidad, pero la página ya NO lo usará para crear
  const { data } = await api.post<Grupo>('/grupos/', payload);
  return data;
}

export async function actualizarGrupo(id: number, payload: Partial<Omit<Grupo, 'id'>>) {
  const { data } = await api.patch<Grupo>(`/grupos/${id}/`, payload);
  return data;
}

export async function eliminarGrupo(id: number) {
  await api.delete(`/grupos/${id}/`);
}

export type OfertaConGrupoCreatePayload = {
  periodo: number;
  asignatura: number;
  docente?: number | null;
  sesion_teoria_semana?: number;
  practica_semana?: number;
  duracion_bloque_teoria?: number;
  duracion_bloque_practica?: number;
  estado?: string;
  grupo: Omit<Grupo, 'id'> | { id: number };
};

export async function crearGrupoConOferta(payload: OfertaConGrupoCreatePayload) {
  const { data } = await api.post('/ofertas/crear-con-grupo/', payload);
  return data;
}
