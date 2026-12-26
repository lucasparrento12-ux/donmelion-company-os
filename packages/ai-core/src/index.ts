// Camada independente de provedores. Cada adaptador só traduz pedido e resposta; escolha, limite e registro ficam em @donmelion/core.
export interface ChatInput { model: string; system: string; prompt: string; maxTokens?: number; signal?: AbortSignal }
export interface ChatOutput { text: string; inputTokens: number; outputTokens: number }
export interface ProviderConfig { kind: string; baseUrl?: string | null; apiKey?: string | null }
export interface Adapter { chat(c: ProviderConfig, i: ChatInput): Promise<ChatOutput>; models(c: ProviderConfig, signal?: AbortSignal): Promise<string[]> }
export class AIError extends Error { constructor(public code: 'chave' | 'limite' | 'saldo' | 'modelo' | 'fora' | 'tempo' | 'pedido' | 'vazio', message: string) { super(message); } }

async function call(url: string, init: RequestInit): Promise<any> {
  let r: Response; try { r = await fetch(url, { ...init, redirect: 'error' }); } catch (e: any) { throw new AIError(e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'tempo' : 'fora', e?.name === 'TimeoutError' ? 'O provedor demorou demais.' : 'Não foi possível conectar ao provedor.'); }
  const raw = await r.text(); let j: any = null; try { j = JSON.parse(raw); } catch { /* resposta sem JSON */ }
  if (r.ok) { if (!j) throw new AIError('fora', 'Resposta inesperada do provedor.'); return j; }
  const m = String(j?.error?.message || j?.error || `Erro ${r.status}`).slice(0, 240);
  throw new AIError(r.status === 401 || r.status === 403 ? 'chave' : r.status === 402 || /insufficient|credit|billing|quota/i.test(m) ? 'saldo' : r.status === 429 ? 'limite' : r.status === 404 ? 'modelo' : r.status >= 500 ? 'fora' : 'pedido', m);
}
const base = (c: ProviderConfig, d: string) => (c.baseUrl || d).replace(/\/+$/, '');
const need = (text: string | undefined, i: number, o: number): ChatOutput => { if (!text?.trim()) throw new AIError('vazio', 'O modelo não devolveu texto.'); return { text: text.replace(/<think>[\s\S]*?<\/think>/g, '').trim(), inputTokens: i || 0, outputTokens: o || 0 }; };
const json = { 'content-type': 'application/json' };

const anthropic: Adapter = {
  async chat(c, i) { const j = await call(`${base(c, 'https://api.anthropic.com')}/v1/messages`, { method: 'POST', signal: i.signal, headers: { ...json, 'x-api-key': c.apiKey || '', 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model: i.model, max_tokens: i.maxTokens ?? 4000, system: i.system, messages: [{ role: 'user', content: i.prompt }] }) }); return need((j.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n'), j.usage?.input_tokens, j.usage?.output_tokens); },
  async models(c, signal) { const j = await call(`${base(c, 'https://api.anthropic.com')}/v1/models?limit=100`, { signal, headers: { 'x-api-key': c.apiKey || '', 'anthropic-version': '2023-06-01' } }); return j.data.map((m: any) => m.id); },
};
const openaiLike = (d: string): Adapter => ({
  async chat(c, i) { const j = await call(`${base(c, d)}/chat/completions`, { method: 'POST', signal: i.signal, headers: { ...json, ...(c.apiKey ? { authorization: `Bearer ${c.apiKey}` } : {}) }, body: JSON.stringify({ model: i.model, messages: [{ role: 'system', content: i.system }, { role: 'user', content: i.prompt }] }) }); return need(j.choices?.[0]?.message?.content, j.usage?.prompt_tokens, j.usage?.completion_tokens); },
  async models(c, signal) { const j = await call(`${base(c, d)}/models`, { signal, headers: c.apiKey ? { authorization: `Bearer ${c.apiKey}` } : {} }); return j.data.map((m: any) => m.id); },
});
const gemini: Adapter = {
  async chat(c, i) { const j = await call(`${base(c, 'https://generativelanguage.googleapis.com')}/v1beta/models/${encodeURIComponent(i.model)}:generateContent`, { method: 'POST', signal: i.signal, headers: { ...json, 'x-goog-api-key': c.apiKey || '' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: i.system }] }, contents: [{ role: 'user', parts: [{ text: i.prompt }] }] }) }); return need(j.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join(''), j.usageMetadata?.promptTokenCount, j.usageMetadata?.candidatesTokenCount); },
  async models(c, signal) { const j = await call(`${base(c, 'https://generativelanguage.googleapis.com')}/v1beta/models?pageSize=200`, { signal, headers: { 'x-goog-api-key': c.apiKey || '' } }); return j.models.filter((m: any) => m.supportedGenerationMethods?.includes('generateContent')).map((m: any) => m.name.replace('models/', '')); },
};
const ollama: Adapter = {
  async chat(c, i) { const j = await call(`${base(c, 'http://localhost:11434')}/api/chat`, { method: 'POST', signal: i.signal, headers: json, body: JSON.stringify({ model: i.model, stream: false, options: { num_ctx: 8192 }, messages: [{ role: 'system', content: i.system }, { role: 'user', content: i.prompt }] }) }); return need(j.message?.content, j.prompt_eval_count, j.eval_count); },
  async models(c, signal) { const j = await call(`${base(c, 'http://localhost:11434')}/api/tags`, { signal }); return j.models.map((m: any) => m.name); },
};
export const adapters: Record<string, Adapter> = { anthropic, openai: openaiLike('https://api.openai.com/v1'), deepseek: openaiLike('https://api.deepseek.com'), compativel: openaiLike(''), gemini, ollama };
