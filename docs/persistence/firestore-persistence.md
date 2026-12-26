# Camada de persistência Firestore

## Objetivo

src/persistence.mjs fornece uma fronteira tenant-scoped para a migração gradual. O código existente continua recebendo o objeto SQL durante a transição; módulos migrados podem usar persistence.firestore sem conhecer caminhos absolutos nem acessar outro tenant.

A camada implementa caminhos determinísticos tenants/{tenantId}/{collection}/{id}, allowlist de collections, validação de UUID e segmentos, inclusão e verificação de tenantId, CRUD, consultas com filtros/ordenação/paginação, batches, transações, timestamps e preservação explícita dos IDs existentes.

O Admin SDK ignora Security Rules. Por isso, a validação de tenant nesta camada é obrigatória e deve continuar acompanhada da autorização do módulo e da sessão atual.

## Contrato de adoção

Um módulo pode receber o objeto já criado pelo servidor:

    export async function readLeads({ persistence, tenant }) {
      return persistence.firestore.list(tenant, 'leads', {
        where: [['status', '==', 'open']],
        orderBy: [['createdAt', 'desc']],
        limit: 30
      });
    }

A adoção deve preservar formato de resposta e códigos HTTP, filtros, ordenação, cursor, regras comerciais, autorização, tratamento de conflitos, idempotência, IDs, datas, dinheiro e relacionamentos.

## Decisões de consistência

- Use runTransaction para saldo, franquia, sessão e concorrência.
- Use batch para gravações independentes de até 500 documentos.
- Use uma chave de idempotência para webhooks, jobs e eventos.
- Armazene valores monetários em centavos inteiros ou decimal como string.
- Armazene datas como Timestamp Firestore e converta para ISO somente na borda HTTP.
- Não mova senhas para o Firestore sem desenho de autenticação aprovado.
- Não coloque segredos de integrações em documentos não criptografados.

## Limites conhecidos

A camada não interpreta SQL nem converte automaticamente joins, agregações ou locks. Uma tradução genérica esconderia diferenças de consistência e poderia alterar resultados. Cada módulo deve ser adaptado com testes de contrato e reconciliação na missão de migração.

O PostgreSQL somente poderá ser retirado na missão de cutover, após testes e autorização explícita.
