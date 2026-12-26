'use client';
import { useCallback, useEffect, useState } from 'react';
export class ApiError extends Error { constructor(public status: number, message: string, public fields?: Record<string, string>) { super(message); } }
export async function api<T = any>(path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  let r: Response; try { r = await fetch(`/api/v1${path}`, { method, headers: { 'x-donmelion': '1', ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...headers }, body: body !== undefined ? JSON.stringify(body) : undefined }); } catch { throw new ApiError(0, 'Sem conexão com o servidor.'); }
  const j = await r.json().catch(() => null); if (!r.ok) { if (r.status === 401 && !location.pathname.startsWith('/entrar')) location.assign('/entrar'); throw new ApiError(r.status, j?.error?.message || 'O servidor não respondeu direito.', j?.error?.fields); } return j as T;
}
/** Avisa todas as telas abertas para buscar de novo (mudança local ou vinda do servidor em tempo real). */
export const touch = () => window.dispatchEvent(new Event('dm:dados'));
export function useApi<T = any>(path: string | null) {
  const [s, set] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: !!path }), load = useCallback(async () => { if (!path) return; try { const data = await api<T>(path); set({ data, loading: false }); } catch (e: any) { set((o) => ({ ...o, error: e.message, loading: false })); } }, [path]);
  useEffect(() => { let t: any; load(); const f = () => { clearTimeout(t); t = setTimeout(load, 250); }; window.addEventListener('dm:dados', f); return () => { clearTimeout(t); window.removeEventListener('dm:dados', f); }; }, [load]); return { ...s, reload: load };
}
export const money = (v: any) => (v == null || v === '' ? 'não informado' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
export const moneyIn = (v: any) => (v == null ? '' : Number(v).toFixed(2).replace('.', ','));
export const dt = (s?: string | null) => (s ? s.slice(0, 10).split('-').reverse().join('/') : 'sem data');
export const when = (s?: string | null) => (s ? new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
export const hoje = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
export const pct = (v: any) => (v == null ? 'sem dados' : `${Math.round(v * 100)}%`);
