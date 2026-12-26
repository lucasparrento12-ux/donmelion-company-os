import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
const key = () => { const k = process.env.APP_ENCRYPTION_KEY || ''; if (!/^[0-9a-f]{64}$/i.test(k)) throw new Error('APP_ENCRYPTION_KEY ausente ou inválida. Gere com: openssl rand -hex 32'); return Buffer.from(k, 'hex'); };
export const checkKey = () => { key(); };
export function encrypt(text: string) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv), d = Buffer.concat([c.update(text, 'utf8'), c.final()]); return [iv, c.getAuthTag(), d].map((b) => b.toString('base64')).join('.'); }
export function decrypt(blob: string) { const [iv, tag, d] = blob.split('.').map((x) => Buffer.from(x, 'base64')), c = createDecipheriv('aes-256-gcm', key(), iv); c.setAuthTag(tag); return Buffer.concat([c.update(d), c.final()]).toString('utf8'); }
export const sha = (t: string) => createHash('sha256').update(t).digest('hex');
export const token = () => randomBytes(32).toString('base64url');
