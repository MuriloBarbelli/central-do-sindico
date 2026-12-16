# Central do Síndico

Sistema próprio do Murilo para gestão das demandas de síndico profissional. Módulo inicial: kanban de demandas com prioridade, SLA, prazo, filtro por condomínio e histórico de cada cartão.

## Como funciona

```
Coletores (Claude + coletor do WhatsApp)  →  Supabase (schema "central")  →  Este app (React)
```

- **Banco:** projeto Supabase `memoria-whatsapp`, schema `central` (separado das tabelas do WhatsApp em `public`).
- **App:** React + Vite + TypeScript + Tailwind. Arrastar cartões com dnd-kit.
- **Segurança:** login pelo Supabase Auth. As regras de acesso (RLS) só liberam o e-mail `murilo@sindicompany.com.br`. A chave do `.env` é a publishable, feita para ficar no navegador.

## Tabelas (schema central)

| Tabela | Para quê |
|---|---|
| `condominios` | Lista de condomínios, apelido curto e cor |
| `demandas` | Cada demanda: prioridade, SLA, prazo, origem, próximo passo, delegado |
| `demanda_eventos` | Histórico do cartão. Mudanças de status, prioridade, prazo e delegação são registradas automaticamente por trigger |
| `criterios` | Regras de classificação (iniciais e aprendidas com as correções) |

Quando você muda prioridade ou prazo no app, ele pergunta "por quê?". A resposta vai para o campo `motivo` do evento e alimenta a revisão dos critérios.

O SQL completo está em `supabase/migrations/`.

## Rodar no seu PC

```bash
npm install
npm run dev
```

Abre em http://localhost:5173.

## Estrutura

```
src/
  lib/supabase.ts     conexão com o banco
  lib/regras.ts       colunas, SLA, prazos, ordenação
  components/
    Login.tsx         tela de entrada
    Quadro.tsx        kanban, indicadores e filtros
    Cartao.tsx        o cartão da demanda
    Detalhe.tsx       painel lateral: edição + histórico
```

## Próximos módulos

Documentos, avisos de vencimento, contratos, banco de dados, dashboards financeiros, checklists.
