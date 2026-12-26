'use client';
import { AskBox } from '@/components/agente';
import { Page } from '@/components/ui';
export default function P() { return <Page title="Cérebro Mestre" desc="Escolhe os agentes, cada um lê os dados reais que você pode ver, e a resposta volta consolidada."><AskBox agent="cerebro" placeholder="Escreva em linguagem natural" suggestions={['O que temos para hoje?', 'Como está a situação financeira da empresa?', 'Quero aumentar as vendas.', 'Precisamos lançar uma nova coleção na próxima semana.']} /></Page>; }
