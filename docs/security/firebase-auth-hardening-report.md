# Segurança da autenticação Firebase

- Firebase Admin SDK fica somente no backend.
- O cliente não recebe service account, refresh token ou ID token como cookie da aplicação.
- O backend mantém rate limiting, origem, CSP, cookie HTTP-only, SameSite=Strict e Secure em staging/produção.
- A autorização continua verificando tenant, member.active e role no domínio VANT.
- Firebase Auth não substitui RLS, auditoria, sessões ou isolamento de tenant.
- Erros de credenciais são genéricos e não enumeram usuários.
- Contas inativas não autenticam.
- AUTH_BACKEND possui rollback para legacy.
- Colisões de e-mail param a migração real sem política aprovada.

Pendências: executar emulador, testar login dual/firebase, validar revogação e completar a reconciliação antes de remover o legado.
