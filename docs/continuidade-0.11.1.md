# Continuidade do Um 0.11.1 — ficha guiada

A implementação distribuída está em [`ff463277d462fc660406cc51f8d585c1baa6f49e`](https://github.com/fabio-ara/Um/commit/ff463277d462fc660406cc51f8d585c1baa6f49e). A refatoração partiu da 0.10.1 (`8daa091`) e preservou o avanço de documentação `8fe43f4`. O código principal da ficha está em `2047176`; a correção final preserva o campo de busca durante a digitação nativa. Commits posteriores de documentação e instrumentos de teste registram a entrega, sem alterar os artefatos.

## Canais publicados

| Canal | Identidade | Conferência |
| --- | --- | --- |
| Código | `main`, tag `v0.11.1` | [CI](https://github.com/fabio-ara/Um/actions/runs/49663873151) aprovada |
| Web | [Abrir o Um](https://fabio-ara.github.io/Um/) | [Pages](https://github.com/fabio-ara/Um/actions/runs/49664839006), `build-identity.json` com o commit distribuído e `dirty: false` |
| Backend/MCP | `um-api`, revisão 33, produto 0.11.1 | HTTPS real, sessão normal do titular fictício e MCP com OAuth/PKCE |
| Android | [APK 0.11.1](https://github.com/fabio-ara/Um/releases/tag/v0.11.1), código 31 | Assinatura existente, download direto conferido por hash e atualização instalada no emulador |

APK SHA-256: `b6ef291330399c6f20e87589adfd6ac2949c53ae1914779fd583b88de87c3bff`, 4.198.769 bytes. Certificado SHA-256: `c8006ea50cd05f74af7fffae44259767f49f132fc8be151fa034c48b22999b0e`. A 0.11.0 foi publicada antes da conferência nativa detectar perda de letras na busca; a 0.11.1 corrige esse problema. Não houve nova migração entre essas duas versões.

Endpoint MCP: `https://jrfkphuhcseqmratijjr.supabase.co/functions/v1/um-api/mcp`. A prova usou cliente HTTP real com OAuth; não foi uma interação pela interface do ChatGPT. Publicar não transfere automaticamente o histórico desta conversa. Para continuar, forneça este documento e o novo pedido.

## Comportamento integrado

Meu repertório abre a escolha guiada no perfil vazio ou a coleção com Adicionar. N01 passa a verificar esses destinos; U01 conserva nomes visíveis nas ações. Não há IA no preenchimento. A mesma ficha reúne perguntas, respostas independentes, ocasiões, papéis, referências reutilizáveis, épocas literais, originais e histórico. Perguntas próprias têm alcance e versão. O catálogo reaproveita 25 modelos, 33 rotas, 19 variantes e 142 campos, com assuntos adicionais extensíveis por definição.

Entrada, abas, perfil em uso, coleção, filtros, pesquisa, rascunhos anteriores, histórias anotadas, importação privada e direitos permanecem. A fila conserva a intenção e o recibo; conflitos exigem comparação. A busca mantém o campo ativo, inclusive durante composição e digitação rápida no Android.

A preparação escolhe respostas ou ocasiões e uma versão textual. A prévia e o contexto autorizado do MCP coincidem. Guardar uma resposta não concede envio. Fontes privadas e IDs de referência não chegam ao autor; alteração pertinente ou revogação invalida os usos controlados. É possível preparar sem repertório. Veja [manual](manual.md) e [implementação e jornadas](ficha-guiada-0.11.0.md).

## Verificação e revisão dos dados

- 301 testes de domínio/integração aprovados, duas dispensas opcionais preexistentes. O catálogo inteiro passou isoladamente após interferência de um ensaio de bloqueio do coordenador. Não se ocultou uma falha de produto mediante repetição.
- 41 cenários selecionados de navegador, incluindo a nova regressão de digitação/composição. Os dez cenários afetados pelo patch foram conferidos; uma navegação disparada pelo Vite durante criação do checkout foi repetida isoladamente. Não se afirma execução integral da suíte histórica.
- TypeScript, build web, Deno, CI e APK assinado aprovados. Web em 320/360/390/1440 px, teclado, foco, toque, tema escuro e texto a 200%; códigos restritos, conta/perfil, conexão lenta, offline, conflitos e rascunhos foram exercitados.
- Web hospedada: perfil fictício vazio, pergunta, referência com papel, pergunta própria, gravação e leitura do servidor, autorização por curso; depois, busca rápida no patch, nova gravação e preservação da ficha anterior. MCP hospedado: prévia idêntica, marcadores privados ausentes, métodos privados recusados, paginação, replay de efeito único, original preservado e retirada após edição da fonte.
- Android: atualização sobre a instalação e sessão fictícia originadas na 0.10.1, sem limpar dados. Digitação e salvamento por controles nativos, hierarquia nova após reinício e uma única entrada conferida no servidor. A prova offline usa também CDP para navegação/inspeção; teclado, Voltar e encerramento do processo usam ADB.
- Android do zero: APK instalado em um emulador Android 16 separado, no qual o pacote ainda não existia. Login normal, digitação, gravação confirmada, reinício com sessão preservada e uma única entrada no servidor. O usuário secundário do primeiro emulador travou na troca; o emulador separado teve ANR do System UI no primeiro boot e foi reiniciado sem apagar dados. Em 360 × 800, o UIAutomator perdeu temporariamente a subárvore após a edição: Salvar foi acionado por toque nativo sobre a captura observada, e o resultado foi conferido visualmente e no servidor. Após reiniciar o app, a hierarquia voltou. Isso limita a evidência de acessibilidade dinâmica; não equivale a uma auditoria de leitor de tela.
- Sete migrações aditivas foram aplicadas em uma transação, sob `um_ficha_guiada_0110` (`20261215222600`). A transação comparou contagens e hashes de todas as colunas das 93 tabelas anteriores: os 3.126 registros permaneceram iguais. As sete tabelas novas estavam vazias, com RLS e sem leitura anônima. Outros serviços do projeto compartilhado não foram alterados. Não houve reset, dedução de pessoas ou importação pessoal.
- O ensaio isolado aplicou os bytes reais, comprovou reversão transacional e restaurou o backup sintético. A adaptação de dados antigos ocorre ao editar, preservando identidade e original. A atualização não exige recontar experiências nem amplia o executor administrativo de reset.
- Três edições de SELECT DISTINCT e três de compatibilidade foram produzidas, relidas, revisadas e estudadas somente no ambiente local. A composição do conteúdo foi determinística e declarada como simulação; transporte, persistência e autorizações eram reais. Não se afirma autoria por modelo, aprendizagem demonstrada ou publicação de curso real.

Workers DeepSeek 4.1 Flash do provedor oficial receberam código público e casos fictícios, sem contexto pessoal. O coordenador verificou as críticas e integrou as correções. A revisão estática independente não é validação humana de compreensão. Permanecem sem evidência: participantes humanos, aparelho Android físico e auditoria integral por leitor de tela. Permanece o aviso de tamanho do bundle.

Recibo e provas sintéticas: [publicação](evidencias/0.11.1/publicacao.json), [web final](evidencias/0.11.1/web-patch-proof.json), [MCP](evidencias/0.11.1/mcp-proof.json), [curso comparativo](evidencias/0.11.1/cursos-distinct-locais.json), [escolha inicial](evidencias/0.11.1/empty-360.png), [busca](evidencias/0.11.1/search-360.png), [prévia](evidencias/0.11.1/preview-1440.png) e [Android atualizado](evidencias/0.11.1/android-upgrade.png), [offline](evidencias/0.11.1/android-offline.json), [entrada nova](evidencias/0.11.1/android-fresh-entry.png) e [instalação nova](evidencias/0.11.1/android-fresh.json).

## Onde continuar

`src/repertoire-question-bank.ts` define assuntos e perguntas; `src/repertoire-ficha.ts` e as sete migrations implementam persistência e proteção. `src/web/ficha-view.ts` concentra a interface compartilhada por web e Android. `src/web/preparation-excerpt-view.ts` escolhe as fontes e a versão enviada. `src/repertoire-collection.ts`, `course-client.ts` e `offline.ts` preservam coleção, autorização e sincronização. Os adaptadores anteriores ficam restritos à recuperação, histórico e conteúdos compatíveis.

Antes de nova alteração, leia o pedido vigente e esta revisão. Preserve dados, assinatura, consentimentos e recuperação. A autorização desta entrega foi explícita para publicar a refatoração; não concede publicação de cursos particulares ou futuras alterações fora do pedido.
