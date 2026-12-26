# Missão 9 — cutover protegido

O script scripts/cutover-firestore.mjs executa somente o preflight. Ele falha fechado quando qualquer pré-requisito está ausente:

- CUTOVER_APPROVED=true;
- CUTOVER_CONFIRMATION=REMOVE_POSTGRES_AFTER_VALIDATION;
- FIREBASE_ENABLED=true;
- BACKUP_VERIFIED=true;
- ROLLBACK_PLAN_VERIFIED=true;
- relatório de migração aprovado;
- relatório de validação aprovado;
- CUTOVER_DEPENDENCIES_FILE declara postgresActive=false;
- CUTOVER_DEPENDENCIES_FILE declara localStorageActive=false.

Mesmo com todos os pré-requisitos, CUTOVER_DRY_RUN permanece true por padrão. A retirada de infraestrutura deve ser executada em janela supervisionada, com rollback disponível e autorização registrada.

Exemplo de manifesto de dependências:

    {
      "postgresActive": false,
      "localStorageActive": false,
      "checkedAt": "2026-12-26T00:00:00.000Z"
    }

Executar o preflight:

    node scripts/cutover-firestore.mjs

Estado atual: bloqueado. A aplicação ainda possui dependências PostgreSQL, não há relatório de migração real nem validação de homologação. Nenhum banco, volume, backup ou configuração PostgreSQL foi apagado.
