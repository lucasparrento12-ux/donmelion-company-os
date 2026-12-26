import type { Prisma, PrismaClient, Tx } from '@donmelion/db';
import { addDays, day, TRIGGERS, today, toCents } from '@donmelion/shared';
export type Publish = (channel: 'notificacao' | 'dados' | 'agente', data: { companyId: string; [k: string]: unknown }) => void;

/** Grava o evento junto com o fato (mesma transação). dedupeKey repetida é ignorada. */
export async function emit(tx: Tx, companyId: string, type: string, payload: Record<string, unknown>, dedupeKey?: string) {
  await tx.outboxEvent.createMany({ data: [{ companyId, type, payload: payload as Prisma.InputJsonValue, dedupeKey: dedupeKey ?? null }], skipDuplicates: true });
}
export async function notify(tx: Tx, publish: Publish, n: { companyId: string; area: string; type: string; text: string; userId?: string | null }) {
  const r = await tx.notification.create({ data: { ...n, text: n.text.slice(0, 400), userId: n.userId ?? null } }); publish('notificacao', { companyId: n.companyId, id: r.id, area: n.area, userId: n.userId ?? null, text: r.text }); return r;
}
const passes = (c: any, p: any) => { if (!c?.campo) return true; if (p.valor == null) return false; const a = toCents(p.valor), b = toCents(c.valor); return c.op === '>' ? a > b : c.op === '<' ? a < b : a === b; };

/** Executa as automações de um evento. Idempotente: (automação, evento) só conclui uma vez; as ações são tudo ou nada. */
export async function runAutomations(db: PrismaClient, publish: Publish, eventId: string, attempt = 1) {
  const ev = await db.outboxEvent.findUnique({ where: { id: eventId } }); if (!ev) return;
  const p = ev.payload as any, trig = TRIGGERS[ev.type], errors: string[] = []; if (!trig) return;
  for (const a of await db.automation.findMany({ where: { companyId: ev.companyId, trigger: ev.type, active: true, createdAt: { lte: ev.createdAt } } })) {
    const where = { automationId_eventId: { automationId: a.id, eventId } }, prev = await db.automationRun.findUnique({ where }); if (prev && prev.status !== 'falhou') continue;
    const pend: Parameters<Publish>[] = [], base = { companyId: ev.companyId, automationId: a.id, eventId, attempts: attempt };
    try {
      await db.$transaction(async (tx) => {
        // reserva a execução antes das ações: dois processos ao mesmo tempo não duplicam
        const ok = passes(a.condition, p), done: string[] = []; await tx.automationRun.upsert({ where, create: { ...base, status: ok ? 'concluida' : 'ignorada' }, update: { status: ok ? 'concluida' : 'ignorada', attempts: attempt } }); if (!ok) return;
        for (const x of a.actions as any[]) {
          if (x.tipo === 'notificar') { await notify(tx, (...z) => pend.push(z), { companyId: ev.companyId, area: trig.area, type: ev.type, text: x.texto ? `${x.texto} (${p.nome})` : `${trig.name}: ${p.nome}` }); done.push('notificação'); }
          if (x.tipo === 'criar_tarefa') { await tx.task.create({ data: { companyId: ev.companyId, title: (x.texto ? `${x.texto}: ${p.nome}` : `${trig.name}: ${p.nome}`).slice(0, 200), department: trig.area, priority: 'alta', dueDate: day(addDays(today(), x.dias ?? 1)), origin: `automação: ${a.name}` } }); done.push('tarefa'); }
          if (x.tipo === 'preparar_lembrete' && p.tipo === 'receber') { await tx.task.create({ data: { companyId: ev.companyId, title: `Enviar lembrete de cobrança: ${p.nome}`.slice(0, 200), notes: `Texto sugerido:\nOlá! Passando para lembrar do pagamento de ${p.nome}, com vencimento em ${String(p.vence || '').split('-').reverse().join('/')}. Qualquer dúvida, estamos à disposição.\n\nO sistema não envia sozinho.`, department: 'dinheiro', priority: 'media', dueDate: day(today()), origin: `automação: ${a.name}` } }); done.push('lembrete'); }
        }
        await tx.automationRun.update({ where, data: { detail: `${p.nome} → ${done.join(', ') || 'nada a fazer'}`.slice(0, 400) } });
      });
      for (const z of pend) publish(...z); publish('dados', { companyId: ev.companyId });
    } catch (e: any) { const detail = String(e?.message || e).slice(0, 400); errors.push(detail); await db.automationRun.upsert({ where, create: { ...base, status: 'falhou', detail }, update: { status: 'falhou', detail, attempts: attempt } }).catch(() => undefined); }
  }
  if (errors.length) throw new Error(errors.join('; '));
}

/** Varredura de prazos: gera eventos com chave única, então rodar de novo não repete avisos. */
export async function scan(db: PrismaClient) {
  const t = today(), limit = day(addDays(t, 3)), now = day(t); let n = 0; const push = async (c: string, type: string, p: any, k: string) => { await emit(db, c, type, p, k); n++; };
  for (const e of await db.financialEntry.findMany({ where: { status: { in: ['pendente', 'agendada', 'enviada'] }, dueDate: { lte: limit } }, take: 5000 })) { const late = e.dueDate < now, vence = e.dueDate.toISOString().slice(0, 10); await push(e.companyId, late ? 'conta_atrasada' : 'conta_vencendo', { nome: `${e.description} (${e.type === 'receber' ? 'receber' : 'pagar'} R$ ${e.amount.toFixed(2).replace('.', ',')})`, valor: e.amount.toFixed(2), tipo: e.type, vence, entryId: e.id }, `${late ? 'atraso' : 'vence'}:${e.id}:${vence}`); }
  for (const x of await db.task.findMany({ where: { status: { not: 'feito' }, dueDate: { lt: now } }, take: 5000 })) await push(x.companyId, 'tarefa_atrasada', { nome: x.title, taskId: x.id }, `tarefa:${x.id}:${x.dueDate!.toISOString().slice(0, 10)}`);
  const d30 = new Date(Date.now() - 30 * 864e5); for (const c of await db.customer.findMany({ where: { createdAt: { lt: d30 }, messages: { none: { createdAt: { gte: d30 } } }, sales: { none: { createdAt: { gte: d30 } } } }, take: 5000, select: { id: true, companyId: true, name: true } })) await push(c.companyId, 'cliente_sem_contato', { nome: c.name, customerId: c.id }, `contato:${c.id}:${t.slice(0, 7)}`);
  for (const id of await waitingCustomers(db)) await push(id.companyId, 'cliente_aguardando', { nome: id.name, customerId: id.id }, `aguarda:${id.messageId}`);
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } }); return n;
}
/** Clientes cuja última mensagem (sem contar anotações) foi recebida e não respondida. */
export const waitingCustomers = (db: Tx, companyId?: string) => db.$queryRawUnsafe<{ id: string; name: string; companyId: string; messageId: string }[]>(
  `SELECT c.id, c.name, c."companyId", m.id AS "messageId" FROM "Customer" c JOIN LATERAL (SELECT id, direction FROM "Conversation" v WHERE v."customerId" = c.id AND v.direction <> 'nota' ORDER BY v."createdAt" DESC LIMIT 1) m ON true WHERE m.direction = 'recebida'${companyId ? ' AND c."companyId" = $1' : ''} LIMIT 1000`, ...(companyId ? [companyId] : []));
