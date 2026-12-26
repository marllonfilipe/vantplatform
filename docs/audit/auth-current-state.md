# Estado atual da autenticação

A VANT usa POST /api/v1/auth/login com tenantId, e-mail e senha. A senha é validada com scrypt-v1 em src/security.mjs; a sessão é um hash em vant.sessions e o cliente recebe o cookie HTTP-only vant_session.

O mesmo e-mail pode existir em tenants diferentes. O Control Center usa uma chave própria e não deve aceitar sessão de tenant.

A migração Firebase Auth foi preparada com o backend legacy como padrão. Nenhum hash, sessão ou dado original é apagado. A migração real deve gerar um relatório de colisões antes de qualquer ativação.

Inventário conhecido:

- members: tenant, e-mail, papel, active e password_hash;
- sessions: hash da sessão, expiração e auditoria;
- convites, rate limits e auditoria continuam no domínio VANT;
- frontend continua recebendo o mesmo contrato HTTP durante a transição.
