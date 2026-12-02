# Missão 12 · Governança corporativa

## Sessões do próprio usuário

Em **Meu perfil → Sessões ativas**, o usuário consulta o início e a expiração das sessões ativas na empresa atual. A própria sessão aparece primeiro. A lista mostra até vinte acessos. Uma confirmação permite encerrar outro acesso individualmente ou encerrar todos os demais, inclusive os que excedem as vinte posições.

A API autenticada oferece `GET /api/v1/auth/sessions`, `DELETE /api/v1/auth/sessions/{id}` e `DELETE /api/v1/auth/sessions/others`. A listagem expõe somente identificador público, datas e indicação de sessão atual. A migration 064 atribui identificadores independentes também às sessões existentes. Cada revogação efetiva gera uma entrada de auditoria na mesma transação. A conferência da sessão no banco a cada requisição impede novos usos após a revogação.

Os testes da fundação verificam dois usuários na mesma empresa, outra empresa, revogação individual e coletiva, repetição, preservação da sessão atual e navegação real pelo perfil. Esta etapa cobre a gestão das próprias sessões. Estrutura multiunidade, políticas corporativas e auditoria de produção permanecem abertas.

## Cadastro de unidades

Em **Gestão → Unidades**, gestores e proprietários cadastram e editam filiais, departamentos e unidades comerciais da empresa. Um nome pode existir em categorias diferentes. Dentro de uma categoria a comparação ignora maiúsculas e minúsculas. Os registros possuem revisão para proteger edições concorrentes.

A API autenticada lista em `GET /api/v1/business-units` com `limit` e `cursor`. O cadastro aceita `POST` com `id` UUID, `name` e `kind` (`branch`, `department` ou `commercial`). Repetir a mesma referência e conteúdo reutiliza o cadastro. Alterações usam `PATCH /api/v1/business-units/{id}` com nome, tipo e revisão. A migration 065 aplica isolamento por empresa; o backend registra criação e atualização na auditoria. Nesta etapa as unidades formam um cadastro próprio. A atribuição de equipes, pipelines, indicadores e restrições por unidade segue em desenvolvimento.

## Equipes por unidade

Em **Gestão → Unidades → Gerenciar equipes**, gestores podem vincular uma equipe disponível ou desvincular uma equipe da unidade. Equipes previamente cadastradas começam sem unidade. O vínculo organiza as equipes e conserva os acessos do CRM já existentes.

O recurso `GET /api/v1/business-units/{unidade}/teams` lista, com paginação, as equipes vinculadas àquela unidade e as que estão disponíveis. O gestor usa `PUT` com corpo vazio ou `DELETE` em `/api/v1/business-units/{unidade}/teams/{equipe}`. Para transferir, desvincule da unidade anterior e depois vincule à nova. Um vínculo concorrente recebe conflito. Cada alteração efetiva gera uma entrada de auditoria com as referências da equipe e da unidade. A chave estrangeira composta garante que ambas pertençam à mesma empresa.

## Funis por unidade

Em **Comercial → Funil de vendas**, gestores podem definir uma unidade responsável por cada funil ou manter a opção **Compartilhado com a empresa**. A migration 067 adiciona o vínculo opcional em `vant.pipelines`; a chave estrangeira composta impede associar um funil a uma unidade de outra empresa. A consulta da API de funis retorna `unit_id`, e a edição de etapas conserva o vínculo quando a unidade não é alterada. A seleção pode ser limpa para tornar o funil compartilhado novamente.

Esta etapa organiza funis e os identifica por unidade. A API `GET /api/v1/business-units/accessible` agora retorna as unidades disponíveis ao usuário: gestores veem todas as unidades da empresa, enquanto os demais perfis veem somente unidades nas quais possuem uma equipe vinculada. O endpoint preserva isolamento por tenant e foi coberto por teste integrado. O CRM também aceita `unit=<UUID>` nas listagens de leads, oportunidades e atividades; o backend valida a associação do membro antes de filtrar os registros. A visão sem filtro permanece consolidada para manter compatibilidade. A aplicação gradual das mesmas regras às leituras e escritas individuais continua como próxima etapa.

## Indicadores por unidade

Gestores visualizam o filtro **Unidade** na Visão geral, Meu desempenho, Próximas tarefas e Atividades recentes. A API `GET /api/v1/dashboard/units` oferece as unidades da empresa somente a perfis de gestão. Os dados do dashboard aceitam `unit=<UUID>`: leads e tarefas são associados à unidade por equipes; oportunidades são associadas pelo funil e, quando o funil é compartilhado, pela equipe. A visão consolidada continua disponível sem o filtro.

Resultados de recomendações não aparecem na visão por unidade enquanto sua origem não carregar uma referência verificável de unidade. Leads, oportunidades ou atividades sem uma associação classificável também não entram nos indicadores filtrados. Esta implementação organiza os indicadores; não substitui as regras de acesso do CRM e não restringe diretamente a consulta de registros por unidade. Próxima etapa: definir e validar autorização de membros por equipe/unidade antes de habilitar isolamento operacional.
