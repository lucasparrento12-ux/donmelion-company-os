import { z } from 'zod';

// ---------- Áreas e permissões ----------
export const DEPARTMENTS = [['vendas', 'Vendas'], ['marketing', 'Marketing'], ['clientes', 'Clientes'], ['equipe', 'Equipe'], ['dinheiro', 'Dinheiro'], ['organizacao', 'Organização']] as const;
export const AREAS = ['vendas', 'marketing', 'clientes', 'equipe', 'dinheiro', 'organizacao', 'treinamentos', 'automacoes', 'ia', 'config', 'auditoria', 'relatorios'] as const;
export type Area = (typeof AREAS)[number];
export type Action = 'ler' | 'escrever' | 'excluir';
export const ACTIONS: Action[] = ['ler', 'escrever', 'excluir'];

export const PERMISSIONS: Record<string, string> = Object.fromEntries([
  ...AREAS.flatMap((a) => ACTIONS.map((x) => [`${a}:${x}`, `${{ ler: 'Ver', escrever: 'Criar e alterar', excluir: 'Excluir' }[x]} em ${a}`])),
  ...ACTIONS.map((x) => [`depto:${x}`, `${{ ler: 'Ver', escrever: 'Criar e alterar', excluir: 'Excluir' }[x]} no próprio departamento`]),
  ['tarefas:proprias', 'Ver e atualizar as próprias tarefas e cursos'],
  ['acessos:gerir', 'Convidar pessoas, mudar nível de acesso e desativar'],
]);

const all = (areas: readonly string[], acts: Action[] = ACTIONS) => areas.flatMap((a) => acts.map((x) => `${a}:${x}`));
const BUSINESS = ['vendas', 'marketing', 'clientes', 'equipe', 'dinheiro', 'organizacao', 'treinamentos', 'relatorios'];
export const ROLES: { key: string; name: string; permissions: string[] }[] = [
  { key: 'administrador', name: 'Administrador', permissions: Object.keys(PERMISSIONS) },
  { key: 'gestor', name: 'Gestor', permissions: [...all(BUSINESS), ...all(['automacoes'], ['ler', 'escrever']), 'ia:ler', 'ia:escrever', 'auditoria:ler', 'tarefas:proprias'] },
  // Coordenador e colaborador nunca veem Dinheiro, a não ser que o departamento deles seja esse.
  { key: 'coordenador', name: 'Coordenador', permissions: [...all(['vendas', 'marketing', 'clientes', 'equipe', 'organizacao', 'treinamentos'], ['ler']), ...all(['depto']), 'organizacao:escrever', 'ia:ler', 'ia:escrever', 'tarefas:proprias'] },
  { key: 'colaborador', name: 'Colaborador', permissions: ['depto:ler', 'depto:escrever', 'tarefas:proprias'] },
  { key: 'visualizador', name: 'Visualizador', permissions: all(['vendas', 'marketing', 'clientes', 'organizacao'], ['ler']) },
];
export interface Actor { id: string; companyId: string; name: string; role: string; department: string | null; employeeId: string | null; permissions: string[] }
export const can = (u: Pick<Actor, 'permissions' | 'department'>, area: string, action: Action | 'gerir' = 'ler') =>
  u.permissions.includes(`${area}:${action}`) || (!!u.department && u.department === area && u.permissions.includes(`depto:${action}`));

// ---------- Datas (fuso da empresa) e dinheiro ----------
export const TZ = 'America/Sao_Paulo';
export const today = (at = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(at);
export const day = (s: string) => new Date(`${s}T00:00:00Z`);
export const addDays = (s: string, n: number) => { const d = day(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const addMonths = (s: string, n: number) => { const d = day(s), dom = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); d.setUTCDate(Math.min(dom, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.toISOString().slice(0, 10); };
/** Texto digitado ("1.234,56", "R$ 19,9", "1234.56") para "1234.56"; nulo se não for um valor. */
export function parseMoney(v: unknown): string | null {
  const t = String(v ?? '').trim().replace(/R\$|\s/g, ''); if (!t) return null;
  const br = t.match(/^(-?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/), en = br ? null : t.match(/^(-?)(\d+)\.(\d{1,2})$/), m = br || en; if (!m) return null;
  return `${m[1]}${m[2].replace(/\./g, '')}.${(m[3] || '0').padEnd(2, '0')}`;
}
export const toCents = (v: string | number | { toString(): string }) => { const [i, f = ''] = v.toString().replace('-', '').split('.'); return (v.toString().startsWith('-') ? -1 : 1) * (Number(i) * 100 + Number(f.padEnd(2, '0').slice(0, 2))); };
export const fromCents = (c: number) => `${c < 0 ? '-' : ''}${Math.floor(Math.abs(c) / 100)}.${String(Math.abs(c) % 100).padStart(2, '0')}`;
export const splitCents = (total: number, n: number) => Array.from({ length: n }, (_, i) => Math.floor(total / n) + (i < total % n ? 1 : 0));
export const brl = (v: string | number | { toString(): string } | null | undefined) => { if (v == null) return 'não informado'; const c = toCents(v); return `${c < 0 ? '-' : ''}R$ ${Math.floor(Math.abs(c) / 100).toLocaleString('pt-BR')},${String(Math.abs(c) % 100).padStart(2, '0')}`; };

// ---------- Esquemas de entrada ----------
const txt = (n = 300) => z.string().trim().max(n);
const opt = (n = 300) => txt(n).transform((s) => s || null).nullable().optional();
const id = z.string().min(1).max(40), idOpt = z.string().max(40).transform((s) => s || null).nullable().optional();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use AAAA-MM-DD').refine((s) => !isNaN(+day(s)) && day(s).toISOString().startsWith(s), 'Data inexistente');
const dateOpt = z.union([z.literal(''), date]).transform((s) => s || null).nullable().optional();
const money = z.union([z.string(), z.number()]).transform((v, c) => { const m = parseMoney(typeof v === 'number' ? v.toFixed(2) : v); if (m == null || m.startsWith('-') || m.length > 13) { c.addIssue({ code: 'custom', message: 'Valor inválido. Use 1.234,56' }); return z.NEVER; } return m; });
const moneyOpt = z.union([z.literal('').transform(() => null), z.null(), money]).optional();
const PRI = z.enum(['alta', 'media', 'baixa']);
const link = z.union([z.literal(''), z.url({ protocol: /^https$/, error: 'Use um endereço https://' })]).transform((s) => s || null).nullable().optional();
export const password = z.string().min(10, 'A senha precisa de ao menos 10 caracteres').max(200);

export const schemas = {
  customer: z.object({ name: txt(160).min(1), phone: opt(40), email: opt(160), city: opt(120), segment: opt(80), preferences: opt(1000) }),
  conversation: z.object({ customerId: id, direction: z.enum(['recebida', 'enviada', 'nota']), channel: z.enum(['whatsapp', 'instagram', 'telefone', 'email', 'loja']), body: txt(4000).min(1) }),
  complaint: z.object({ customerId: id, employeeId: idOpt, description: txt(2000).min(1), priority: PRI.default('media'), status: z.enum(['aberta', 'andamento', 'resolvida']).default('aberta'), dueDate: dateOpt, answer: opt(2000) }),
  review: z.object({ customerId: id, score: z.coerce.number().int().min(1).max(5), comment: opt(1000) }),
  product: z.object({ name: txt(200).min(1), sku: opt(60), category: opt(80), price: money, cost: moneyOpt, active: z.boolean().optional(), minimum: z.coerce.number().int().min(0).max(1e6).optional() }),
  movement: z.object({ productId: id, kind: z.enum(['entrada', 'saida', 'contagem']), quantity: z.coerce.number().int().min(0).max(1e6), note: opt(200) }),
  opportunity: z.object({ title: txt(200).min(1), customerId: idOpt, employeeId: idOpt, stageId: idOpt, value: moneyOpt, notes: opt(2000), lost: z.boolean().optional() }),
  stage: z.object({ name: txt(60).min(1), position: z.coerce.number().int().min(0).max(50), won: z.boolean().optional() }),
  sale: z.object({ customerId: idOpt, employeeId: idOpt, opportunityId: idOpt, items: z.array(z.object({ productId: id, quantity: z.coerce.number().int().min(1).max(10000) })).min(1).max(100), discount: moneyOpt, dueDate: date.optional(), paid: z.boolean().optional(), allowNegativeStock: z.boolean().optional() }),
  entry: z.object({ type: z.enum(['receber', 'pagar']), description: txt(200).min(1), category: opt(80), amount: money, competenceDate: date, dueDate: date, status: z.enum(['pendente', 'agendada', 'enviada', 'cancelada']).default('pendente'), customerId: idOpt }),
  payment: z.object({ paidAt: date, amount: money, discount: moneyOpt, fee: moneyOpt, method: opt(40) }),
  campaign: z.object({ name: txt(160).min(1), objective: opt(1000), strategy: opt(6000), channel: opt(160), startDate: dateOpt, endDate: dateOpt, budget: moneyOpt, goal: opt(300), result: opt(2000), status: z.enum(['planejada', 'ativa', 'encerrada']).default('planejada') }),
  content: z.object({ title: txt(200).min(1), campaignId: idOpt, format: z.enum(['post', 'carrossel', 'reels', 'story', 'anuncio', 'email', 'outro']).default('post'), stage: z.enum(['ideia', 'planejamento', 'producao', 'revisao', 'aprovacao', 'publicacao']).default('ideia'), plannedFor: dateOpt, body: opt(8000), link }),
  employee: z.object({ name: txt(160).min(1), position: opt(100), departmentId: idOpt, email: opt(160), phone: opt(40), responsibilities: opt(2000), goal: opt(300), active: z.boolean().optional() }),
  project: z.object({ name: txt(160).min(1), objective: opt(2000), process: opt(4000), startDate: dateOpt, endDate: dateOpt, status: z.enum(['andamento', 'pausado', 'concluido']).default('andamento') }),
  task: z.object({ title: txt(200).min(1), projectId: idOpt, parentId: idOpt, employeeId: idOpt, department: opt(20), notes: opt(4000), checklist: z.array(z.object({ texto: txt(200).min(1), feito: z.boolean() })).max(50).optional(), priority: PRI.default('media'), status: z.enum(['afazer', 'fazendo', 'revisao', 'feito']).default('afazer'), startDate: dateOpt, dueDate: dateOpt }),
  course: z.object({ title: txt(160).min(1), category: opt(80), description: opt(2000) }),
  lesson: z.object({ courseId: id, title: txt(200).min(1), url: link, position: z.coerce.number().int().min(0).max(500).optional() }),
  enrollment: z.object({ courseId: id, employeeId: id, dueDate: dateOpt, grade: z.union([z.literal('').transform(() => null), z.null(), z.coerce.number().min(0).max(10)]).optional() }),
  automation: z.object({ name: txt(120).min(1), trigger: z.string().refine((t) => t in TRIGGERS, 'Gatilho desconhecido'), condition: z.object({ campo: z.literal('valor'), op: z.enum(['>', '<', '=']), valor: money }).nullable().optional(), actions: z.array(z.object({ tipo: z.enum(['notificar', 'criar_tarefa', 'preparar_lembrete']), texto: opt(200), dias: z.coerce.number().int().min(0).max(60).optional() })).min(1).max(5), active: z.boolean().optional() }),
  provider: z.object({ kind: z.enum(['anthropic', 'openai', 'gemini', 'deepseek', 'ollama', 'compativel']), name: txt(60).min(1), baseUrl: z.union([z.literal(''), z.url()]).transform((s) => s || null).nullable().optional(), apiKey: txt(400).optional(), active: z.boolean().optional(), priority: z.coerce.number().int().min(1).max(999).optional(), monthlyLimit: moneyOpt }),
  aiModel: z.object({ active: z.boolean().optional(), inputPrice: z.coerce.number().min(0).max(9999).nullable().optional(), outputPrice: z.coerce.number().min(0).max(9999).nullable().optional() }),
  agent: z.object({ instructions: txt(4000).min(1).optional(), memory: opt(4000), modelId: idOpt, active: z.boolean().optional() }),
};
export type SchemaName = keyof typeof schemas;

// ---------- Automações ----------
export const TRIGGERS: Record<string, { name: string; area: Area }> = {
  venda_concluida: { name: 'Venda concluída', area: 'vendas' }, venda_cancelada: { name: 'Venda cancelada', area: 'vendas' }, conta_vencendo: { name: 'Conta vencendo em até 3 dias', area: 'dinheiro' }, conta_atrasada: { name: 'Conta atrasada', area: 'dinheiro' },
  estoque_baixo: { name: 'Estoque no mínimo', area: 'vendas' }, tarefa_atrasada: { name: 'Tarefa atrasada', area: 'organizacao' }, reclamacao_aberta: { name: 'Reclamação aberta', area: 'clientes' }, cliente_sem_contato: { name: 'Cliente sem contato há 30 dias', area: 'clientes' }, cliente_aguardando: { name: 'Cliente aguardando resposta', area: 'clientes' },
};
export const DEFAULT_AUTOMATIONS = Object.keys(TRIGGERS).filter((t) => t !== 'cliente_sem_contato').map((t) => ({ name: `Avisar: ${TRIGGERS[t].name.toLowerCase()}`, trigger: t, actions: t === 'conta_vencendo' ? [{ tipo: 'notificar' }, { tipo: 'preparar_lembrete' }] : [{ tipo: 'notificar' }] }));
export const DEFAULT_STAGES = ['Novo contato', 'Primeiro atendimento', 'Interessado', 'Negociação', 'Próximo da compra', 'Venda concluída', 'Pós-venda'].map((name, i) => ({ name, position: i, won: i >= 5 }));

// ---------- CSV ----------
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\ufeff/, ''), first = text.split('\n')[0], sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ','; const out: string[][] = []; let row: string[] = [], c = '', q = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i]; if (q) { if (ch === '"' && text[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"' && !c) q = true; else if (ch === sep) { row.push(c); c = ''; } else if (ch === '\n') { row.push(c.replace(/\r$/, '')); c = ''; if (row.some((x) => x.trim())) out.push(row); row = []; } else c += ch; }
  row.push(c); if (row.some((x) => x.trim())) out.push(row); return out;
}
export const toCsv = (rows: unknown[][]) => '\ufeff' + rows.map((r) => r.map((v) => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+([.,]\d+)?$/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; }).join(';')).join('\r\n');
