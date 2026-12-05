# Auditoria retroativa do primeiro ciclo

## Abertura em 27/11/2026

Base `8ad4162567b34ce8ccf73bf0fa5a404d9c47232d`, com [Fundação SaaS](https://github.com/marllonfilipe/vantplatform/actions/runs/46056244917) e [Inteligência local](https://github.com/marllonfilipe/vantplatform/actions/runs/46056244965) aprovadas. Na abertura não havia PR em andamento. Última entrega parcial publicada: Pipedrive, PR #22. A retomada prioriza comparar as 13 missões do plano original com os arquivos e critérios antes de implementar novos conectores. A transição está pendente. A primeira ação é registrar a matriz de subetapas e reproduzir a primeira lacuna independente.

## Como ler a matriz

Cada grupo abaixo indica o arquivo que permite verificar o comportamento, a cobertura disponível na revisão de abertura e a ação ainda necessária. “Testada” vale para o caminho descrito. Os critérios originais em cada seção delimitam o aceite integral. Os checks da abertura validaram a mesma árvore. Ainda não há evidência que atribua as lacunas a uma interrupção específica. As missões 12 e 13 são frentes futuras. Nenhum aceite humano novo foi registrado.

## 01 · AUDITORIA E ARQUITETURA DEFINITIVA

Critérios originais de aceite

- Auditoria documentada.
- Arquitetura definida.
- Mapa de módulos e dependências.
- Lista de componentes existentes e ausentes.
- Plano de execução das demais missões.
- Nenhuma funcionalidade existente removida sem justificativa.

| Etapa | Estado na base | Evidência | Resultado e próxima ação |
|---|---|---|---|
| Inventário, legado e componentes | Implementada | [docs/missoes/01-arquitetura.md](../docs/missoes/01-arquitetura.md) | Revisão histórica da raiz vazia e inventário anterior ao primeiro commit. |
| Contratos, 12 módulos, identidade e sequência | Implementada | [docs/cronograma.md](../docs/cronograma.md) | Comparar desvios do produto por subetapa abaixo. |

## 02 · BANCO DE DADOS, SEGURANÇA E INFRAESTRUTURA SaaS

Critérios originais de aceite

- Persistência real em PostgreSQL.
- Migrations executáveis.
- Isolamento multiempresa testado.
- Autenticação funcional.
- Permissões aplicadas no backend.
- Nenhuma credencial sensível exposta no frontend.
- Documentação de infraestrutura.

| Etapa | Estado na base | Evidência | Resultado e próxima ação |
|---|---|---|---|
| PostgreSQL, migrations, RLS, autenticação, papéis | Testada | [tests/integration.test.mjs](../tests/integration.test.mjs) | Dois tenants e login. CI da base aprovado. |
| Credenciais e arquivos privados | Testada | [tests/unit.test.mjs](../tests/unit.test.mjs) | Cinco verificações locais aprovadas nesta revisão, incluindo isolamento e cifra. |
| Backup e recuperação de acesso | Parcial | [scripts/ci.sh](../scripts/ci.sh) | O CI restaura o dump e compara um contador de auditoria. Falta provar login e leitura autenticada na base restaurada. |
| Operação, retenção e privacidade | Parcial | [docs/infraestrutura.md](../docs/infraestrutura.md) | Rotinas existem. Implantação, retenção e ensaio de recuperação no ambiente do cliente seguem abertos. |

## 03 · DASHBOARD PRINCIPAL E EXPERIÊNCIA DA PLATAFORMA

Critérios originais de aceite

- Dashboard funcional.
- Componentes reutilizáveis.
- Navegação sem erros.
- Responsividade.
- Dados reais.
- Nenhum card meramente decorativo.
- Identidade visual consistente em todas as páginas.

| Etapa | Estado na base | Evidência | Resultado e próxima ação |
|---|---|---|---|
| Indicadores do tenant, filtro de período e equipe | Testada | [tests/dashboard.integration.mjs](../tests/dashboard.integration.mjs) | PostgreSQL e Chromium na fundação. |
| Menu, contexto, busca e ações rápidas | Parcial | [public/app.js](../public/app.js) | O cabeçalho substitui por Comercial os grupos não mapeados. A busca exibe nome e tipo sem abrir a ficha. Corrigir e testar pela interface. |
| Layout móvel, alertas e perfil | Testada | [tests/notifications.integration.mjs](../tests/notifications.integration.mjs) | Verificar os fluxos adicionais no navegador após cada correção. |

## 04 · CRM E GESTÃO COMERCIAL

Critérios originais de aceite

- CRM conectado ao banco de dados.
- Pipeline funcional.
- Histórico persistente.
- Importação CSV validada.
- Filtros funcionando.
- Controle de permissões.
- Dados isolados por empresa.

| Etapa | Estado na base | Evidência | Resultado e próxima ação |
|---|---|---|---|
| Cadastro, filtros, importação e rollback | Testada | [tests/crm.integration.mjs](../tests/crm.integration.mjs) | Testes de API e sessão do CRM. |
| Pipeline, atividades, histórico e controle de escrita | Testada | [src/crm.mjs](../src/crm.mjs) | Teste integrado abre tabela e Kanban, move oportunidade e verifica histórico. |
| Conversa e lead | Testada | [docs/missoes/04-crm.md](../docs/missoes/04-crm.md) | Conversão do registro local. O trajeto completo pelo aparelho pertence à 05. |

## 05 · CENTRAL DE RELACIONAMENTO E WHATSAPP COM EVOLUTION API

Critérios originais de aceite

- Conexão real com Evolution API.
- QR Code funcional.
- Envio e recebimento de mensagens.
- Persistência.
- Reconexão.
- Webhooks.
- Integração com CRM.
- Isolamento por tenant.
- Testes de conexão e falhas.

| Etapa | Estado na base | Evidência | Resultado e próxima ação |
|---|---|---|---|
| Instância, QR, webhook e persistência local | Testada | [tests/inbox.integration.mjs](../tests/inbox.integration.mjs) | Infraestrutura e eventos têm evidência no relatório 05. |
| Pareamento, entrega bidirecional e reconexão | Homologação pendente | [scripts/verify-whatsapp.mjs](../scripts/verify-whatsapp.mjs) | Conferir o job manual com dois aparelhos autorizados. |
| Interpretação de mídia e contexto de conversa | Parcial | [docs/missoes/05-whatsapp.md](../docs/missoes/05-whatsapp.md) | Depende de núcleo e canal. Verificar escopo técnico antes de classificar como homologação. |

## 06 · V4NT INTELLIGENCE CORE E INTELIGÊNCIA DE LEADS

Critérios originais de aceite

- Inferência interna funcional.
- Nenhuma dependência de API externa de IA.
- Contexto por tenant.
- Memória persistente.
- Recuperação contextual.
- Qualificação real de leads.
- Logs e monitoramento.
- Testes de isolamento e desempenho.

| Etapa | Estado na base | Evidência | Resultado e próxima ação |
|---|---|---|---|
| Inferência local, embeddings, indexação e isolamento | Testada | [tests/core/knowledge.test.mjs](../tests/core/knowledge.test.mjs) | CI do Core aprovado, pesos no runner. |
| Qualificação, recuperação e medição de uso | Testada | [tests/core/inference-capacity.test.mjs](../tests/core/inference-capacity.test.mjs) | Conferir qualidade e capacidade no host de destino. |
| Memória operacional e histórica da conversa | Parcial | [src/knowledge.mjs](../src/knowledge.mjs) | Histórico do CRM disponível. Completar a origem de canal após 05. |

## 07 · AGENTES DE IA E COPILOTO COMERCIAL

Critérios originais de aceite

- Agentes executando tarefas reais.
- Comunicação com CRM e WhatsApp.
- Contexto compartilhado de forma controlada.
- Histórico.
- Supervisão.
- Controle de permissões.
- Nenhuma dependência de APIs externas de IA.

| Etapa | Estado na base | Evidência | Resultado e próxima ação |
|---|---|---|---|
| SDR, reuniões, recuperação e propostas de tarefas | Testada | [tests/core/model.test.mjs](../tests/core/model.test.mjs) | Core exercita os caminhos internos com dados do CRM. |
| Copiloto e supervisão | Implementada | [src/supervision.mjs](../src/supervision.mjs) | Conferir cada ação e os limites de autonomia no aceite. |
| Atendimento por WhatsApp | Parcial | [docs/missoes/07-agentes.md](../docs/missoes/07-agentes.md) | Integração de canal depende da 05. |

## 08 · AUTOMATION ENGINE E CONSTRUTOR DE FLUXOS

Critérios originais de aceite

- Fluxos executados de verdade.
- Gatilhos funcionando.
- Ações persistidas.
- Histórico completo.
- Retentativas.
- Monitoramento.
- Testes de ponta a ponta.

| Etapa | Estado na base | Evidência | Resultado e próxima ação |
|---|---|---|---|
| Editor, versões, condições, esperas e persistência | Testada | [tests/automation.integration.mjs](../tests/automation.integration.mjs) | Worker e navegador na Fundação. |
| Retentativa, intervalo e saída HTTP | Testada | [tests/webhooks.integration.mjs](../tests/webhooks.integration.mjs) | Receptor de teste HTTPS e eventos de execução. |
| Eventos de assinatura e mensagens | Parcial | [src/automation.mjs](../src/automation.mjs) | Dependem dos contratos da 11 e da 05. |

## 09 · PROSPECTING INTELLIGENCE

Critérios originais de aceite

- Pesquisa e organização de empresas.
- Importação funcional.
- Integração com CRM.
- Classificação inteligente.
- Rastreabilidade das fontes.
- Controle de qualidade dos dados.

| Etapa | Estado na base | Evidência | Resultado e próxima ação |
|---|---|---|---|
| ICP, fontes, importação, decisores e vínculo ao CRM | Testada | [tests/prospecting.integration.mjs](../tests/prospecting.integration.mjs) | Conferir relatório da missão para os limites das fontes. |
| Classificação e sugestões de abordagem | Testada | [tests/core/prospecting.test.mjs](../tests/core/prospecting.test.mjs) | Marco técnico anterior. Aceite do proprietário pendente. |

## 10 · REVENUE INTELLIGENCE E INTELIGÊNCIA EXECUTIVA

Critérios originais de aceite

- Indicadores calculados com dados reais.
- Filtros.
- Relatórios.
- Exportação.
- Previsões documentadas.
- Análises contextuais.
- Nenhuma métrica inventada.

| Etapa | Estado na base | Evidência | Resultado e próxima ação |
|---|---|---|---|
| Indicadores, relatórios, filtros, previsão e exportação | Testada | [tests/revenue.integration.mjs](../tests/revenue.integration.mjs) | Conciliação sobre os fatos do CRM. |
| Análise executiva com contexto | Testada | [tests/core/revenue.test.mjs](../tests/core/revenue.test.mjs) | Marco técnico anterior. Aceite operacional pendente. |

## 11 · INTEGRATION HUB, BILLING E ASSINATURAS

Critérios originais de aceite

- Integrações reais.
- Assinaturas persistentes.
- Webhooks validados.
- Controle de plano no backend.
- Cobrança real em ambiente de produção após homologação.
- Nenhum pagamento fictício.

| Etapa | Estado na base | Evidência | Resultado e próxima ação |
|---|---|---|---|
| Planos, histórico de contratos, consumo e franquias | Testada | [tests/billing.integration.mjs](../tests/billing.integration.mjs) | Controles ativos. Conferir excedentes, catálogo de recursos e cobrança contra os requisitos. |
| Central, CSV, webhooks e consultas de leitura | Parcial | [src/integrations.mjs](../src/integrations.mjs) | Sheets, Calendar, HubSpot e Pipedrive têm código. Homologações autenticadas estão individualizadas nos roteiros. |
| RD Station CRM | Testada, homologação externa pendente | [PR #24](https://github.com/marllonfilipe/vantplatform/pull/24) · [roteiro](missoes/11-rd-station.md) | Consulta de empresas integrada à main. Fundação e Inteligência passaram. Falta verificar uma conta autorizada. |
| Kommo | Implementada, homologação pendente | [Roteiro](missoes/11-kommo.md) | Validar a consulta da conta autorizada. |
| E-mail | Parcial em desenvolvimento | [Missão 11](missoes/11-integracoes-cobranca.md) | Primeira subetapa: conexão SMTP autenticada por tenant via TLS, com auditoria e teste de protocolo. |
| Gateway, cobrança e conciliação | Parcial | [scripts/verify-asaas-sandbox.mjs](../scripts/verify-asaas-sandbox.mjs) | Configuração de sandbox é separada das lacunas de faturas, renovação e eventos de pagamento. |

## 12 · ENTERPRISE, GOVERNANÇA E PREPARAÇÃO PARA PRODUÇÃO

Critérios originais de aceite

- Governança funcional.
- Multiunidade.
- APIs documentadas.
- Testes críticos aprovados.
- Monitoramento.
- Backup validado.
- Documentação de produção.
- Pendências claramente identificadas.

| Etapa | Estado na base | Evidência | Resultado e próxima ação |
|---|---|---|---|
| Backup, health e logs herdados da fundação | Parcial | [docs/infraestrutura.md](../docs/infraestrutura.md) | Complementar testes de recuperação e carga e comprovar operação em homologação. |
| Multiunidade, governança, personalização e APIs corporativas | Não iniciada como entrega Enterprise | [docs/cronograma.md](../docs/cronograma.md) | Projetar unidades e escopo de acesso sobre o tenant e exercitar usuários de unidades distintas. |

## 13 · V4NT CONTROL CENTER: ADMINISTRAÇÃO GLOBAL DA PLATAFORMA

Critérios originais de aceite

- Acesso administrativo independente.
- Dashboard global funcional.
- Gestão completa de empresas.
- Visão 360º dos clientes.
- Gestão de planos e assinaturas.
- Gestão de usuários.
- Monitoramento do Intelligence Core.
- Monitoramento de integrações.
- Gestão financeira.
- Suporte.
- Auditoria.
- Controle de permissões.
- Dados reais.
- Testes de segurança.
- Nenhum acesso administrativo disponível para clientes comuns.

| Etapa | Estado na base | Evidência | Resultado e próxima ação |
|---|---|---|---|
| Acesso administrativo independente e permissões globais | Não iniciada como Control Center | [scripts/provision.mjs](../scripts/provision.mjs) | CLI provisiona tenants. Falta identidade administrativa própria. |
| Gestão de clientes, visão 360°, planos e usuários | Não iniciada como Control Center | [docs/cronograma.md](../docs/cronograma.md) | Depende do domínio administrativo e da segregação de acesso. |
| Monitoramento, financeiro, suporte, infraestrutura e auditoria global | Não iniciada como Control Center | [docs/cronograma.md](../docs/cronograma.md) | Cada módulo depende dos dados do respectivo domínio. Exigir testes de acesso entre operadores e clientes antes da liberação. |

## Incrementos em validação

- 02 · Iniciado o ensaio com a API, uma equipe criada antes do dump e login novo no banco restaurado. Verificações locais de sintaxe Bash e Node aprovadas. A execução PostgreSQL está atribuída ao CI do PR #23.
- 03 · Próxima correção: derivar o cabeçalho do menu efetivo e ligar resultados da busca às fichas do CRM. Validar no Chromium em contexto de gestor.
- 03 · Correção da navegação e abertura das fichas publicada para validação. Sintaxe dos módulos aprovada. O teste de regressão usa a Central, a busca, a ficha e o histórico no Chromium real.
- 04 · Ao revisar o formulário, identificamos que a edição enviava todas as colunas. Uma alteração de outra sessão podia ser sobrescrita ao salvar um campo diferente, e horários inalterados podiam perder segundos. Reproduzir com duas alterações à mesma oportunidade e testar a preservação de horário ao renomear uma atividade.
- 04 · A edição agora envia somente os campos que mudaram. Testes de regressão da probabilidade concorrente e de um prazo com milissegundos publicados no commit `965008a` para o CI.
- 06 · O catálogo de memória mostra somente os cem documentos mais recentes, sem continuação. Substituição e exclusão na interface não conferem a revisão exibida. Próximo lote: paginar sem perder empates e conferir a revisão no banco antes de gravar, mantendo compatibilidade com clientes existentes.
- 06 · A verificação de sintaxe detectou um nome de variável duplicado no teste recém-adicionado na branch. Nome corrigido e `node --check` aprovado para o teste, a API e a interface. Os cenários exercitam empate nos microssegundos, paginação e recusa de alteração obsoleta.

## Evidência após correção

O [PR #23](https://github.com/marllonfilipe/vantplatform/pull/23) foi incorporado em `51ad335ed20b0a408b5b2bb631df9912ab8439b2`. A revisão `da705a3e5f5fafb346e3e8e5a269d762cf1d335e` passou na [Fundação](https://github.com/marllonfilipe/vantplatform/actions/runs/46086710583) e no [Core](https://github.com/marllonfilipe/vantplatform/actions/runs/46086710644). Estão **testadas** as seguintes subetapas: 02 recuperação de sessão nova e leitura de equipe após restauração, 03 contexto e acesso da busca à ficha, 04 edição de campos independentes e preservação de prazo, 06 catálogo paginado com empate e controle de revisão. A falha intermediária de sintaxe ficou restrita à branch antes do merge. A cobertura da navegação completa e o aceite no ambiente de destino continuam em aberto.

### Atualização da Missão 11 em 28/11/2026

Kommo · consulta por empresa implementada com prévia de 50 registros. A base desta integração é `d9b9c7ee7617a90d09522728960ed4dbf844d04f`. Testes dos adaptadores e da fundação passaram localmente. A comprovação com credenciais da conta usa o [roteiro de homologação](missoes/11-kommo.md). E-mail, cobrança e conciliação seguem como lacunas de implementação.

E-mail · conexão autenticada e mensagem diagnóstica de conteúdo e destino restritos implementadas na Central. A suíte SMTP de loopback diferencia aceite do relay, falha e resultado indeterminado. Homologação em caixa autorizada pendente. Histórico das solicitações comerciais de assinatura: o banco conserva a movimentação e a gestão ainda consulta somente a mais recente. Gateway e conciliação mantêm suas dependências documentadas.

Missão 11 · histórico das solicitações de assinatura implementado em `src/subscription-requests.mjs` e `public/crm.js`. O campo `latest` segue disponível para os clientes existentes. A nova rota lista a movimentação anterior com isolamento por empresa. Ver [documentação e critérios](missoes/11-integracoes-cobranca.md#histórico-de-solicitações-comerciais).

Missões 05/11 · leitura do estado persistido das conexões implementada na Central e coberta no cenário da Inbox. A homologação em aparelhos segue pendente. Consulte o [roteiro da Central](missoes/11-integracoes-cobranca.md#estado-das-instâncias-de-whatsapp).

Missão 11 · franquia de conexões implementada no backend, no Financeiro e no vínculo de plano. Migration 062 e cenário de concorrência em `tests/billing.integration.mjs`. A contabilização de mensagens de saída é a próxima subetapa de consumo.

Missão 11 · franquia diária de mensagens de saída da Inbox implementada com reserva transacional. Contabilização iniciada na migration 063. O [relatório financeiro](missoes/11-integracoes-cobranca.md#admissão-de-mensagens-da-inbox) descreve a cobertura e as limitações. A homologação em aparelho permanece independente.

Missão 12 · gestão das próprias sessões implementada com API, perfil e auditoria transacional. A matriz de abertura descrevia a missão como futura. Esta subetapa passou à implementação e as funcionalidades multiunidade permanecem pendentes. [Relatório técnico](missoes/12-governanca.md).

Missão 12 · cadastro das três categorias de unidades por empresa, edição com revisão e auditoria implementados. A atribuição de equipes e os filtros de acesso por unidade continuam parciais ou por iniciar. [Código e critérios](missoes/12-governanca.md#cadastro-de-unidades).

Missão 12 · equipes vinculadas por unidade com chave estrangeira composta, mudança auditada e disputa de vínculo testada pela suíte de integração. A estrutura não concede acesso a dados comerciais de outra equipe ou empresa. [Roteiro](missoes/12-governanca.md#equipes-por-unidade).


Missão 12 · funis associados a unidades implementados na migration 067, API do CRM e editor do funil. A associação é opcional: os funis antigos permanecem compartilhados com a empresa. A chave estrangeira composta rejeita unidade de outra empresa. O cenário de integração cobre criação, tentativa entre empresas, preservação da unidade ao editar etapas e seleção no navegador. O escopo do CRM ainda não limita oportunidades por unidade; esta subetapa continua parcial até a regra de acesso dos membros ser definida e testada. [Detalhes](missoes/12-governanca.md#funis-por-unidade).


Missão 12 · filtro de unidade nos indicadores publicado após testes de integração e navegador. O endpoint de opções é restrito a perfis de gestão; leads e atividades concluídas/pendentes são agregados via equipe e oportunidades por funil (ou equipe nos funis compartilhados). A visão sem filtro permanece consolidada. Recomendações sem associação verificável e registros sem unidade são omitidos da visão filtrada. A visibilidade de registros no CRM ainda não está restrita por unidade; a missão segue parcial. [Detalhes e limitações](missoes/12-governanca.md#indicadores-por-unidade).


## Checkpoint de 03/12/2026

- Main confirmado em `bbeb98c959b5386bf4dc54a0bb85872013041196`.
- Missão 12: unidades, equipes, funis, indicadores por unidade, endpoint de unidades acessíveis e filtro CRM por unidade publicados; o filtro valida tenant e vínculo de equipe.
- Missão 05 continua pendente exclusivamente de homologação real do WhatsApp; não houve simulação.
- Missão 13 permanece tecnicamente pendente. Próxima fatia independente: identidade administrativa separada e visão global somente para operações autorizadas.


## Checkpoint de 03/12/2026 — Missão 13

- Main confirmado em `200aef6daca916bf70bb471528a79fe9adb81316` após o merge do PR #38.
- Missão 13: identidade administrativa por `VANT_CONTROL_CENTER_KEY`, visão agregada (`/overview`), catálogo de tenants (`/tenants`) e auditoria operacional (`/audit`) publicados com funções `SECURITY DEFINER`, `search_path` fixo e testes de autenticação/shape aprovados nos workflows Fundação SaaS e Inteligência local.
- Ainda pendentes para a missão integral: interface administrativa separada, gestão detalhada de tenants/usuários, planos e assinaturas, monitoramento dos módulos, finanças, suporte, permissões granulares, testes de carga/homologação operacional.
- Missão 05 permanece pendente somente de homologação real do WhatsApp; nenhum aceite foi simulado. A tarefa agendada responsável permanece pausada conforme configuração anterior.


## Auditoria incremental de 03/12/2026 — Missão 13

- **Verificado e publicado:** leitura de membros por tenant (PR #39) e desativação segura (PR #40), ambos integrados na `main` com CI verde.
- **Critérios cobertos:** identidade administrativa separada, isolamento por tenant, não exposição de credenciais, revogação de sessões, proteção do último owner e trilha de auditoria.
- **Ainda ausente:** interface administrativa, convites/alteração de papel, reativação controlada, planos/assinaturas e observabilidade de produção. Esses itens continuam como implementação pendente, não homologação.
- **Aceite externo:** somente WhatsApp e RD Station continuam dependentes de credenciais/contas autorizadas.


## Auditoria incremental de 03/12/2026 — ciclo de acesso de usuários

- **PR #41 verificado e publicado:** desativar e reativar usuário por tenant com funções `SECURITY DEFINER`, proteção do último owner, revogação de sessões e auditoria.
- **Testes reais:** dois workflows do GitHub Actions passaram no commit `9d61c0407f0b4ce9730fb3c614fa52d3f7e1f564`; merge confirmado em `5858a111fb19665ea55cc9b4c5b9ec07bf171358`.
- **Pendências técnicas não homologatórias:** UI/convites/roles, planos/assinaturas, políticas de escrita/retenção, carga e observabilidade.
- **Pendências externas legítimas:** homologação autorizada do WhatsApp (Missão 05) e conta autorizada do RD Station (Missão 11).


## Auditoria incremental de 04/12/2026 — autorização operacional

- **PR #42 verificado/publicado:** escopo de unidade agora é conferido também em leitura e alteração de registro direto no CRM para leads, oportunidades e atividades.
- **Evidência:** CI verde no commit `29a505c1ae18ac1d0b39cf0d9443501583da1736`; merge confirmado em `8c0ce7c3c69bc023271807f430cf7b98872c0ca9`.
- **Lacunas técnicas restantes:** políticas de escrita/retenção, UI e governança administrativa, planos/assinaturas, carga e observabilidade.
- **Homologações externas legítimas:** WhatsApp (Missão 05) e RD Station com conta autorizada (Missão 11).


## Auditoria incremental de 05/12/2026 — tema pré-login

- **PR #46 auditado e integrado:** commit `dc5f6f3c62760e80ad482f189b13a4c9e1581a2c`.
- **Critérios verificados:** controle de tema antes da autenticação, persistência local e cobertura Chromium; os dois workflows passaram.
- **Pendência:** tokens/componentes e auditoria visual integral da Missão 15 ainda não concluídos.


## Auditoria incremental de 05/12/2026 — modernização visual

- **PR #47 auditado e integrado:** commit `26048af40507dffbdb08af149a9ee38d60741ee3`.
- **Critérios verificados:** hierarquia visual, superfícies, contraste temático, responsividade a 390px, login, filtros e componentes de navegação; CI Fundação SaaS e Inteligência local passaram.
- **Pendência restante:** revisar visualmente cada módulo específico (CRM, inteligência, caixa de entrada, automações e control center) e concluir a homologação humana do design.
