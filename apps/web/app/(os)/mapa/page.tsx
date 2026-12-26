'use client';
import { Mapa } from '@/components/mapa';
import { Page, State } from '@/components/ui';
import { useApi } from '@/lib/api';
export default function P() { const s = useApi('/dashboard'); return <Page title="Mapa da Empresa" desc="Arraste para organizar, use a roda do mouse para aproximar e toque num departamento para abrir."><State s={s}>{s.data && <Mapa data={s.data} tall />}</State></Page>; }
