// src/components/auth/LoginForm.tsx
'use client';
import { useForm } from 'react-hook-form';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { login, me } from '@/lib/auth';
import { api } from '@/lib/http';
import type { Login } from '@/types/models';

export default function LoginForm() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Login>();
  const [apiError, setApiError] = useState('');
  const router = useRouter();

  useEffect(() => {
    // Si ya hay token en localStorage, podríamos redirigir
    const t = localStorage.getItem('accessToken');
    if (t) api.defaults.headers.common.Authorization = `Bearer ${t}`;
  }, []);

  const onSubmit = handleSubmit(async (data) => {
    setApiError('');
    try {
      const res = await login(data); // 200 -> TokenLoginResponse
      api.defaults.headers.common.Authorization = `Bearer ${res.accessToken}`;
      localStorage.setItem('accessToken', res.accessToken);
      // Perfil opcional (para saludar/rol)
      await me();
      router.replace('/dashboard');
    } catch (err: any) {
      if (err?.response?.status === 401) setApiError('Credenciales inválidas.');
      else if (err?.response?.status === 403) setApiError('Usuario inactivo.');
      else setApiError('Ocurrió un error. Intenta de nuevo.');
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      {apiError && <div className="alert alert-danger">{apiError}</div>}

      <div className="mb-3">
        <label htmlFor="username" className="form-label">Usuario</label>
        <input id="username" className="form-control form-control-lg"
               {...register('username', { required: 'Ingresa tu usuario' })}/>
        {errors.username && <div className="invalid-feedback d-block">{errors.username.message}</div>}
      </div>

      <div className="mb-2">
        <div className="d-flex justify-content-between align-items-center">
          <label htmlFor="password" className="form-label mb-0">Contraseña</label>
          <a className="small text-decoration-none" href="#">¿Olvidaste tu contraseña?</a>
        </div>
        <input id="password" type="password" className="form-control form-control-lg"
               {...register('password', { required: 'Ingresa tu contraseña' })}/>
        {errors.password && <div className="invalid-feedback d-block">{errors.password.message}</div>}
      </div>

      <div className="form-check my-3">
        <input className="form-check-input" type="checkbox" id="remember" />
        <label className="form-check-label" htmlFor="remember">Recordarme</label>
      </div>

      <button className="btn btn-primary btn-lg w-100" disabled={isSubmitting}>
        {isSubmitting && <span className="spinner-border spinner-border-sm me-2" />}
        Ingresar
      </button>
    </form>
  );
}
