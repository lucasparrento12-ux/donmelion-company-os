import { type ArgumentsHost, CanActivate, Catch, createParamDecorator, ExceptionFilter, ExecutionContext, ForbiddenException, HttpException, Injectable, Logger, type OnModuleDestroy, PipeTransform, SetMetadata, UnauthorizedException, UnprocessableEntityException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { loadActor, sha, type Publish } from '@donmelion/core';
import { Prisma, PrismaClient, type Tx } from '@donmelion/db';
import { type Action, type Actor, can } from '@donmelion/shared';
import { Queue } from 'bullmq';
import type { Request, Response } from 'express';
import Redis from 'ioredis';
import { z } from 'zod';

@Injectable() export class Db extends PrismaClient implements OnModuleDestroy { async onModuleDestroy() { await this.$disconnect(); } }
@Injectable() export class Bus implements OnModuleDestroy {
  redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', { maxRetriesPerRequest: null }); agents = new Queue('agentes', { connection: this.redis });
  publish: Publish = (channel, data) => { this.redis.publish('donmelion', JSON.stringify({ channel, data })).catch(() => undefined); };
  /** Janela fixa por chave, no Redis: vale para todas as instâncias da API. */
  async limit(key: string, max: number, seconds: number) { const k = `lim:${key}`, n = await this.redis.incr(k); if (n === 1) await this.redis.expire(k, seconds); if (n > max) throw new HttpException('Muitas tentativas. Aguarde um pouco e tente de novo.', 429); }
  async onModuleDestroy() { await this.agents.close(); this.redis.disconnect(); }
}

export type Req = Request & { actor: Actor; sessionId: string };
export const PUBLIC = 'public', NEED = 'need';
export const Public = () => SetMetadata(PUBLIC, true);
/** Permissão exigida pela rota. Rota sem @Need e sem @Public é negada. "sessao" = basta estar logado. */
export const Need = (area: string, action: Action | 'gerir' = 'ler') => SetMetadata(NEED, [area, action]);
export const Me = createParamDecorator((_: unknown, c: ExecutionContext) => c.switchToHttp().getRequest<Req>().actor);
export const COOKIE = 'dm_sessao';
export const readToken = (r: { headers: Record<string, any>; cookies?: Record<string, string> }) => { const b = r.headers.authorization; return b?.startsWith('Bearer ') ? b.slice(7) : r.cookies?.[COOKIE]; };
export async function resolveSession(db: Tx, token?: string) { if (!token) return null; const s = await db.session.findUnique({ where: { tokenHash: sha(token) } }); if (!s || s.expiresAt < new Date()) return null; const actor = await loadActor(db, s.userId); return actor && { actor, sessionId: s.id }; }

@Injectable() export class Guard implements CanActivate {
  constructor(private ref: Reflector, private db: Db, private bus: Bus) {}
  async canActivate(c: ExecutionContext) {
    if (c.getType() !== 'http') return true; const r = c.switchToHttp().getRequest<Req>(), get = <T>(k: string) => this.ref.getAllAndOverride<T>(k, [c.getHandler(), c.getClass()]);
    // CSRF: com cookie, toda escrita precisa vir da própria origem e trazer o cabeçalho que um formulário de outro site não consegue enviar.
    if (!['GET', 'HEAD'].includes(r.method) && !r.headers.authorization) { const o = r.headers.origin; if (r.headers['x-donmelion'] !== '1' || (o && o !== new URL(process.env.APP_URL || 'http://localhost:3000').origin)) throw new ForbiddenException('Origem não permitida.'); }
    if (get<boolean>(PUBLIC)) return true; const s = await resolveSession(this.db, readToken(r)); if (!s) throw new UnauthorizedException('Entre para continuar.'); r.actor = s.actor; r.sessionId = s.sessionId; await this.bus.limit(`u:${s.actor.id}`, 600, 60);
    const need = get<[string, Action]>(NEED); if (!need) throw new ForbiddenException('Rota sem permissão definida.'); if (need[0] !== 'sessao' && !can(s.actor, need[0], need[1])) throw new ForbiddenException('Seu nível de acesso não permite isso.'); return true;
  }
}
export class Zod<T extends z.ZodType> implements PipeTransform { constructor(private s: T) {} transform(v: unknown): z.output<T> { const r = this.s.safeParse(v ?? {}); if (r.success) return r.data; throw new UnprocessableEntityException({ message: 'Confira os campos.', fields: Object.fromEntries(r.error.issues.map((i) => [i.path.join('.') || 'corpo', i.message])) }); } }
/** Esquema zod no formato do Swagger. */
export const body = (s: z.ZodType) => ({ schema: z.toJSONSchema(s, { io: 'input', unrepresentable: 'any', target: 'openapi-3.0' }) as any });

@Catch() export class Errors implements ExceptionFilter {
  private log = new Logger('Erro');
  catch(e: any, h: ArgumentsHost) {
    const res = h.switchToHttp().getResponse<Response>(), req = h.switchToHttp().getRequest<Req>(); let status = 500, message = 'Algo falhou no servidor. Tente de novo.', fields: unknown;
    if (e instanceof HttpException) { status = e.getStatus(); const b: any = e.getResponse(); message = typeof b === 'string' ? b : Array.isArray(b.message) ? b.message.join('; ') : b.message; fields = b.fields; if (status === 404 && /^Cannot /.test(message)) message = 'Endereço não encontrado.'; }
    else if (e instanceof Prisma.PrismaClientKnownRequestError) { if (e.code === 'P2002') { status = 409; message = 'Já existe um registro com esses dados.'; } else if (e.code === 'P2003') { status = 409; message = 'Este registro está ligado a outros e não pode ser excluído.'; } else if (e.code === 'P2025') { status = 404; message = 'Registro não encontrado.'; } else if (e.code === 'P2034') { status = 409; message = 'Outra pessoa alterou isso ao mesmo tempo. Tente de novo.'; } }
    else if (e?.type === 'entity.too.large') { status = 413; message = 'Arquivo grande demais.'; } else if (e?.type === 'entity.parse.failed') { status = 400; message = 'JSON inválido.'; }
    if (status >= 500) this.log.error(`${req.method} ${req.path}: ${e?.stack || e}`); if (!res.headersSent) res.status(status).json({ error: { status, message, ...(fields ? { fields } : {}), path: req.path } });
  }
}
const HIDE = new Set(['passwordHash', 'encryptedKey', 'tokenHash', 'original']);
export const clean = (o: any) => (o == null ? undefined : JSON.parse(JSON.stringify(o, (k, v) => (HIDE.has(k) ? undefined : v))));
export const audit = (tx: Tx, u: Actor, action: string, entity: string, entityId?: string | null, before?: unknown, after?: unknown) => tx.auditLog.create({ data: { companyId: u.companyId, userId: u.id, actor: u.name, action, entity, entityId, before: clean(before), after: clean(after) } });
