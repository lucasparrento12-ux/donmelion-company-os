import type { Field } from '@/components/ui';
export const PRI: [string, string][] = [['alta', 'Alta'], ['media', 'Média'], ['baixa', 'Baixa']];
export const DEP: [string, string][] = [['', 'Nenhum'], ['vendas', 'Vendas'], ['marketing', 'Marketing'], ['clientes', 'Clientes'], ['equipe', 'Equipe'], ['dinheiro', 'Dinheiro'], ['organizacao', 'Organização']];
export const TASK_ST: [string, string][] = [['afazer', 'A fazer'], ['fazendo', 'Fazendo'], ['revisao', 'Revisão'], ['feito', 'Feito']];
export const STAGES: [string, string][] = [['ideia', 'Ideia'], ['planejamento', 'Planejamento'], ['producao', 'Produção'], ['revisao', 'Revisão'], ['aprovacao', 'Aprovação'], ['publicacao', 'Publicação']];
export const opts = (l: any[] | undefined, none = 'Nenhum'): [string, string][] => [['', none], ...(l ?? []).map((x) => [x.id, x.name ?? x.title] as [string, string])];
export const nm = (l: [string, string][], k: string) => l.find((x) => x[0] === k)?.[1] ?? k;
export const customer: Field[] = [{ k: 'name', label: 'Nome', required: true }, { k: 'phone', label: 'Telefone ou WhatsApp' }, { k: 'email', label: 'E-mail', type: 'email' }, { k: 'city', label: 'Cidade' }, { k: 'segment', label: 'Segmento' }, { k: 'preferences', label: 'Preferências e observações', type: 'area' }];
