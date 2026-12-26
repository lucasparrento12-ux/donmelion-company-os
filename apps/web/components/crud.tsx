'use client';
import { api } from '@/lib/api';
import { type Field, Form, useUi } from './ui';
/** Abre o formulário de um cadastro simples (criar, alterar e excluir) numa janela. */
export function useEdit(path: string, noun: string, fields: Field[] | (() => Field[]), o: { canDelete?: boolean; extra?: any; map?: (v: any) => any } = {}) {
  const ui = useUi(); return (row?: any, preset?: any) => { const f = typeof fields === 'function' ? fields() : fields; ui.open(row ? `Alterar ${noun}` : `Cadastrar ${noun}`, <Form fields={f} value={row ?? preset} submit={async (v) => { const b = o.map ? o.map(v) : v; await api(row ? `${path}/${row.id}` : path, row ? 'PATCH' : 'POST', { ...b, ...(row ? {} : o.extra) }); ui.close(); ui.toast(row ? 'Alteração salva.' : 'Cadastro salvo.'); }} danger={row && o.canDelete ? { label: 'Excluir', run: async () => { await api(`${path}/${row.id}`, 'DELETE'); ui.close(); ui.toast('Excluído.'); } } : undefined} />); };
}
export function Import({ kind }: { kind: 'products' | 'customers' }) {
  const ui = useUi(); return <Importer kind={kind} done={() => ui.close()} />;
}
import { useState } from 'react';
import { Kpis, useAct } from './ui';
function Importer({ kind, done }: { kind: string; done: () => void }) {
  const [csv, setCsv] = useState(''), [r, setR] = useState<any>(null), [busy, setBusy] = useState(false), act = useAct();
  const send = async (text: string, confirm: boolean) => { setBusy(true); await act(async () => { const x = await api(`/company/import/${kind}`, 'POST', { csv: text, confirm }); if (confirm) done(); else setR(x); }, confirm ? 'Planilha importada.' : undefined); setBusy(false); };
  return <div className="grid gap-4"><p>Use a planilha que o painel da loja exporta, ou outra em CSV com {kind === 'products' ? 'nome, preço, custo, estoque e categoria' : 'nome e contato'}. Nada é gravado antes de você conferir o relatório.</p><label className="grid gap-1 text-sm text-fraco">Arquivo CSV<input id="arquivo-csv" type="file" accept=".csv,text/csv" className="campo" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const b = await f.arrayBuffer(); let t = new TextDecoder('utf-8').decode(b); if (t.includes('\ufffd')) t = new TextDecoder('windows-1252').decode(b); setCsv(t); setR(null); send(t, false); }} /></label>
    {r && <><Kpis items={[['Linhas', r.lines], ['Novos', r.created], ['Atualizações', r.updated], r.costPending != null && ['Custo pendente', r.costPending, 'nunca vira zero', r.costPending ? 'alerta' : undefined], ['Avisos', r.warnings.length, undefined, r.warnings.length ? 'alerta' : undefined]]} /><p className="text-sm text-fraco">Colunas usadas: {Object.values(r.columns).join(', ')}.</p>{r.warnings.length > 0 && <ul className="max-h-40 overflow-auto text-sm">{r.warnings.map((w: string) => <li key={w}>{w}</li>)}</ul>}<button className="btn btn-f justify-self-end" disabled={busy || !r.valid} onClick={() => send(csv, true)}>Importar {r.valid} registros</button></>}</div>;
}
