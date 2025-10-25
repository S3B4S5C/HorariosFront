import { api } from '@/lib/http';

export type MarcaGrilla = {
  id: number;
  docente: number;
  valor: string;     // ahora "2-5"
  peso?: number;
  tipo?: string;
};

export const keyDB = (dia: number, bloq: number) => `${dia}-${bloq}`;

// ----- API -----
const BASE = '/disponibilidad-grilla/';

export async function listMarcas(): Promise<MarcaGrilla[]> {
  const { data } = await api.get<MarcaGrilla[]>(BASE);
  return data;
}


export async function bulkUpsert(docente: number, selected: Set<string>, peso = 1) {
  const items = Array.from(selected).map(v => ({ valor: v, peso }));
  await api.post(`${BASE}bulk-upsert/`, { docente, items });
}

export async function guardarDiferencias(
  docenteId: number,
  _existentes: MarcaGrilla[],
  seleccionadas: Set<string>
) {
  return bulkUpsert(docenteId, seleccionadas, 1);
}
