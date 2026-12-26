# DONMELION COMPANY OS

Sistema de gestão da empresa: seis departamentos, mapa ao vivo, automações, doze agentes de IA e Cérebro Mestre. Next.js, NestJS, PostgreSQL, Redis.

## Instalar num servidor (Docker)

Precisa de um servidor Linux com Docker, 2 GB de memória livres e um domínio apontado para ele.

1. `cp .env.example .env` e preencha: `POSTGRES_PASSWORD`, `APP_ENCRYPTION_KEY` e `SETUP_TOKEN` (cada um com `openssl rand -hex 32`) e `DOMAIN`.
2. `docker compose up -d --build`
3. Abra `https://SEU-DOMINIO`, informe o `SETUP_TOKEN` e crie o administrador. Essa tela só funciona uma vez.

**Guarde uma cópia do `.env` fora do servidor.** Sem a `APP_ENCRYPTION_KEY`, as chaves de IA salvas não podem ser lidas.

## Primeiros passos

1. **Equipe → Convidar para o sistema**: gera um link para cada pessoa criar a senha.
2. **Vendas → Importar planilha**: use o CSV de produtos exportado no painel da loja. Custo zerado vira "custo pendente".
3. **Clientes → Importar planilha**: idem, com o CSV de clientes.
4. **Configurações → Inteligência**: conecte um provedor, toque em "Testar conexão" e ative ao menos um modelo.

## Desenvolver

Node 22, pnpm 10, PostgreSQL 16 e Redis 7.

```bash
pnpm install && cp .env.example .env
```

Preencha o `.env` (com `DATABASE_URL`), carregue-o no terminal (`set -a; . ./.env; set +a`) e rode:

```bash
pnpm run build && pnpm run db:migrate
```

Depois, um terminal para cada: `pnpm dev:api`, `pnpm dev:worker`, `pnpm dev:web`.

Testes: `pnpm --filter @donmelion/api test` (API e worker) e `tests/e2e/rodar.sh` (navegador). Os dois criam um banco novo a cada execução, com nome `dm_test_*` ou `dm_e2e_*`, e não o apagam; remova quando quiser.

## Backup

O serviço `backup` grava um arquivo por dia em `./backups` e guarda os últimos 14. **Copie essa pasta para fora do servidor.** Para restaurar em um banco vazio: `pg_restore -d "$DATABASE_URL" arquivo.dump`.

Mais: [arquitetura](docs/ARCHITECTURE.md), [banco](docs/DATABASE.md), [API](docs/API.md), [segurança](docs/SECURITY.md), [próximos passos](docs/ROADMAP.md), [estado do projeto](PROJECT_STATUS.md).
