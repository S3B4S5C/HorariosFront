// @/lib/algoritmos.ts
import { api } from './http'; // tu instancia axios con JWT

export async function asignarDocentes(body: { periodo: number }) {
  const { data } = await api.post('/algoritmos/asignar-docentes/', body);
  return data; // puede ser string u objeto
}

export async function validarConflictos(body: { periodo: number }) {
  const { data } = await api.post('/algoritmos/conflictos/', body);
  return data;
}

export async function totalesPorDocente(body: { periodo: number }) {
  const { data } = await api.post('/algoritmos/totales-docentes/', body);
  return data;
}
