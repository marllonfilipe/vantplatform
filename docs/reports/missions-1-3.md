# Relatório das missões 1–3

Data: 26/12/2026  
Repositório: marllonfilipe/vantplatform  
Branch: main

## 1. Auditoria utilizada

A revisão remota encontrou 56 tabelas PostgreSQL, 73 migrations, módulos de autenticação, CRM, inbox, automações, inteligência, prospecção, receita, billing e integrações. O acesso atual é SQL direto por meio de src/db.mjs e chamadas db.query em dezenas de módulos. A autenticação, sessões, rate limit, auditoria e equipes ainda dependem do PostgreSQL.

A auditoria também confirmou que o armazenamento de arquivos atual é privado e local, com metadados no banco. A migração de bytes para Firebase Storage permanece na missão 5.

## 2. Missão 1 — arquitetura

Entregue em docs/architecture/firebase-data-architecture.md.

- Cada tenant vira a raiz tenants/{tenantId}.
- As 56 tabelas foram mapeadas para collections tenant-scoped.
- IDs e relacionamentos são preservados como IDs/campos string.
- Datas, JSON, dinheiro, vetores, concorrência e idempotência foram definidos.
- Índices iniciais cobrem leads, deals, activities e jobs.
- Autenticação atual e segredos cifrados foram preservados.

## 3. Missão 2 — fundação

Entregue:

- src/firebase.mjs com inicialização Admin SDK centralizada.
- firebase.json para Firestore, Storage e Emulator Suite.
- firestore.rules e storage.rules com negação por padrão.
- firestore.indexes.json com índices iniciais.
- .env.example com ambientes e variáveis sem credenciais reais.
- docs/firebase-setup.md com ADC, Secret Manager, IAM mínimo, validação e rollback.

O servidor e o worker fazem a inicialização/verificação Firebase somente quando habilitada. FIREBASE_ENABLED=false desativa explicitamente o Firebase para instalações existentes.

## 4. Missão 3 — camada de persistência

Entregue:

- src/persistence.mjs com allowlist de collections.
- Validação de tenant UUID e segmentos de caminho.
- CRUD, filtros, ordenação, paginação, batches e transações.
- Proteção contra gravação em tenant diferente.
- Timestamps createdAt/updatedAt.
- Preservação explícita dos IDs.
- docs/persistence/firestore-persistence.md com o contrato de adoção.

A camada não traduz SQL automaticamente. Isso evita alterar resultados de joins, agregações, locks e transações. Os módulos atuais continuam no PostgreSQL durante a transição, como exigido pelo plano, e poderão ser adaptados por domínio com testes de contrato.

## 5. Arquivos e testes

Arquivos novos ou alterados:

- package.json
- .env.example
- firebase.json
- firestore.rules
- storage.rules
- firestore.indexes.json
- src/firebase.mjs
- src/persistence.mjs
- src/server.mjs
- src/worker.mjs
- tests/firebase-foundation.test.mjs
- docs/architecture/firebase-data-architecture.md
- docs/firebase-setup.md
- docs/persistence/firestore-persistence.md

Validações executadas:

- node --check nos quatro arquivos JavaScript novos/alterados: aprovado.
- npm run test:firebase: 3 testes aprovados.
- Instalação de firebase-admin não foi concluída neste ambiente por indisponibilidade do registry; o teste executado não depende do pacote porque valida a camada pura de isolamento.
- Não houve deploy nem uso de credenciais reais.

## 6. Riscos e pendências

- A migração dos dados ainda não começou.
- Os módulos de domínio ainda executam SQL.
- Firestore Storage ainda não substitui arquivos locais.
- Security Rules não protegem chamadas feitas pelo Admin SDK; a autorização backend continua obrigatória.
- IAM, projetos Firebase e Secret Manager precisam ser configurados no ambiente real.
- A retirada do PostgreSQL não está autorizada nesta etapa.

## 7. Preservação funcional

Não foram removidos endpoints, regras de negócio, telas, integrações, autenticação ou módulos existentes. PostgreSQL, migrations, volumes e backups foram preservados. O commit não realiza deploy.

As próximas missões podem começar pela migração idempotente e reconciliável de dados; depois, os módulos devem ser adaptados um domínio por vez antes do cutover definitivo.
