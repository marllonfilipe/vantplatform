# Relatório das missões 7–9

Data: 26/12/2026  
Repositório: marllonfilipe/vantplatform  
Branch: main

## Missão 7 — bugs e regressões

Foi criado scripts/quality-gate.mjs, que executa as suítes unitária, Firebase, segurança e preflight de qualidade. As suítes de integração entram quando RUN_INTEGRATION_TESTS=true.

Não foram inventados bugs de produção. O único risco comprovado corrigido nesta etapa anterior foi a ativação acidental do Firebase quando FIREBASE_ENABLED=false estava combinado com o endereço do emulador. Os novos testes cobrem isolamento tenant, Storage privado, HMAC, relatório divergente e bloqueio do cutover.

## Missão 8 — validação

Foi criado scripts/validate-firestore.mjs. Ele compara, por tenant e tabela:

- contagem de registros;
- IDs determinísticos derivados das chaves primárias;
- registros ausentes;
- registros inesperados;
- erros de leitura e divergências.

O relatório de validação só recebe status passed quando todas as verificações passam. A validação real ainda está pendente porque a migração e o ambiente Firebase de homologação não foram executados.

## Missão 9 — cutover

Foi criado scripts/cutover-firestore.mjs e o preflight em src/validation.mjs.

O cutover fica bloqueado até que existam:

- aprovação explícita;
- confirmação textual de retirada;
- Firebase habilitado;
- backup verificado;
- rollback verificado;
- migração reconciliada;
- validação funcional aprovada;
- PostgreSQL inativo;
- armazenamento local inativo.

O modo dry-run é o padrão. O script não apaga banco, volume, backup, migration ou configuração. No estado atual, ele deve falhar fechado porque a aplicação ainda depende ativamente do PostgreSQL e não há relatórios reais de migração/validação.

## Testes executados

- Sintaxe dos scripts de migração, validação e cutover.
- Testes da fundação Firebase e segurança.
- Testes de qualidade do preflight.
- Validação JSON dos arquivos de configuração.

Não foi possível executar testes de integração reais sem PostgreSQL/Firebase de homologação e sem instalar as dependências externas no ambiente atual.

## Estado final

As missões 7–9 estão implementadas como ferramentas e controles auditáveis. A transição definitiva não foi executada. PostgreSQL, dados originais, arquivos locais e backups permanecem preservados.
