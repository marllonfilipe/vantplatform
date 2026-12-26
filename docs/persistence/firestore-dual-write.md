# Escrita dual PostgreSQL + Firestore

Durante a homologação, o PostgreSQL continua sendo a fonte compatível dos módulos atuais. A migration 075 cria uma outbox transacional e triggers nas tabelas tenant-scoped; a migration 078 inclui também a tabela de tenants.

Fluxo:

1. A transação existente grava no PostgreSQL.
2. O trigger registra a operação na outbox na mesma transação.
3. O worker scripts/process-firestore-outbox.mjs reivindica eventos com SKIP LOCKED.
4. O worker grava ou exclui o documento correspondente no Firestore.
5. A outbox marca o evento como publicado; falhas ficam para retry.

Isso evita uma falsa transação distribuída. Se o Firebase estiver indisponível, a gravação PostgreSQL não é perdida e o evento pode ser reprocessado.

Os documentos são organizados assim:

- tenant: `tenants/{tenantId}`;
- registros de negócio: `tenants/{tenantId}/{collection}/{documentId}`.

Comandos:

    node scripts/process-firestore-outbox.mjs --once
    node scripts/process-firestore-outbox.mjs

O worker principal também chama o processamento pontual da outbox a cada poucos segundos quando Firebase está habilitado. O processo separado é recomendado para ambientes com alta carga ou quando o worker principal não estiver ativo.

Todos os módulos de negócio continuam usando seus contratos SQL atuais, mas as gravações tenant-scoped já são capturadas pelos triggers da outbox, sem exigir alterações imediatas em cada endpoint. Além disso, featureRoutes recebe persistence.firestore e fileStorage no contexto, permitindo que cada módulo migre leituras ou gravações explícitas sem alterar o contrato HTTP.

A escrita dual é idempotente por documento e operação. A remoção do PostgreSQL ainda exigirá migrar as leituras dos módulos para a camada Firestore, mas a estratégia evita reescrever novamente os fluxos de escrita.

Monitorar:

- quantidade de eventos pendentes;
- tentativas e last_error;
- idade do evento mais antigo;
- divergências de reconciliação;
- crescimento da outbox e política de retenção após publicação.
