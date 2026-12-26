# Arquitetura Firebase Authentication

Firebase Authentication autentica a identidade global por e-mail. A VANT continua decidindo tenant, papel, active, equipes e permissões no backend.

## Modos

- legacy: comportamento atual, padrão seguro;
- dual: novos logins podem provisionar a identidade Firebase no primeiro login e continuar emitindo o cookie VANT;
- firebase: login usa Firebase Auth e exige firebase_uid vinculado ao membro VANT.

O backend nunca confia somente em custom claims para autorização. A cada requisição, tenant, papel e active continuam vindo do vínculo VANT.

## Identidade multi-tenant

Um e-mail pode pertencer a vários tenants. A mesma identidade Firebase pode ter vários vínculos members, cada um com seu firebase_uid. O tenant recebido no login seleciona o vínculo; nenhuma associação é mesclada sem aprovação.

## Sessão

O contrato externo permanece POST /api/v1/auth/login, cookie HTTP-only vant_session, GET /api/v1/auth/me, logout e gestão de sessões. O ID token Firebase não é enviado ao JavaScript da aplicação nem persistido como sessão VANT.

## Rollback

AUTH_BACKEND=legacy restaura o caminho scrypt-v1 sem apagar contas Firebase. password_hash e sessions só podem ser removidos em mudança separada após reconciliação e aprovação.
