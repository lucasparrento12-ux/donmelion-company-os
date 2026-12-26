# Segurança

- **Senhas:** scrypt com sal, mínimo de 10 caracteres. **Sessões:** código aleatório, guardado só como hash; cookie HttpOnly, SameSite=Lax e Secure; 14 dias; podem ser encerradas uma a uma.
- **Convite e nova senha:** link de uso único (7 dias e 1 hora). O código fica depois do `#`, fora dos registros do servidor.
- **Permissões:** conferidas na API em toda rota; rota sem permissão declarada é negada. Mudança de nível ou de departamento vale na requisição seguinte. Sempre resta um administrador ativo.
- **CSRF:** cabeçalho próprio e conferência de origem. **SQL:** consultas parametrizadas. **XSS:** React escapa o texto; a resposta dos agentes entra como texto puro.
- **Limites:** 10 tentativas de senha por e-mail e 30 por endereço a cada 15 minutos; 30 pedidos a agentes por pessoa a cada 10 minutos.
- **Chaves de IA:** AES-256-GCM no banco; a API devolve só os 4 últimos caracteres. Mudar o endereço de um provedor exige digitar a chave de novo.

## O que é bom saber

- O que um agente lê é enviado ao provedor de IA escolhido. Para nada sair do servidor, use só o Ollama.
- O administrador pode apontar o Ollama para qualquer endereço da rede do servidor. Dê esse nível só a quem confia.
- Não há segundo fator de autenticação nem teste de invasão feito por terceiros.
- Não há ferramenta de exclusão de dados de cliente a pedido (LGPD) além de excluir o cadastro, que é recusado se houver vendas ligadas a ele.
