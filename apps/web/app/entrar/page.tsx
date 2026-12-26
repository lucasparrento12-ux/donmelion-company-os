'use client';
import { useEffect, useState } from 'react';
import { Form } from '@/components/ui';
import { api } from '@/lib/api';
export default function Entrar() {
  const [st, setSt] = useState<{ configured: boolean } | null>(null), [err, setErr] = useState(''); useEffect(() => { api('/auth/status').then(setSt, (e) => setErr(e.message)); }, []); const go = () => location.assign('/');
  return <main className="grid min-h-dvh place-items-center p-4"><section className="painel w-[min(440px,100%)] p-7"><p className="mb-6 font-titulo text-3xl font-semibold text-gelo">DONMELION<span className="block text-base tracking-[.2em] text-ciano">COMPANY OS</span></p>{err && <p role="alert">{err}</p>}
    {st?.configured && <><Form label="Entrar" fields={[{ k: 'email', label: 'E-mail', type: 'email', required: true }, { k: 'password', label: 'Senha', type: 'password', required: true }]} submit={async (v) => { await api('/auth/login', 'POST', v); go(); }} /><p className="mt-5 text-sm text-fraco">Esqueceu a senha? Peça ao administrador um link de nova senha, em Equipe → Acessos.</p></>}
    {st && !st.configured && <><h1 className="mb-1 !text-2xl">Primeira instalação</h1><p className="mb-5 text-fraco">Crie a empresa e o primeiro administrador.</p><Form label="Criar empresa" fields={[{ k: 'setupToken', label: 'Código de instalação', type: 'password', required: true, hint: 'É o SETUP_TOKEN do arquivo .env do servidor.' }, { k: 'company', label: 'Nome da empresa', required: true, init: 'DONMELION' }, { k: 'name', label: 'Seu nome', required: true }, { k: 'email', label: 'Seu e-mail', type: 'email', required: true }, { k: 'password', label: 'Senha', type: 'password', required: true, hint: 'Ao menos 10 caracteres.' }]} submit={async (v) => { await api('/auth/setup', 'POST', v); go(); }} /></>}</section></main>;
}
