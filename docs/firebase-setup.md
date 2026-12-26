# Fundação Firebase

Esta etapa configura o Firebase sem substituir ainda o PostgreSQL. A aplicação atual usa PostgreSQL em todos os módulos de negócio; o Firebase é inicializado de forma opcional para permitir a migração incremental da persistência.

## Ambientes

| Ambiente | Projeto | Credencial | Emuladores |
|---|---|---|---|
| development | projeto local ou sandbox | ADC do desenvolvedor | Firestore 8080, Storage 9199 |
| staging | projeto Firebase de homologação | identidade de serviço/Workload Identity | não |
| production | projeto Firebase de produção | identidade de serviço com privilégio mínimo | não |

Nunca adicione JSON de service account, chave privada ou token ao repositório. Em produção, prefira identidade anexada ao runtime. O fallback FIREBASE_SERVICE_ACCOUNT_JSON deve vir exclusivamente de Secret Manager.

## Variáveis

Defina FIREBASE_ENABLED=true e FIREBASE_PROJECT_ID no ambiente. Para usar os emuladores, mantenha FIRESTORE_EMULATOR_HOST e FIREBASE_STORAGE_EMULATOR_HOST.

    npm install
    npx firebase emulators:start --only firestore,storage
    npm run test:firebase

A conexão usa Application Default Credentials quando não há JSON explícito. O backend utiliza Firebase Admin SDK; Security Rules não substituem a autorização existente do servidor.

## IAM mínimo

A identidade do runtime deve receber somente os papéis necessários ao ambiente:

- desenvolvimento: acesso ao projeto sandbox;
- homologação/produção: uso do Cloud Firestore e acesso ao bucket privado;
- Secret Manager: somente secretAccessor para os segredos consumidos pelo serviço.

Não conceda Owner ou Editor ao processo da aplicação. A configuração de IAM, projetos e segredos é operacional e deve ser aplicada no ambiente, nunca por credenciais commitadas.

## Validação

Com Firebase habilitado, o servidor executa uma verificação de conectividade no startup. O resultado não altera endpoints nem contratos existentes. Falhas de Firebase impedem o startup somente quando FIREBASE_ENABLED=true ou um endpoint de emulador/projeto foi configurado.

## Rollback

Remova FIREBASE_ENABLED/FIRESTORE_EMULATOR_HOST do ambiente e reinicie o serviço. O caminho PostgreSQL continua disponível durante as missões 1–3. Não apagar banco, volumes, backups ou migrations originais.
