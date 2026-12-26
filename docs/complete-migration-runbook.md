# Execução ordenada da migração

O comando homologation:complete executa o fluxo inteiro em ordem e registra um relatório único.

Ordem:

1. Verificação de configuração.
2. Migrations de transição PostgreSQL, incluindo vínculo Firebase Auth e outbox.
3. Inventário/provisionamento seguro do Firebase Auth.
4. Migração idempotente de dados para Firestore.
5. Quality gate.
6. Reconciliação PostgreSQL/Firestore.
7. Processamento inicial da outbox.
8. Auditoria das dependências restantes.
9. Preflight de cutover.

## Dry-run

Use MIGRATION_DRY_RUN=true. Nenhum documento operacional é gravado no Firestore e a reconciliação é pulada.

    npm run homologation:complete

## Execução de homologação

Depois do backup, secrets e rollback verificados:

    MIGRATION_DRY_RUN=false npm run homologation:complete

No Windows, prefira configurar MIGRATION_DRY_RUN no ambiente ou usar o workflow manual do GitHub.

## Resultado

- passed: todas as etapas executaram e o preflight liberou;
- blocked: a execução terminou, mas o cutover continua bloqueado por dependências ou aprovações;
- failed: uma etapa operacional falhou.

O estado blocked é esperado enquanto módulos ainda usam PostgreSQL. O comando nunca apaga banco, volume, backup ou migration.
