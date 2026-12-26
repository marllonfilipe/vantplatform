# Relatório — Firebase Auth e escrita dual

Data: 26/12/2026  
Branch: main

## Entregas

- Migration 074 adiciona firebase_uid e estado de migração sem remover password_hash.
- src/firebase-auth.mjs oferece modos legacy, dual e firebase.
- O primeiro login em modo dual valida scrypt-v1 e provisiona a identidade Firebase sem persistir a senha recebida.
- O login Firebase valida a identidade e continua emitindo o cookie HTTP-only da VANT.
- Migration 075 cria a outbox transacional PostgreSQL → Firestore.
- Migration 076 remove hashes, tokens e credenciais sensíveis do payload da outbox.
- Migration 077 usa a chave primária real, inclusive chaves compostas, para manter IDs consistentes.
- scripts/process-firestore-outbox.mjs replica eventos com retry, SKIP LOCKED e operações idempotentes.
- O worker principal processa a outbox quando Firebase está habilitado.
- A homologação ganhou configuração de Auth, outbox e workflow manual.

## Estado de gravação

Depois de aplicar as migrations 074–077 e configurar Firebase, o fluxo passa a ser:

1. O módulo existente grava no PostgreSQL.
2. O trigger registra o evento na outbox na mesma transação.
3. O worker replica o documento no Firestore.
4. Falhas ficam pendentes para retry.
5. O PostgreSQL permanece preservado para rollback.

A escrita dual não transforma automaticamente as leituras em Firestore. A remoção futura do PostgreSQL ainda exige a migração das leituras, mas não exige reescrever novamente os fluxos de gravação.

## Segurança

Não são espelhados:

- password_hash;
- token_hash;
- access_token;
- refresh_token;
- service_account_json.

Sessões e rate limits continuam no PostgreSQL durante a transição.

## Validação

- Sintaxe dos módulos alterados aprovada.
- 10 testes de isolamento, Storage, outbox e preflight aprovados.
- Teste que importa firebase-admin não foi executado neste ambiente porque a dependência ainda não está instalada localmente.
- Migração real, autenticação Firebase e outbox real permanecem pendentes para homologação.
- Não houve deploy nem remoção do PostgreSQL.
