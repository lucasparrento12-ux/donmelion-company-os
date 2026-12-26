# Arquitetura

```
navegador ── Caddy (HTTPS) ─┬─ /api/*  → API (NestJS) ── PostgreSQL
                            └─ demais  → web (Next.js)      │  ▲
                                   API ⇄ Redis ⇄ worker ────┘──┘ → provedores de IA
```

| Pasta | Papel |
| --- | --- |
| `apps/api` | API REST `/api/v1`, Swagger em `/api/docs`, canal ao vivo em `/api/socket` |
| `apps/worker` | Automações, agentes e varredura de prazos (a cada 5 minutos) |
| `apps/web` | Interface |
| `packages/shared` | Permissões, validação de entrada, datas, dinheiro, CSV |
| `packages/db` | Esquema Prisma e migrações |
| `packages/core` | Indicadores, eventos, agentes, criptografia |
| `packages/ai-core` | Adaptadores de provedores de IA |

## Decisões

- **Sem `packages/ui` e `packages/config`.** Só há uma interface; os componentes ficam em `apps/web/components`.
- **Estoque, conta a receber e histórico fazem parte da venda**, na mesma transação, e não de uma automação. Uma automação pode ser pausada ou falhar; o estoque não pode ficar errado por isso.
- **Caixa de saída (`OutboxEvent`).** O evento é gravado junto com o fato. O worker publica na fila; se o Redis cair, nada se perde.
- **Automação idempotente.** Chave única (automação, evento), 4 tentativas, ações tudo-ou-nada. Automação nova não age sobre fatos anteriores a ela.
- **Agentes só leem.** O Cérebro Mestre pode propor um projeto; ele só é criado depois da aprovação de uma pessoa. Cada agente recebe a interseção das áreas dele com as permissões de quem perguntou.
- **Contas a receber, a pagar e despesas são uma tabela** (`FinancialEntry`, com tipo). Baixas ficam em `Payment` e são estornadas, nunca apagadas.
- **A loja continua sendo a fonte das vendas online.** Este sistema importa as planilhas dela; não altera nada lá.
- **Um servidor.** A API pode ter várias cópias (sessão no banco, limites e tempo real no Redis), mas o Compose sobe uma.
