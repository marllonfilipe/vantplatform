# Missão 8 — validação da migração

## Ferramentas

- scripts/validate-firestore.mjs compara contagens e IDs entre PostgreSQL e Firestore por tenant e tabela.
- scripts/quality-gate.mjs executa testes unitários, Firebase, segurança e, opcionalmente, integração.
- tests/quality-gates.test.mjs verifica divergências e bloqueio do cutover.

## Critérios de aprovação

A migração só é considerada válida quando:

- o relatório de migração não possui erros;
- expected e written coincidem em todas as tabelas;
- cada ID de origem existe no destino;
- não existem IDs inesperados;
- testes unitários e de autorização passam;
- os fluxos de autenticação, sessões, CRM, inbox, automações, integrações, billing e agentes passam em homologação;
- o backup e o rollback foram verificados.

## Estado atual

A validação real está pendente porque a migração e a homologação Firebase ainda não foram executadas. Nenhum parecer de prontidão foi emitido.

Comandos:

    npm run migrate:firestore
    node scripts/validate-firestore.mjs
    npm run quality:gate
