# Banco de dados

Esquema: `packages/db/prisma/schema.prisma`. Migrações: `packages/db/prisma/migrations`.

- Dinheiro é `Decimal(14,2)`. Nunca ponto flutuante.
- Toda tabela de negócio tem `companyId`, usado em toda consulta.
- `Product.cost` nulo significa custo pendente. `SaleItem` guarda preço e custo do momento da venda.
- `Inventory.quantity` só muda por `move()` em `apps/api/src/commerce.ts`, que grava um `InventoryMovement` com o saldo.
- `FinancialEntry` guarda valor original, competência e vencimento. `Payment` guarda data, valor efetivo, desconto e taxa. "Atrasada" é calculada, não gravada.
- `AuditLog` guarda quem, o quê, antes e depois. Senhas e chaves nunca entram.
- `original` (produto e cliente) guarda a linha da planilha como veio.

| Nome no pedido | Tabela |
| --- | --- |
| Expenses, Receivables, Payables | `FinancialEntry` |
| SaleItems, Payments, Inventory | `SaleItem`, `Payment`, `Inventory` e `InventoryMovement` |
| Conversations | `Conversation` (uma linha por mensagem) |
| Roles, Permissions | `Role`, `Permission`, `RolePermission` |
