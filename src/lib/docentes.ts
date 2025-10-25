import { api } from '@/lib/http';

export type Docente = {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  nombre_completo: string;
  carga_min_semanal?: number | null;
  carga_max_semanal?: number | null;
  activo?: boolean;
};

type CrearDocente = {
  username: string;
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  nombre_completo: string;
  carga_min_semanal?: number | null;
  carga_max_semanal?: number | null;
  activo?: boolean;
};


export async function listDocentes(): Promise<Docente[]> {
  const { data } = await api.get('/docentes/');
  return data;
}

// Alta combinada: crea Usuario + Docente
export async function crearDocenteConUsuario(payload: Partial<CrearDocente>) {
  const { data } = await api.post('/docentes/crear-con-usuario/', payload);
  return data as Docente;
}

export async function actualizarDocente(id: number, payload: Partial<Docente>) {
  const { data } = await api.patch(`/docentes/${id}/`, payload);
  return data as Docente;
}

export async function eliminarDocente(id: number) {
  await api.delete(`/docentes/${id}/`);
}