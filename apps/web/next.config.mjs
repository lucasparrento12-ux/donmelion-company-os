import { join } from 'node:path';
const api = process.env.API_INTERNAL_URL || 'http://localhost:4000';
// Em produção o Caddy separa /api do site; aqui o próprio Next repassa, para o cookie ser sempre da mesma origem.
export default {
  output: 'standalone', outputFileTracingRoot: join(import.meta.dirname, '../..'), poweredByHeader: false, skipTrailingSlashRedirect: true, eslint: { ignoreDuringBuilds: true },
  rewrites: async () => [{ source: '/api/:path*', destination: `${api}/api/:path*` }],
  headers: async () => [{ source: '/((?!api).*)', headers: [{ key: 'X-Frame-Options', value: 'DENY' }, { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'same-origin' }, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }] }],
};
