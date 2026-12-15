# Continuidade do Um após a simplificação 0.10.1

Estado publicado em 15/12/2026. Este é o ponto de partida para a próxima revisão ou refatoração. A implementação distribuída está no commit [`8daa091dc2dd23775fc3820a5ad407c260faeeb7`](https://github.com/fabio-ara/Um/commit/8daa091dc2dd23775fc3820a5ad407c260faeeb7); commits posteriores de documentação registram a publicação, sem mudar esses artefatos. O pedido da grande refatoração ainda não foi recebido nem executado.

## Canais efetivamente atualizados

| Canal | Identidade e acesso | Conferência |
| --- | --- | --- |
| Código | `main`, implementação `8daa091`; tag `v0.10.1` | [CI do código distribuído](https://github.com/fabio-ara/Um/actions/runs/49633464101) aprovado |
| Web | [Abrir o Um](https://fabio-ara.github.io/Um/), versão 0.10.1 | [Pages](https://github.com/fabio-ara/Um/actions/runs/49634583714) aprovado; `build-identity.json` aponta `8daa091`, `dirty: false` |
| Backend/MCP | `um-api`, revisão hospedada 31, produto 0.10.1 | HTTPS e MCP HTTP/OAuth/PKCE; autenticação existente preservada |
| Android | [Release 0.10.1](https://github.com/fabio-ara/Um/releases/tag/v0.10.1), código 29 | APK assinado com o certificado existente; atualização instalada no emulador Android 16/API 36 |

Endpoint MCP existente: `https://jrfkphuhcseqmratijjr.supabase.co/functions/v1/um-api/mcp`. A conexão continua respeitando conta, perfil, finalidade e autorização; não ganhou acesso às fichas privadas. A conferência foi por cliente HTTP real com OAuth, não pela interface do ChatGPT. O catálogo já responde com a versão 0.10.1. Para retomar o trabalho em outra conversa, forneça o link deste documento e as novas instruções; a publicação não transfere automaticamente o histórico desta conversa.

APK SHA-256: `3ba4f0e01682e57d67b29d044d330175b7d5ce29965b5e8fd2dbc2614d7882cb` (4.182.657 bytes). O download direto do GitHub coincide com o APK instalado. Certificado SHA-256: `c8006ea50cd05f74af7fffae44259767f49f132fc8be151fa034c48b22999b0e`.

## Comportamento integrado

Entrada direta por E-mail/Senha/Entrar, com Criar conta e Usar código. Estudar e Meu repertório substituem o menu intermediário. O repertório abre a escrita e a coleção, com Tudo, Pessoas e personagens e Lugares; ações têm nomes visíveis. A história conserva o original e pode ser aberta pelas referências ligadas a ela. Rascunhos antigos, dados offline, histórico, conflitos, perguntas específicas e importação privada permanecem acessíveis.

A preparação aceita um trecho adaptado e autorizado para aquele curso, com prévia exata e revogação; também aceita seguir sem repertório. A coleção privada não é exposta pelo MCP. U01 deixou de exigir universalmente ícones isolados; N01 exige a área de escrita no primeiro toque. Detalhes e cobertura por jornada: [simplificação 0.10.1](simplificacao-0.10.1.md).

## Evidências e limites

- 281 testes de domínio/integração aprovados, zero falhas; duas dispensas opcionais preexistentes. 59 cenários selecionados de navegador aprovados, além de TypeScript, build web, Android e verificação Deno. Não se afirma execução integral da suíte histórica de navegador.
- Web publicada: entrada normal, primeiro toque em Meu repertório, escrita, confirmação, uma única entrada, leitura pela API e retorno com sessão válida; larguras 360 e 1440 px.
- Backend/MCP hospedado: busca, filtros, paginação, repetição com efeito único, prévia idêntica ao contexto autorizado, ausência de detalhes privados, invalidação após editar a fonte e recusa sem autenticação.
- APK release: atualização sem limpar dados, entrada na conta fictícia, escrita/salvamento por controles nativos, leitura hospedada de uma única entrada e reinício do processo com sessão preservada. A hierarquia após o reinício foi obtida novamente, sem reaproveitar XML antigo.
- Os três cursos comparativos de `SELECT DISTINCT` foram produzidos, revisados e publicados **somente no ambiente local isolado**. Nenhum curso real foi publicado.
- Não houve pacote pessoal aberto, importação pessoal repetida, migration de banco, reset ou alteração de conta real nesta correção. A prova hospedada usa uma conta exclusiva de teste. Não se afirma auditoria de todas as linhas de produção, pois não houve migração nesta versão.
- Sem aceite humano observado, aparelho Android físico ou auditoria integral de leitor de tela. Permanece o aviso preexistente de tamanho do bundle. Não restou falha material conhecida nos gates executados.

Os workers usados na implementação e revisão foram DeepSeek 4.1 Flash do provedor direto, sem contexto herdado e com tarefas de código público e situações fictícias. O coordenador integrou, corrigiu e publicou. A publicação foi autorizada na mensagem posterior à entrega local.

Recibo público, sem credenciais ou dados de conta: [publicação.json](evidencias/0.10.1/publicacao.json). Capturas nativas, exclusivamente sintéticas, inspecionadas visualmente: [entrada 360 px](evidencias/0.10.1/entry-360.png), [repertório 360 px](evidencias/0.10.1/repertoire-360.png), [repertório 1440 px](evidencias/0.10.1/repertoire-1440.png) e [Android após salvar](evidencias/0.10.1/android-published.png).

## Onde continuar no código

`src/web/main.ts`, `auth-view.ts`, `navigation-view.ts`, `natural-repertoire-view.ts`, `story-view.ts`, `preparation-view.ts` e `style.css` concentram o fluxo. `src/repertoire-collection.ts` e os contratos existentes compõem a coleção autorizada; as mutações continuam usando revisões, gerações e recibos. O Android empacota a mesma web com integração nativa. Não há migration nova para a 0.10.1.

Antes de uma mudança seguinte, ler o pedido vigente, as instruções locais e esse estado publicado. Preservar dados, consentimentos, assinatura Android e recuperabilidade. Publicar novas versões somente dentro da autorização correspondente; a publicação da 0.10.1 não autoriza por si só a próxima refatoração.
