import { api } from './http';
export async function listOfertas(params?: any) {
    const { data } = await api.get('/ofertas/', { params });
    return data;
}