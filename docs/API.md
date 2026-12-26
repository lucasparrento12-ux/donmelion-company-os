# DONMELION API

Base: `/api/v1`. Documentação interativa: `/api/docs` (JSON em `/api/docs-json`).

- **Entrar:** `POST /auth/login` devolve o cookie `dm_sessao` (HttpOnly). O mesmo código vale em `Authorization: Bearer`.
- **Escritas com cookie** exigem o cabeçalho `x-donmelion: 1`.
- **Listas:** `?q=`, `?page=`, `?take=` (até 500) e filtros do recurso. Resposta `{ items, total }`.
- **Vendas:** envie `idempotency-key` em `POST /sales/orders`; repetir o pedido devolve a mesma venda.
- **Dinheiro:** aceita `"1.234,56"` ou `"1234.56"`; responde como texto decimal.
- **Erros:** `{ "error": { "status", "message", "fields"?, "path" } }`.

Domínios: `auth`, `company`, `departments`, `sales`, `customers`, `marketing`, `finance`, `inventory`, `team`, `projects`, `tasks`, `courses`, `agents`, `ai`, `automations`, `notifications`, `reports`, `audit`.
