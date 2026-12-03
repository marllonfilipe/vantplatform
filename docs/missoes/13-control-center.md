# Missão 13 · V4NT Control Center

## Identidade administrativa separada

A primeira fatia técnica do Control Center introduz `GET /api/v1/control-center/overview`. O endpoint não utiliza a sessão de uma empresa cliente: exige a credencial operacional `VANT_CONTROL_CENTER_KEY` no cabeçalho `x-vant-control-key`, mantida somente no ambiente de execução. A comparação usa digest e comparação resistente a tempo.

A migration 068 cria a função `vant.control_center_overview()` como `SECURITY DEFINER`, com `search_path` fixo, revoga acesso público e concede execução apenas ao papel interno `vant_app`. O resumo agregado não retorna nomes, e-mails ou registros de clientes; expõe somente contagens de tenants, membros ativos, oportunidades abertas e eventos de auditoria nas últimas 24 horas. Credencial ausente ou incorreta retorna 401, e a rota não aceita sessão de cliente como substituta.


## Catálogo operacional de tenants

`GET /api/v1/control-center/tenants` usa a mesma identidade administrativa e uma função `SECURITY DEFINER` separada. Retorna somente identificador, nome, data de criação, membros ativos e oportunidades abertas por tenant; não expõe credenciais, sessões ou dados de leads. O teste integrado cobre a autenticação e a forma do catálogo.

## Auditoria operacional

`GET /api/v1/control-center/audit?limit=50` lista até 100 eventos agregados da trilha de auditoria, sempre protegidos pela mesma identidade operacional. A função `SECURITY DEFINER` retorna tenant, ação, objeto, request e data, sem e-mail ou credenciais. O limite é restringido no backend para evitar consultas sem controle.

## Usuários por tenant

`GET /api/v1/control-center/tenants/{tenantId}/members` lista usuários administrativos de um tenant usando a mesma credencial operacional. O retorno contém apenas id, nome, e-mail, papel e estado ativo; nunca inclui `password_hash`, sessões ou tokens. O endpoint foi coberto no teste integrado e retorna lista vazia para tenant inexistente.

## Estado e próxima etapa

A fatia está implementada e coberta por `tests/control-center.integration.mjs`. Ela não constitui a missão integral: ainda faltam interface administrativa separada, gestão de tenants, usuários, planos/assinaturas, monitoramento dos módulos, suporte, finanças, permissões granulares e homologação operacional. Próxima etapa independente: adicionar catálogo de tenants e auditoria administrativa sem expor dados no contexto de cliente.
