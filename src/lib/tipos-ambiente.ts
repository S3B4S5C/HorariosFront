import { api } from '@/lib/http';

export type TipoAmbiente = {
  id: number;
  nombre: string;
  descripcion?: string;
};

const BASE = '/tipos-ambiente/';

export async function listTiposAmbiente(): Promise<TipoAmbiente[]> {
  const { data } = await api.get<TipoAmbiente[]>(BASE);
  return data;
}