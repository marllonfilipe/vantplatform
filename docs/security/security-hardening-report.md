# Relatório de reforço de segurança — missões 4–6

## Medidas implementadas

- Firestore Rules e Storage Rules continuam negando por padrão e validam tenantId e papel antes de liberar acesso direto.
- A camada de persistência valida tenant, collection e documento; o Admin SDK não recebe confiança implícita das Rules.
- Firebase Storage usa caminhos tenants/{tenantId}/files/{fileId}, arquivos privados, limite de tamanho e allowlist de MIME.
- Webhooks podem validar assinatura HMAC com timestamp e janela anti-replay por meio de src/security-policy.mjs.
- O webhook Evolution existente já exige Bearer HMAC derivado de tenant e instância.
- Segredos não entram em código; o Firebase usa ADC, identidade de serviço ou Secret Manager.
- A migração registra status por tenant/tabela, mantém o PostgreSQL intacto, é idempotente e produz relatório de divergências.

## Matriz antes/depois

| Área | Antes | Depois |
|---|---|---|
| Isolamento Firestore | inexistente | deny-by-default e tenantId |
| Isolamento Storage | inexistente | caminho por tenant e regras privadas |
| Backend/Admin SDK | SQL com RLS | validação explícita na camada Firestore |
| Webhooks | HMAC específico Evolution | HMAC com timestamp disponível para novos webhooks |
| Segredos | ambiente/infraestrutura | sem credenciais versionadas; Secret Manager documentado |
| Uploads | filesystem privado | Storage privado preparado, sem expor URL pública |
| Auditoria de migração | inexistente | checkpoint por tenant/tabela e relatório |

## Pendências

- Adaptar cada webhook novo para usar timestamp/replay cache.
- Executar testes reais de Rules com Firebase Emulator.
- Configurar IAM, Secret Manager e alertas nos projetos de staging/produção.
- Migrar os módulos de domínio individualmente e criar testes de autorização cruzada.
- Revisar CORS/CSP/rate limiting de cada endpoint após a migração.
- Fazer a migração real somente com backup, janela de mudança e credenciais do ambiente.
- Não remover PostgreSQL antes da missão de cutover aprovada.
