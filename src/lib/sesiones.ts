import { api } from './http';
export async function crearSesion(body: {
    oferta: number; calendario: number; ambiente: number; docente: number | null;
    tipo: number; dia_semana: number; bloque_inicio: number; bloque_duracion: number;
    estado: string; es_sustitucion: boolean;
}) {
    const { data } = await api.post('/sesiones/', body);
    return data;
}