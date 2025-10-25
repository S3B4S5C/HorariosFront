// src/lib/http.ts
import axios from 'axios';

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE, // p.ej. http://localhost:8000/api
  withCredentials: true,                    // importante p/ cookies httpOnly
  headers: { 'Content-Type': 'application/json' },
});
