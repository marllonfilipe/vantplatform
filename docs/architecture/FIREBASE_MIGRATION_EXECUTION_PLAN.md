# VANT Platform — Plano de execução: Firebase, segurança e arquitetura

**Repositório:** `marllonfilipe/vantplatform`  
**Branch de planejamento:** `docs/firebase-migration-execution-plan`  
**Status:** plano técnico; nenhuma migração de produção autorizada por este documento.  
**Objetivo:** substituir PostgreSQL como banco operacional por Cloud Firestore e fortalecer segurança, identidade, processamento assíncrono e observabilidade, preservando as funcionalidades existentes.

---

## 1. Regras obrigatórias para o agente de desenvolvimento

1. **AUDITAR → REUTILIZAR → COMPLETAR/REFORÇAR → CRIAR SOMENTE SE AUSENTE.**
2. Não reconstruir módulos que já funcionam. Não duplicar serviços, modelos, rotas, filas ou mecanismos de autenticação sem justificar tecnicamente.
3. Não remover nem desativar PostgreSQL até que todas as fases de migração, reconciliação, testes e rollback tenham sido aprovadas.
4. Não alterar a branch `main` diretamente. Trabalhar em branches de missão e abrir Pull Requests pequenos e revisáveis.
5. Não fazer deploy, alterar projetos Firebase/GCP, criar recursos pagos, apagar dados, rotacionar credenciais ou executar migração destrutiva sem autorização explícita.
6. Nunca inserir credenciais reais, tokens, chaves privadas ou dados pessoais nos commits, logs, fixtures ou documentação.
7. Preservar contratos públicos da API sempre que possível. Mudanças incompatíveis exigem versionamento e plano de compatibilidade.
8. Toda alteração precisa incluir testes, documentação e critérios de rollback.
9. Não considerar uma implementação concluída apenas porque compila. Executar testes unitários, integração, regras, segurança e regressão pertinentes.
10. Antes de cada missão, ler o código atual e listar os arquivos que serão reutilizados, alterados, criados e eventualmente descontinuados.

## 2. Contexto técnico observado

A inspeção inicial do repositório identificou:

- Node.js com módulos ES e requisito de runtime Node `>=24`.
- API e worker separados (`src/server.mjs` e `src/worker.mjs`).
- Dependência de produção `pg@8.16.3`.
- Scripts de migração e provisionamento no `package.json`.
- Persistência PostgreSQL acessada por módulos de domínio e rotas.
- Migrações SQL com tabelas, funções e políticas específicas do PostgreSQL.
- Uso de recursos relacionais e, no desenho atual, recursos vetoriais via pgvector.
- Mecanismos existentes de sessão, segurança, multi-tenant, integrações e auditoria que precisam ser inventariados e preservados.

Exemplo concreto: `src/control-center.mjs` recebe `pool`, executa consultas SQL e protege as rotas por uma chave compartilhada no cabeçalho `x-vant-control-key`. A migração deve substituir esse padrão por identidade administrativa individual, MFA e autorização baseada em papéis, não simplesmente transportar a chave para o Firebase.

**Importante:** este documento é um plano de execução baseado na inspeção inicial, não um pentest nem uma certificação de segurança. A contagem, semântica e dependências de todas as migrações SQL devem ser confirmadas na Missão 0 antes de estimar esforço ou converter tabelas.

## 3. Arquitetura-alvo

### 3.1 Componentes

| Camada | Tecnologia-alvo | Responsabilidade |
|---|---|---|
| Identidade | Firebase Authentication | Login, recuperação, MFA e identidade |
| API | Node.js no Cloud Run | API de negócio e autorização server-side |
| Banco operacional | Cloud Firestore | Fonte de verdade operacional |
| Arquivos | Firebase Storage | Upload e download privados |
| Proteção de cliente | Firebase App Check | Reduzir abuso de clientes não legítimos onde aplicável |
| Processamento assíncrono | Cloud Tasks | Jobs com retry, backoff e controle de execução |
| Eventos | Pub/Sub | Distribuição desacoplada de eventos |
| Agendamentos | Cloud Scheduler | Disparo de rotinas recorrentes |
| Segredos | Secret Manager | Segredos de integração e configuração sensível |
| Analytics | BigQuery | Analytics histórico, agregações e BI |
| Observabilidade | Cloud Logging/Monitoring | Logs, métricas, traces e alertas |
| Infraestrutura | Terraform | Recursos reproduzíveis por ambiente |

Cloud Functions pode ser utilizada para handlers pequenos orientados a eventos, mas não deve duplicar a API ou o worker que já podem ser mantidos no Cloud Run.

### 3.2 Princípios

- Firestore será a fonte de verdade operacional após o cutover.
- BigQuery será destino analítico, não substituto transacional do banco operacional.
- Cloud Tasks será usado para trabalho que exige execução controlada, retry e deduplicação.
- Pub/Sub será usado para eventos que podem ter múltiplos consumidores.
- Processos devem ser idempotentes e tolerar entrega pelo menos uma vez.
- Operações financeiras devem manter trilha imutável de lançamentos e idempotency keys.
- Dados de cada tenant devem ser isolados por autorização no backend e, quando aplicável, por Security Rules.
- Nenhuma consulta do cliente pode determinar o tenant autorizado apenas por um tenantId enviado pelo próprio cliente.

---

# 4. Missões de execução

## MISSÃO 0 — Auditoria técnica completa e mapa de dependências

**Objetivo:** estabelecer a linha de base antes de qualquer mudança.

### Tarefas
1. Mapear todos os arquivos que importam `pg`, criam pools ou executam SQL.
2. Mapear todas as tabelas, views, índices, triggers, funções, procedures, extensões, constraints e políticas RLS.
3. Relacionar cada tabela com o módulo, endpoint, worker, job e tela que a utiliza.
4. Identificar transações multi-entidade, locks, agregações, consultas dinâmicas e relatórios.
5. Identificar dependências de pgvector e registrar dimensão, modelo de embedding, filtros e casos de uso.
6. Inventariar autenticação, hash de senha, sessões, cookies, MFA, recuperação e revogação.
7. Inventariar rate limits, webhooks, armazenamento de arquivos, logs, segredos e backups.
8. Executar a suíte de testes existente e registrar falhas preexistentes.
9. Criar matriz de funcionalidades existentes para impedir regressões.
10. Registrar os riscos, lacunas e decisões arquiteturais que dependem de validação.

### Entregáveis
- `docs/architecture/current-state.md`
- `docs/architecture/postgres-dependency-map.md`
- `docs/architecture/data-inventory.md`
- `docs/security/security-baseline.md`
- `docs/migration/feature-parity-matrix.md`

### Critérios de aceite
- Todo acesso ao PostgreSQL está localizado e classificado.
- Todas as entidades e relações estão documentadas.
- Cada módulo tem testes e comportamento esperado identificados.
- Nenhuma funcionalidade é marcada para remoção sem justificativa e aprovação.
- Nenhuma alteração funcional ou migração de dados foi executada nesta missão.

---

## MISSÃO 1 — Modelo de domínio e desenho Firestore

**Objetivo:** projetar o modelo de documentos sem copiar mecanicamente o esquema relacional.

### Tarefas
1. Converter o inventário SQL em um modelo lógico Firestore.
2. Definir quais dados serão documentos, subcoleções, referências ou projeções de leitura.
3. Definir IDs, timestamps, versionamento de schema e política de exclusão/retention.
4. Projetar consultas reais por caso de uso, não apenas por tabela.
5. Definir índices compostos e campos cuja indexação deve ser desativada.
6. Identificar documentos que poderiam se tornar pontos de contenção por alta frequência de escrita.
7. Definir limites e estratégias de paginação.
8. Definir como serão implementadas relações, exclusões, integridade referencial e consistência.
9. Definir particionamento lógico de dados por tenant.
10. Avaliar custos estimados de leituras, escritas, armazenamento, listeners e indexação.

### Domínios que precisam ser cobertos
- Usuários, perfis, sessões e preferências.
- Tenants, membros, convites, equipes e papéis.
- CRM: leads, contatos, empresas, oportunidades, pipelines e atividades.
- Conversas, mensagens, inbox e canais.
- Agentes, ferramentas, instruções, memória e execuções.
- Automações, versões, execuções, filas e histórico.
- Integrações, tokens, webhooks e sincronizações.
- Planos, assinaturas, direitos, consumo e cobrança.
- Notificações, auditoria, configurações e Control Center.

### Entregáveis
- `docs/architecture/firestore-data-model.md`
- `docs/architecture/firestore-query-catalog.md`
- `docs/architecture/firestore-indexes.md`
- Diagrama de entidades e fluxos.

### Critérios de aceite
- Cada consulta crítica do sistema possui desenho de leitura e escrita.
- Operações que precisam de atomicidade têm estratégia documentada.
- Limites do Firestore e custos estimados foram considerados.
- Não há coleção ou documento global que permita misturar dados de tenants.
- O modelo cobre 100% das funcionalidades existentes na matriz de paridade.

---

## MISSÃO 2 — Fundação Firebase e ambientes

**Objetivo:** preparar desenvolvimento, homologação e produção sem misturar dados ou credenciais.

### Tarefas
1. Criar configuração Firebase Admin SDK no backend com inicialização única.
2. Implementar configuração explícita por ambiente.
3. Separar projetos Firebase/GCP de desenvolvimento, staging e produção.
4. Configurar Firestore Native mode, Storage, Authentication e App Check.
5. Configurar emuladores locais para Auth, Firestore e Storage.
6. Versionar regras, índices, configuração e scripts de deploy.
7. Configurar IAM de menor privilégio para API, workers e tarefas.
8. Configurar Secret Manager para credenciais.
9. Criar Terraform para recursos que devem ser reproduzíveis.
10. Documentar processo de bootstrap e recuperação de ambiente.

### Entregáveis
- Módulo de infraestrutura Firebase.
- `firebase.json` e configuração de emuladores, se compatível com a estrutura atual.
- Regras e índices versionados.
- Terraform e documentação de ambientes.
- Testes de inicialização e health checks.

### Critérios de aceite
- A aplicação inicia no ambiente local sem PostgreSQL quando executada no modo Firebase de teste.
- Nenhuma credencial de produção está no repositório.
- Ambientes não compartilham bancos, buckets ou segredos.
- O CI executa testes com emuladores.
- A aplicação falha de forma segura quando a configuração obrigatória está ausente.

---

## MISSÃO 3 — Camada de persistência e contratos

**Objetivo:** desacoplar o domínio da tecnologia de banco.

### Tarefas
1. Criar interfaces/repositórios por domínio, com contratos explícitos.
2. Extrair SQL dos handlers e módulos de negócio gradualmente.
3. Manter implementação PostgreSQL temporária para compatibilidade.
4. Implementar adaptadores Firestore sem alterar a lógica de negócio além do necessário.
5. Definir erros de domínio independentes do driver.
6. Definir paginação por cursor, transações e operações em lote.
7. Criar testes de contrato para cada repositório.
8. Evitar abstrações genéricas que escondam diferenças essenciais entre SQL e NoSQL.
9. Garantir que nenhuma regra de autorização fique apenas dentro do repositório.
10. Registrar telemetria de chamadas e falhas por adaptador.

### Critérios de aceite
- Módulos de domínio não importam diretamente `pg`.
- Adaptadores SQL e Firestore passam pelos mesmos testes de contrato quando a operação for semanticamente equivalente.
- Não há mudança silenciosa de ordenação, paginação, nulidade ou consistência.
- O adaptador PostgreSQL permanece disponível até o cutover aprovado.

---

## MISSÃO 4 — Identidade, autenticação e autorização

**Objetivo:** migrar identidade para Firebase Authentication e reforçar RBAC.

### Tarefas
1. Mapear o modelo atual de usuários, senhas, sessões, convites e recuperação.
2. Criar fluxo de login Firebase Auth e verificação de ID token no backend.
3. Criar middleware de autenticação e contexto de requisição.
4. Criar autorização centralizada por tenant, membro, papel e recurso.
5. Definir papéis e permissões granulares para proprietário, administrador, gestor, vendedor, operador e leitura.
6. Criar MFA para administradores e oferecer MFA para demais usuários.
7. Criar revogação de sessão e tratamento de contas desativadas.
8. Migrar contas sem expor hashes de senha ou permitir downgrade de segurança.
9. Avaliar compatibilidade do hash atual com o mecanismo de importação do Firebase. Se não for compatível, exigir redefinição segura de senha ou migração assistida; nunca tentar converter hashes por aproximação.
10. Substituir a chave compartilhada do Control Center por identidade administrativa individual, MFA e permissões específicas.
11. Implementar logs de autenticação, mudanças de papel e ações privilegiadas.

### Critérios de aceite
- Todas as rotas privadas verificam identidade no backend.
- O tenant é resolvido a partir de associação verificada, não de parâmetro confiado.
- Usuário não pode elevar o próprio papel nem alterar seu tenant por payload.
- Administradores usam MFA.
- Fluxo de recuperação e revogação foi testado.
- Testes cobrem usuário anônimo, desativado, sem vínculo, papel insuficiente e tenant incorreto.

---

## MISSÃO 5 — Regras Firestore, Storage e isolamento multi-tenant

**Objetivo:** garantir negação por padrão e isolamento verificável.

### Tarefas
1. Escrever regras Firestore com negação por padrão.
2. Escrever regras Storage com negação por padrão.
3. Separar operações de leitura, criação, atualização e exclusão.
4. Validar campos permitidos, tipos, tamanhos e imutabilidade de campos sensíveis.
5. Impedir alteração direta de papel, tenantId, ownerId, status privilegiado e campos de billing.
6. Restringir leitura de documentos privados, segredos e dados de integração.
7. Proteger arquivos por tenant, usuário e finalidade.
8. Criar testes negativos de acesso cruzado entre tenants.
9. Documentar explicitamente que Firebase Admin SDK ignora Security Rules e exige autorização própria no servidor.
10. Revisar IAM das service accounts para impedir acesso amplo desnecessário.

### Critérios de aceite
- Acesso não autenticado é negado.
- Usuário de tenant A não lê nem altera dados de tenant B.
- Usuário não altera seu próprio papel ou vínculo.
- Arquivos não podem ser listados ou baixados sem autorização.
- Testes de regras executam no CI com Firebase Emulator Suite.
- Testes cobrem tentativa de acesso por ID conhecido e consultas em coleções.

---

## MISSÃO 6 — Migração do CRM e módulos operacionais

**Objetivo:** migrar domínios para Firestore mantendo comportamento.

### Ordem sugerida
1. Tenants, membros, equipes e configurações.
2. CRM: leads, contatos, contas, oportunidades, pipelines e atividades.
3. Conversas, inbox, mensagens e notificações.
4. Integrações e estado de sincronização.
5. Automações, versões, execuções e agendamentos.
6. Agentes, ferramentas, memória e histórico.
7. Planos, assinaturas, uso e billing.
8. Auditoria e Control Center.

### Tarefas
- Implementar migração idempotente por lote.
- Preservar IDs sempre que possível ou manter mapa de IDs antigos e novos.
- Preservar timestamps, status, relacionamentos e histórico.
- Validar documentos obrigatórios e campos opcionais.
- Tratar duplicidade, registros órfãos e dados inválidos.
- Criar relatórios de reconciliação por entidade e tenant.
- Não transportar segredos em texto claro.
- Implementar paginação e retomada de lotes interrompidos.
- Registrar origem, versão e resultado de cada lote.

### Critérios de aceite
- Contagem e checksums/controles de integridade reconciliados.
- Nenhum registro é descartado silenciosamente.
- Reexecução do migrador não duplica dados.
- Falhas podem ser retomadas sem corromper lotes já concluídos.
- Fluxos de CRM e operação passam pela suíte de regressão.

---

## MISSÃO 7 — Filas, eventos, automações e agentes

**Objetivo:** processar trabalho assíncrono com confiabilidade e controle.

### Tarefas
1. Classificar cada job como tarefa controlada, evento distribuído ou agendamento.
2. Usar Cloud Tasks para execução com retry, backoff e limite de concorrência.
3. Usar Pub/Sub para eventos com múltiplos consumidores.
4. Usar Cloud Scheduler para rotinas recorrentes.
5. Criar envelope de evento versionado: eventId, type, tenantId, occurredAt, schemaVersion e payload mínimo.
6. Criar deduplicação/idempotência por eventId e chave de negócio.
7. Criar dead-letter handling e ferramentas de replay controlado.
8. Separar identidade de execução de usuário solicitante.
9. Aplicar timeout, limite de memória, concorrência e orçamento por tenant.
10. Criar trilha de execução de agente: solicitação, contexto permitido, ferramenta, argumentos validados, aprovação, resultado e erro.
11. Exigir aprovação humana para ações financeiras, exclusões e operações irreversíveis.
12. Isolar memória e retrieval por tenant e permissões do usuário.
13. Implementar proteção contra prompt injection e tool abuse.

### Critérios de aceite
- Job repetido não duplica efeitos.
- Falha transitória gera retry limitado.
- Falha permanente chega a dead-letter e gera alerta.
- Uma tarefa não executa com tenant diferente do contexto autorizado.
- Agente não invoca ferramenta fora da allowlist.
- Ações críticas exigem autorização/aprovação registrada.

---

## MISSÃO 8 — Segurança de API, webhooks, segredos e arquivos

**Objetivo:** reforçar perímetro e integrações externas.

### Tarefas
1. Aplicar validação de schema em toda entrada.
2. Implementar rate limiting distribuído por IP, usuário, tenant e operação, evitando contador global em documento Firestore sujeito a contenção.
3. Usar proteção de borda/WAF e controles de abuso adequados ao ambiente.
4. Validar assinatura de webhooks, timestamp e janela contra replay.
5. Implementar idempotência em webhooks e callbacks.
6. Rotacionar tokens e limitar escopo de credenciais OAuth.
7. Armazenar segredos no Secret Manager ou solução equivalente, nunca em documentos acessíveis ao cliente.
8. Implementar upload com limite, MIME real, extensão permitida, quarentena e varredura antimalware.
9. Usar URLs temporárias para downloads privados.
10. Redigir tokens, senhas, dados pessoais e payloads sensíveis dos logs.
11. Configurar cabeçalhos de segurança e política CORS restritiva.
12. Revisar confiança em headers de proxy e origem de IP.

### Critérios de aceite
- Webhook inválido, expirado ou repetido é rejeitado/deduplicado.
- Rate limiting funciona entre múltiplas instâncias da API.
- Nenhum segredo aparece em logs ou respostas.
- Upload malicioso é bloqueado ou colocado em quarentena.
- Testes de abuso e validação de entrada passam.

---

## MISSÃO 9 — Analytics, busca vetorial e relatórios

**Objetivo:** preservar inteligência e relatórios sem sobrecarregar o banco operacional.

### Tarefas
1. Migrar embeddings e metadados para Firestore Vector Search somente após validar suporte, dimensões, filtros e qualidade.
2. Manter filtros obrigatórios por tenant e permissões antes de retornar contexto semântico.
3. Definir estratégia de re-embedding quando modelo ou dimensão mudar.
4. Enviar eventos analíticos para BigQuery por pipeline controlado.
5. Criar agregações e dashboards históricos em BigQuery.
6. Não usar BigQuery como fonte de verdade de transações ou estado operacional.
7. Definir retenção, anonimização e exclusão de dados pessoais nos pipelines analíticos.
8. Comparar resultados de busca e relatórios antes/depois.

### Critérios de aceite
- Busca semântica não retorna memória de outro tenant.
- Mudança de modelo de embedding é versionada.
- Dashboards reconciliam com dados operacionais.
- Consultas analíticas não bloqueiam fluxos do CRM.

---

## MISSÃO 10 — Migração de dados, cutover e retirada do PostgreSQL

**Objetivo:** tornar Firestore a única fonte operacional, com rollback comprovado.

### Estratégia
1. Congelar e documentar o esquema de origem.
2. Fazer backup verificável do PostgreSQL.
3. Executar migração inicial por lotes.
4. Executar sincronização incremental temporária usando outbox/eventos com idempotência.
5. Executar reconciliação completa por entidade e tenant.
6. Rodar shadow reads para comparar resultados sem afetar respostas ao usuário.
7. Executar testes de carga e concorrência.
8. Planejar janela de cutover e congelamento de escrita.
9. Aplicar delta final e validar invariantes.
10. Ativar Firestore como fonte de verdade.
11. Monitorar erros, latência, custo e divergências.
12. Manter PostgreSQL somente leitura durante janela de segurança aprovada.
13. Remover o banco antigo apenas após período de estabilidade, backup retido e autorização explícita.

### Condições obrigatórias para cutover
- 100% das entidades críticas reconciliadas.
- Nenhuma divergência crítica sem explicação e aceite.
- Testes de autorização e isolamento aprovados.
- Testes de carga aprovados para picos esperados.
- Backup e restauração testados.
- Rollback ensaiado e documentado.
- Todas as funcionalidades da matriz de paridade aprovadas.
- Aprovação explícita do responsável pelo produto.

### Critérios para declarar PostgreSQL removido
- Nenhuma importação de `pg` no código ativo.
- Nenhum `Pool`, SQL ou função PostgreSQL necessário em runtime.
- Nenhuma variável de ambiente de conexão SQL necessária.
- Nenhum worker ou script de produção depende do banco antigo.
- CI executa testes sem serviço PostgreSQL.
- Documentação e deploy não provisionam PostgreSQL.
- Migrações SQL antigas podem permanecer como histórico, mas não são executadas nem necessárias em runtime.

---

## MISSÃO 11 — Observabilidade, backup, recuperação e conformidade

**Objetivo:** operar com segurança e previsibilidade.

### Tarefas
1. Criar logs estruturados com requestId, tenantId pseudonimizado e actorId apropriado.
2. Configurar métricas de latência, erros, filas, retries e consumo.
3. Configurar alertas de login suspeito, falha de autorização, abuso de API e acesso administrativo.
4. Configurar alertas de custo por projeto e por tenant quando possível.
5. Definir backup e recuperação do Firestore e Storage.
6. Realizar testes de restauração em ambiente isolado.
7. Definir RPO e RTO com responsáveis do produto.
8. Definir retenção de logs, auditoria e dados pessoais.
9. Criar procedimento de resposta a incidente e revogação de credenciais.
10. Documentar responsabilidades e controles relacionados à LGPD.

### Critérios de aceite
- Alertas críticos têm responsável e procedimento de resposta.
- Restauração foi executada e documentada.
- RPO/RTO foram aprovados.
- Logs não expõem dados sensíveis.
- Custos anormais podem ser detectados.

---

## MISSÃO 12 — Testes finais, performance e prontidão de produção

**Objetivo:** comprovar segurança, estabilidade e paridade.

### Matriz mínima de testes
- Unitários e contratos dos repositórios.
- Integração com Firebase Emulator Suite.
- Security Rules de Firestore e Storage.
- Testes multi-tenant negativos.
- Testes de RBAC e MFA.
- Testes de sessão, revogação e recuperação.
- Testes de webhook e replay.
- Testes de idempotência e concorrência.
- Testes de jobs, retry e dead-letter.
- Testes de agentes e ferramentas.
- Testes de carga, latência e custo.
- Testes de backup e restore.
- Testes de regressão de todos os módulos.

### Critérios de aceite
- Nenhuma falha crítica ou alta de segurança sem mitigação aprovada.
- Nenhuma regressão funcional crítica.
- Testes de isolamento entre tenants aprovados.
- SLOs, limites e alertas definidos.
- Runbooks e rollback disponíveis.
- Aprovação formal para produção.

---

# 5. Decisões técnicas que exigem validação antes da implementação

1. **Autenticação:** confirmar se os hashes de senha atuais podem ser importados de forma segura para Firebase Auth. Não presumir compatibilidade entre scrypt atual e Firebase Scrypt.
2. **Multi-tenancy:** decidir entre tenants como subcoleções e coleções raiz com tenantId, conforme consultas, regras e escala. A decisão deve ser baseada em casos de uso.
3. **Rate limiting:** não usar um único documento Firestore como contador de alta frequência. Avaliar Cloud Armor e armazenamento distribuído apropriado, como Memorystore, conforme custo e topologia.
4. **Financeiro/billing:** modelar lançamentos imutáveis, idempotência, reconciliação e trilha de auditoria. Firestore não deve ser tratado como substituto automático de todas as garantias relacionais.
5. **Busca vetorial:** validar disponibilidade de filtros, dimensões, limites, custo e qualidade antes de descontinuar pgvector.
6. **Transações:** identificar operações que hoje dependem de transações SQL envolvendo muitas entidades. Redesenhar para transações Firestore, agregados ou sagas quando necessário.
7. **Analytics:** BigQuery recebe dados analíticos, sem virar uma segunda fonte de verdade operacional.
8. **Custos:** produzir estimativa com volumes reais ou cenários explícitos antes de ativar listeners, consultas amplas ou indexação desnecessária.

---

# 6. Definition of Done global

A modernização só estará concluída quando:

- [ ] Todas as funcionalidades atuais estiverem preservadas e testadas.
- [ ] Firestore for a única fonte operacional de verdade.
- [ ] Firebase Authentication estiver integrado ao backend.
- [ ] Autorização multi-tenant e RBAC estiverem testados.
- [ ] Security Rules e Storage Rules estiverem em negação por padrão.
- [ ] Segredos estiverem fora do repositório e protegidos por IAM.
- [ ] Filas, eventos e jobs forem idempotentes e observáveis.
- [ ] Agentes e ferramentas tiverem limites de autorização e auditoria.
- [ ] Backups e restauração tiverem sido testados.
- [ ] Migração e rollback estiverem documentados.
- [ ] Nenhum caminho ativo de runtime depender de PostgreSQL.
- [ ] Testes unitários, integração, segurança e regressão passarem.
- [ ] Custos, limites, alertas e operação estiverem documentados.
- [ ] O responsável pelo produto aprovar o cutover final.

---

# 7. Prompt mestre para o agente de desenvolvimento

> Você está trabalhando no repositório VANT Platform. Execute o plano `docs/architecture/FIREBASE_MIGRATION_EXECUTION_PLAN.md` em missões sequenciais.
>
> Sua regra é AUDITAR → REUTILIZAR → COMPLETAR/REFORÇAR → CRIAR SOMENTE SE AUSENTE.
>
> Comece exclusivamente pela MISSÃO 0. Não implemente a migração antes de entregar o inventário de dependências, esquema, funcionalidades, riscos e testes atuais.
>
> Em cada missão:
> 1. Leia os arquivos e testes existentes antes de alterar.
> 2. Informe arquivos que serão reutilizados, alterados e criados.
> 3. Faça mudanças pequenas, coesas e reversíveis.
> 4. Preserve APIs e funcionalidades existentes.
> 5. Escreva testes positivos e negativos.
> 6. Execute os testes pertinentes e informe resultados reais.
> 7. Atualize a documentação e a matriz de paridade.
> 8. Abra Pull Request com resumo, riscos, evidências e plano de rollback.
> 9. Pare ao concluir a missão e aguarde revisão antes de iniciar a próxima.
>
> Não altere a branch main diretamente. Não faça deploy, não apague dados, não execute cutover e não remova PostgreSQL sem autorização explícita. Nunca invente resultados de testes. Se encontrar uma incompatibilidade ou decisão arquitetural não resolvida, documente e peça decisão em vez de improvisar.
>
> A migração só pode ser considerada concluída quando todos os critérios globais de aceite deste documento forem comprovados.

## 8. Referências oficiais

- Firebase Authentication: https://firebase.google.com/docs/auth
- Cloud Firestore: https://firebase.google.com/docs/firestore
- Firestore Security Rules: https://firebase.google.com/docs/firestore/security/get-started
- Firebase App Check: https://firebase.google.com/docs/app-check
- Firebase Emulator Suite: https://firebase.google.com/docs/emulator-suite
- Firestore Vector Search: https://firebase.google.com/docs/firestore/vector-search
- Cloud Run: https://cloud.google.com/run/docs
- Cloud Tasks: https://cloud.google.com/tasks/docs
- Pub/Sub: https://cloud.google.com/pubsub/docs
- Secret Manager: https://cloud.google.com/secret-manager/docs
- Terraform Google provider: https://registry.terraform.io/providers/hashicorp/google/latest/docs
