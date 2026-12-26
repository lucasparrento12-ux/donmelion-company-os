# Estado do projeto — 26/12/2026

## Pronto e testado

API e worker (17 testes contra PostgreSQL e Redis reais): instalação, entrada, limites de tentativa, cinco níveis de acesso, convites, venda com estoque e conta a receber, vendas simultâneas, pedido repetido, cancelamento, baixa e estorno, parcelas, caixa e competência, importação da planilha da loja, auditoria, exportação, automações com condição, agentes, troca de modelo, proposta com aprovação, Swagger.

Navegador (13 verificações): instalação, cadastro, importação, arrastar no funil, venda, aviso ao vivo, baixa, gráfico, kanban, convite, visão do colaborador, todas as telas e busca.

Docker Compose: as imagens constroem do zero, os serviços sobem, HTTPS local com cookie seguro, dados mantidos depois de reiniciar e backup restaurado em outro banco. A imagem do servidor é grande (2,9 GB).

## Construído e não testado

- Respostas de provedores reais de IA (os testes usam um servidor que imita o Ollama). Os adaptadores de Anthropic, OpenAI, Gemini e DeepSeek nunca foram chamados.
- Certificado HTTPS de um domínio público (testado só com o certificado local do Caddy).
- Uso com muitos dados ou muitas pessoas ao mesmo tempo.

## Aguardando credenciais ou decisão

Provedor de IA, servidor e domínio, SMTP, WhatsApp Business, APIs da Meta.

## Não construído

Sincronização automática com a loja, envio de e-mail, publicação em redes, pagamentos, segundo fator, vídeo hospedado, provas dentro dos cursos (há nota lançada à mão), metas por pessoa com cálculo automático (é um texto), construtor de automações em desenho livre (é um formulário com a sequência visual).

## Para continuar

Leia `docs/ARCHITECTURE.md`, rode os testes (ver README) e siga `docs/ROADMAP.md`.
