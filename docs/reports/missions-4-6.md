# Relatório das missões 4–6

Data: 26/12/2026  
Repositório: marllonfilipe/vantplatform  
Branch: main

## Missão 4 — migração de dados

Foi criada a ferramenta scripts/migrate-firestore.mjs.

Características:

- Usa MIGRATION_DATABASE_URL, ADMIN_DATABASE_URL ou DATABASE_URL somente para leitura.
- Descobre chaves primárias e colunas do schema real.
- Migra tenant por tenant e tabela por tabela.
- Preserva os dados completos de tenants e os IDs de origem.
- Usa IDs determinísticos para chaves simples e compostas.
- Grava em lotes de até 400 documentos.
- Usa set idempotente, sem excluir ou alterar a origem.
- Registra checkpoint por tenant/tabela em migration_runs.
- Produz relatório JSON com contagens, divergências e erros.
- Tem modo MIGRATION_DRY_RUN=true.
- Rejeita documentos próximos do limite de tamanho do Firestore.
- Mantém dados binários como bytes e números grandes como string quando necessário.

A migração real não foi executada porque não foram fornecidas credenciais ou um banco de homologação. Isso é intencional: executar contra dados reais sem backup e janela controlada seria inseguro.

Comando:

    npm run migrate:firestore

Variáveis principais:

    MIGRATION_DATABASE_URL=
    FIREBASE_ENABLED=true
    FIREBASE_PROJECT_ID=
    MIGRATION_TENANT_ID=
    MIGRATION_DRY_RUN=true
    MIGRATION_REPORT_FILE=./migration-reports/firestore-migration-report.json

## Missão 5 — Firebase Storage

Foi criado src/firebase-storage.mjs e o servidor agora expõe um fileStorage privado quando Firebase Storage ou PRIVATE_FILE_ROOT estiver configurado.

Proteções:

- Caminho tenants/{tenantId}/files/{fileId}.
- IDs UUID e isolamento por tenant.
- Bucket não público.
- Limite padrão de 10 MiB.
- Allowlist de tipos MIME.
- Metadados tenantId/fileId obrigatórios.
- Regras Storage com tenant, papel, tamanho e metadados.
- Leitura e remoção sempre por caminho validado.

Os módulos de negócio ainda não foram trocados automaticamente para Storage, porque a migração de arquivos e atualização de referências exige a missão 5 operacional com inventário e validação dos arquivos existentes.

## Missão 6 — segurança

Foi aplicado reforço de segurança:

- Firestore Rules com deny-by-default.
- Storage Rules com deny-by-default.
- Validação de tenant e papel em criação, atualização, leitura e exclusão.
- Camada de persistência sem confiança exclusiva nas Rules.
- Política auxiliar para autorização cruzada, papéis privilegiados e HMAC com timestamp anti-replay.
- Testes de Storage, isolamento e assinatura.
- Relatório de riscos em docs/security/security-hardening-report.md.

## Validação

- A ferramenta de migração foi revisada para ser retomável, idempotente e sem exclusão da origem.
- Os testes puros das missões anteriores passaram.
- Os testes das missões 4–6 precisam ser executados após instalar firebase-admin e, para Rules/Storage reais, iniciar os emuladores.
- Não houve deploy.
- Não foram usadas credenciais reais.
- PostgreSQL, arquivos locais, backups e migrations foram preservados.

## Pendências

- Executar dry-run em homologação.
- Fazer backup e executar migração real com relatório de reconciliação.
- Migrar arquivos existentes e validar hashes/metadados.
- Adaptar módulos de negócio para usar Firestore/Storage por domínio.
- Executar testes reais das Rules no Emulator Suite.
- Configurar IAM, Secret Manager, alertas e retenção.
- Só remover PostgreSQL após validação completa e autorização do cutover.
