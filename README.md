# Um

Preparação e estudo de disciplinas de concursos públicos, com cursos integrais
por perfil. Autoria pelo assistente/MCP; estudo no mesmo aplicativo web/Android.
A candidata local **0.3.0** preserva os estudos anteriores de Humanidades.

[Abrir o Um](https://fabio-ara.github.io/Um/) · [APK e releases](https://github.com/fabio-ara/Um/releases)

Esta revisão ainda não foi distribuída nos links acima. Para experimentar a
evolução, use o ambiente local abaixo e consulte o
[relatório de implementação rigorosa v3](docs/aceite-v3/RELATORIO_FINAL_MODELO.md),
com os artefatos identificados, a matriz dos 79 requisitos e os aceites pendentes.

Entre com conta e selecione um perfil, ou use **Usar código de acesso** para
estudar somente os cursos e questionários compartilhados. O estudante por código
não precisa criar conta ou contratar IA. A conta pode manter vários perfis.

A instalação publicada anterior usa o conector MCP neste endereço:
`https://jrfkphuhcseqmratijjr.supabase.co/functions/v1/um-api/mcp`.
O catálogo novo foi comprovado em Chat e Work por uma integração temporária de
teste local. A implantação no endpoint canônico permanece pendente. Veja o [contrato novo](docs/cursos-mcp.md)
e a [jornada anterior](docs/autoria-mcp.md).
O aplicativo não exige assinatura de IA para ler o material preparado.

Para desenvolvimento local, com Node 24.14+ e Docker:

```sh
npm ci
npm run local:setup
docker compose up -d
npm run db:migrate
npm run dev
```

Em outro terminal, `npm run web`. A interface usa `http://127.0.0.1:4419` e a API
`http://127.0.0.1:4417`. O ambiente é exclusivo do Um. Credenciais geradas, arquivos
locais e worktrees ficam ignorados pelo Git. Não use os valores locais em produção.

Validações focais são selecionadas por arquivo, por exemplo:

```sh
npm run check
npx tsx --env-file-if-exists=.env --test tests/authoring.integration.test.ts
npx playwright test tests/offline.browser.ts
```

As provas de integração usam PostgreSQL e GoTrue reais locais. A prova offline usa
IndexedDB no Chrome. Os serviços remotos e o cliente ChatGPT exigem evidências
próprias. [Estado da entrega](STATUS.md).

Extração, padrões de transação/HTTP e utilidades reaproveitam AraRead; tokens e
ícones reaproveitam AraLearn; o contrato de anexos considera AraHub. Todos sob MIT,
Copyright © 2026 Fabio Ara. Os produtos de origem permanecem independentes.
