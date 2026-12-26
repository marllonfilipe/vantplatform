# Migração de autenticação para Firebase

O script scripts/migrate-auth-to-firebase.mjs inventaria e provisiona identidades sem apagar password_hash, sessions ou members.

## Segurança

O modo padrão é dry-run. O script registra colisões por e-mail, usuários inválidos e falhas sem registrar senha ou token. Contas com colisões exigem AUTH_COLLISION_POLICY=global-identity-approved para execução real.

## Execução

    npm run auth:migrate:dry-run

Depois da decisão sobre colisões e backup:

    AUTH_MIGRATION_DRY_RUN=false AUTH_COLLISION_POLICY=global-identity-approved npm run auth:migrate

A migração cria placeholders desativados para identidades sem senha. O primeiro login em modo dual pode atualizar a senha legada no Firebase somente em memória e vincular o firebase_uid ao member.

## Reconciliação

Conferir usuários, firebase_uid, contas inativas, colisões, membros sem vínculo, identidades sem membro e falhas. Não remover password_hash nesta missão.
