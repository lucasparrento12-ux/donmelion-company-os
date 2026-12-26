// Worker: publica a caixa de saída (outbox) na fila, executa automações, agentes e a varredura de prazos.
import { checkKey, executeRun, type Publish, runAutomations, scan } from '@donmelion/core';
import { PrismaClient } from '@donmelion/db';
import { Queue, UnrecoverableError, Worker } from 'bullmq';
import Redis from 'ioredis';
checkKey();
const db = new PrismaClient(), url = process.env.REDIS_URL || 'redis://localhost:6379', connection = new Redis(url, { maxRetriesPerRequest: null }), pub = new Redis(url);
const log = (m: string, x: object = {}) => console.log(JSON.stringify({ t: new Date().toISOString(), svc: 'worker', m, ...x }));
const publish: Publish = (channel, data) => { pub.publish('donmelion', JSON.stringify({ channel, data })).catch(() => undefined); };
const events = new Queue('eventos', { connection }), cron = new Queue('rotinas', { connection });
let busy = false, stop = false;
// Quem marca como publicado é só quem conseguiu pôr na fila; jobId = id do evento evita duplicar.
async function relay() { if (busy || stop) return; busy = true; try { const l = await db.outboxEvent.findMany({ where: { publishedAt: null }, orderBy: { createdAt: 'asc' }, take: 200 }); if (l.length) { await events.addBulk(l.map((e) => ({ name: e.type, data: { id: e.id }, opts: { jobId: e.id, attempts: 4, backoff: { type: 'exponential', delay: 2000 }, removeOnComplete: 1000, removeOnFail: 5000 } }))); await db.outboxEvent.updateMany({ where: { id: { in: l.map((e) => e.id) } }, data: { publishedAt: new Date() } }); } } catch (e: any) { log('falha ao publicar eventos', { erro: e.message }); } finally { busy = false; } }
const workers = [
  new Worker('eventos', async (j) => { await runAutomations(db, publish, j.data.id, j.attemptsMade + 1); }, { connection, concurrency: 5 }),
  new Worker('agentes', async (j) => { try { await executeRun(db, publish, j.data.runId); } catch (e: any) { throw new UnrecoverableError(e.message); } }, { connection, concurrency: 3, lockDuration: 600_000 }),
  new Worker('rotinas', async () => { log('varredura', { eventos: await scan(db) }); }, { connection }),
];
for (const w of workers) w.on('failed', (j, e) => log('tarefa falhou', { fila: w.name, id: j?.id, tentativa: j?.attemptsMade, erro: e.message }));
async function main() {
  // execuções interrompidas por uma queda não ficam presas em "executando"
  await db.agentRun.updateMany({ where: { status: 'executando', createdAt: { lt: new Date(Date.now() - 30 * 60e3) } }, data: { status: 'falhou', error: 'Interrompida por reinício do sistema.', finishedAt: new Date() } });
  await cron.upsertJobScheduler('prazos', { every: 5 * 60e3 }, { name: 'prazos', opts: { removeOnComplete: 20, removeOnFail: 50 } }); const t = setInterval(relay, 1000); log('worker no ar');
  const end = async () => { stop = true; clearInterval(t); await Promise.all(workers.map((w) => w.close())); await db.$disconnect(); process.exit(0); }; process.on('SIGTERM', end); process.on('SIGINT', end);
}
main().catch((e) => { log('worker não iniciou', { erro: e.message }); process.exit(1); });
