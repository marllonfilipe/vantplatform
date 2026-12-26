# Arquitetura de dados Firebase

## Escopo

Esta arquitetura atende às missões 1–3 sem redesenhar funcionalidades. O Firestore será o destino operacional por tenant; o PostgreSQL permanece como origem e caminho compatível durante a transição. IDs, contratos HTTP, regras comerciais e autenticação atual são preservados.

## Princípios

1. Um tenant é a raiz de isolamento: tenants/{tenantId}.
2. Cada registro tenant-owned é um documento em uma subcollection permitida.
3. O ID do documento preserva o identificador PostgreSQL quando for seguro para um caminho Firestore.
4. Referências entre documentos são campos string com o ID original e, quando necessário, também tenantId.
5. Consultas são desenhadas por caso de uso; joins genéricos não são simulados.
6. Escritas que alteram invariantes usam transações; eventos e filas usam idempotência.
7. O backend continua sendo a autoridade de autorização; regras começam negando por padrão.

## Matriz PostgreSQL → Firestore

Todos os caminhos abaixo são relativos a tenants/{tenantId}/.

| Tabela PostgreSQL | Collection Firestore | Observação |
|---|---|---|
| tenants | tenants/{tenantId} | Documento raiz |
| members | members | Usuários do tenant; hash não é exposto |
| teams | teams | Equipes; unitId referencia business_units |
| team_members | team_members | Chave composta determinística |
| invitations | invitations | Convites com expiração |
| sessions | sessions | Hash do token, nunca o token |
| audit | audit | Append-only por createdAt |
| rate_limits | rate_limits | Chave hash e janela |
| business_units | business_units | Unidades do tenant |
| pipelines | pipelines | Funis por unidade |
| stages | stages | Etapas por funil |
| accounts | accounts | Empresas do CRM |
| contacts | contacts | Contatos de conta |
| leads | leads | Status e criação |
| deals | deals | Pipeline e estágio |
| activities | activities | Atividades com vencimento |
| crm_history | crm_history | Histórico append-only |
| lead_files | lead_files | Metadados; bytes entram no Storage na missão 5 |
| lead_score_state | lead_score_state | Estado de pontuação |
| conversations | conversations | Conversas por canal |
| wa_instances | wa_instances | Instâncias WhatsApp |
| wa_messages | wa_messages | ID idempotente do provedor |
| wa_notes | wa_notes | Notas internas |
| wa_outbox | wa_outbox | Fila de saída |
| wa_receipts | wa_receipts | Estado de entrega |
| documents | documents | Documentos de conhecimento |
| document_chunks | document_chunks | Chunks; vetores exigem avaliação |
| core_runs | core_runs | Execuções do Core |
| inference_batches | inference_batches | Lotes e medição |
| meeting_briefs | meeting_briefs | Briefings |
| meeting_minutes | meeting_minutes | Atas e transcrições |
| recommendations | recommendations | Recomendações |
| automation_flows | automation_flows | Definição de fluxo |
| automation_versions | automation_versions | Versões imutáveis |
| automation_starts | automation_starts | Gatilhos |
| automation_attempts | automation_attempts | Tentativas e idempotência |
| jobs | jobs | Jobs agendados |
| notifications | notifications | Notificações por destinatário |
| prospect_targets | prospect_targets | Alvos |
| prospect_profiles | prospect_profiles | Perfil enriquecido |
| prospect_account_sources | prospect_account_sources | Proveniência |
| prospect_people | prospect_people | Decisores |
| prospect_person_history | prospect_person_history | Histórico de decisores |
| prospect_fits | prospect_fits | Aderência ao ICP |
| prospect_briefs | prospect_briefs | Briefings |
| prospect_enrichments | prospect_enrichments | Dados enriquecidos |
| prospect_conversions | prospect_conversions | Conversão para CRM |
| revenue_goals | revenue_goals | Metas de receita |
| billing_plans | billing_plans | Catálogo de planos |
| plan_assignments | plan_assignments | Direitos do tenant |
| subscription_requests | subscription_requests | Solicitações |
| integration_secrets | integration_secrets | Envelope AES-GCM; nunca plaintext |
| smtp_diagnostics | smtp_diagnostics | Diagnósticos SMTP |
| agent_controls | agent_controls | Controles de autonomia |
| agent_control_history | agent_control_history | Histórico append-only |
| agent_proposals | agent_proposals | Propostas autorizáveis |

## Consultas, tipos e invariantes

Os índices iniciais estão em firestore.indexes.json. UUIDs continuam strings e IDs de documentos. timestamptz/date viram Timestamp ou data canônica. JSONB vira mapa/array validado na borda. Valores monetários não usam number binário para cálculos financeiros. pgvector não é copiado automaticamente; a necessidade deve ser validada antes de escolher alternativa. Senhas continuam no mecanismo atual. Segredos continuam cifrados com AAD do tenant/provedor.

## Concorrência e rollback

Transações Firestore cobrem invariantes de um tenant; batches cobrem gravações independentes. A migração futura terá checkpoint por tabela, chave idempotente, log de divergência e reconciliação de contagens, IDs e campos críticos. O rollback mantém PostgreSQL e arquivos de origem intactos até o cutover aprovado.
