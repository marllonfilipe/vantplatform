# Homologação da migração Firebase

Este roteiro deixa a homologação configurada sem colocar credenciais no repositório. O workflow manual .github/workflows/homologation.yml executa a preparação, o quality gate, a migração e a validação quando o dry-run estiver desativado.

## Secrets do ambiente homologation

Cadastre no GitHub Environment homologation:

- FIREBASE_PROJECT_ID
- FIREBASE_STORAGE_BUCKET
- FIREBASE_SERVICE_ACCOUNT_JSON
- MIGRATION_DATABASE_URL

Configure como variables do ambiente:

- BACKUP_VERIFIED=true somente após backup verificável;
- ROLLBACK_PLAN_VERIFIED=true somente após ensaio de rollback.

Nunca coloque esses valores em arquivos commitados nem em mensagens de chat.

## Primeiro ciclo: somente leitura

1. Abra Actions > Homologacao Firebase > Run workflow.
2. Mantenha dry_run=true.
3. Confirme o quality gate e o relatório de migração.
4. Revise os erros e divergências antes de gravar qualquer dado.

## Segundo ciclo: migração e validação

1. Faça backup da origem e confirme as variables do ambiente.
2. Execute novamente com dry_run=false.
3. O workflow grava no Firestore sem apagar o PostgreSQL.
4. Execute a validação de contagens e IDs.
5. Homologue login, sessões, CRM, inbox, automações, integrações, billing, agentes e uploads.
6. Rode audit:cutover e confirme que as dependências restantes foram tratadas.

## Cutover definitivo

O cutover não é executado pelo workflow de homologação. Ele só pode ser liberado após:

- relatório de migração passed;
- relatório de validação passed;
- testes funcionais aprovados;
- arquivos validados;
- backup e rollback comprovados;
- auditoria com postgresActive=false e localStorageActive=false;
- aprovação explícita do responsável.

O script continua com dry-run por padrão e não apaga banco, volumes, backups ou migrations. A retirada de infraestrutura é uma operação supervisionada separada.
