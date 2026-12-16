# Continuidade do Um 0.12.0 — experiência e edição

**16 de dezembro de 2026 — Um 0.12.0 publicado na web, no backend/MCP e no APK Android assinado.** A implementação parte de `4cb129b6ac45901efb8946da8615f1db0a5e6df2`, preservando os avanços posteriores à 0.11.1. Este documento é público e suficiente para continuar sem o pacote privado.

## Canais e identidades conferidos

| Canal | Distribuição efetiva | Conferência |
| --- | --- | --- |
| [Web](https://fabio-ara.github.io/Um/) | `e6899cce956aa30d3b52e9a85f4f03dbfe386147`, árvore limpa | [CI](https://github.com/fabio-ara/Um/actions/runs/49909746107) e [Pages](https://github.com/fabio-ara/Um/actions/runs/49910819801); identidade servida, login normal, coleção existente e ficha em 360/1440 px. |
| Backend/MCP `um-api` | revisão 34, versão 0.12.0; fonte `197b8e0d722650d643e0aeac8d3355192e839585` | Saúde HTTPS e MCP real com OAuth/PKCE. Os 89 arquivos de runtime coincidem byte a byte com `e6899cc`; o último ajuste foi exclusivamente de interface/instrumentação, sem redeploy desnecessário. |
| [APK 0.12.0](https://github.com/fabio-ara/Um/releases/tag/v0.12.0) | código 32, fonte `e6899cc`, assinatura existente | Artefato assinado, cópia pública e bytes instalados conferidos; atualização e primeira instalação em emuladores Android 16/API36, com dados fictícios. |

APK: SHA-256 `d08023bae801d2a4e3d240e4305d236ef31af65274b96654deda18911f84861c`, 4.205.473 bytes. Certificado: `c8006ea50cd05f74af7fffae44259767f49f132fc8be151fa034c48b22999b0e`. O commit posterior de documentação registra os canais; não altera os artefatos distribuídos. [Recibo da publicação](evidencias/0.12.0/publication.json), [artefato Android](evidencias/0.12.0/android-artifact.json) e [igualdade do backend](evidencias/0.12.0/backend-runtime-equivalence.json).

## O que foi integrado

Minha coleção é o destino único de Meu repertório, também no perfil vazio. Adicionar abre famílias compactas e perguntas progressivas; experiência e rotina começam pela pergunta natural. Identificação aparece uma vez, edição ocorre no lugar da resposta, opções secundárias ficam no menu contextual e retiradas distinguem resposta, ocasião e ficha. Busca abre a ocasião correta e Voltar restaura filtro, foco e rolagem.

Listagens e seleção de fontes deixaram de antecipar corpo privado. Referências podem ser conferidas antes de reutilizar; relações manuais, fases e ocasiões conservam papéis, palavras e proveniência. A prévia por curso coincide com o contexto do MCP; não há novo acesso do autor às fichas privadas. Rascunhos antigos, offline, conflitos, originais, importação privada existente e autorização revogável permanecem.

Veja [decisões, medidas e jornadas](experiencia-0.12.0.md), [manual](manual.md) e [primeiros passos](primeiros-passos.md). N01 exige coleção e Adicionar; U01 é seletiva, com nomes visíveis nas decisões e ícones contextuais apenas quando claros. Não há migração SQL, reset ou importação pessoal nesta versão.

## Provas por jornada e limites

| Jornada | Evidência |
| --- | --- |
| Entrada, coleção vazia e cadastro | Web hospedada com login normal, primeiro toque, pergunta própria, referência e papel; leitura de conferência no servidor. [Recibo inicial](evidencias/0.12.0/hosted-web-proof.json), [releitura final](evidencias/0.12.0/hosted-web-final-proof.json). |
| Leitura, edição e retorno | 21 registros antigos preservados, identificação única; edição local, retirada/recuperação, filtro, foco e rolagem. [Antes/depois e medidas](experiencia-0.12.0.md#antes-e-depois). |
| Acesso e recuperação | 43 cenários distintos de navegador selecionados: perfis, códigos, busca paginada, rascunhos antigos, conexão lenta, offline, recibos e conflitos. [Matriz de casos](evidencias/0.12.0/browser-gates.json). Os seis percursos afetados pelo espaçamento final também passaram. |
| Android local | Teclado e Voltar nativos, edição offline, fechamento forçado, retomada, reconexão e recibo com efeito único. [Recibo](evidencias/0.12.0/android-local-offline.json). Inspeção CDP foi usada no APK debug; não é prova de aparelho físico. |
| Android publicado | APK release com backend real: primeira instalação, login, cadastro e gravação única; atualização preserva sessão e dados fictícios. [Instalação nova](evidencias/0.12.0/hosted-android-fresh.json), [jornada de atualização inicial](evidencias/0.12.0/hosted-android-upgrade.json) e [conferência final da atualização](evidencias/0.12.0/android-upgrade-final.json). |
| MCP e consentimento | Transporte HTTPS/OAuth real: prévia exatamente igual ao contexto, ausência dos marcadores privados, métodos privados negados, paginação, edição idempotente, original conservado e retirada do conteúdo derivado. [Recibo](evidencias/0.12.0/hosted-mcp-proof.json). Não foi uma interação pela interface do ChatGPT. |
| Produção, revisão e estudo | Duas edições locais sobre listas e três sobre SELECT DISTINCT, produzidas, relidas, revistas e estudadas com persistência e MCP reais. [Listas](evidencias/0.12.0/cursos-listas-locais.json) e [DISTINCT](evidencias/0.12.0/cursos-distinct-locais.json). Composição determinística declarada; nenhum curso real publicado. |

TypeScript, build web, Deno e CI aprovados. A execução inicial de domínio teve 329 testes: 326 passaram, dois foram dispensados por configuração opcional e um revelou um erro na recuperação de dados antigos. A comparação de revisões de contratos diferentes foi substituída pela comparação dos instantes de retirada; os 17 testes pertinentes passaram após a correção. O apresentador passou em 20 testes. A consolidação corresponde a 330 casos distintos aprovados e duas dispensas opcionais, **não** a uma nova execução integral de 332 testes. A CI final passou após repetir somente o job Android que recebeu HTTP 429 do Maven; a compilação assinada local já havia passado.

As provas usam exclusivamente perfis fictícios vazios, oito e 28 itens, 21 registros antigos e três formatos de rascunho. A interface foi medida e inspecionada em 320, 360, 390, 768 e 1440 px, com teclado, alvos de toque, tema escuro e texto ampliado. O último ajuste mantém 8 px entre ações e 14 px entre grupos; a releitura da web publicada confirmou essas medidas. Capturas são de viewport, sem dicas explicativas sobrepostas.

No Android, o UIAutomator perdeu a árvore de elementos após navegações dinâmicas; os passos correspondentes foram concluídos por toques em posições observadas nas capturas nativas, com leitura posterior no servidor. A árvore voltou após reiniciar. Os emuladores também apresentaram aviso de System UI sem resposta durante o boot. Esses resultados não demonstram funcionamento integral com TalkBack. A prova offline usa APK debug local; a prova release hospedada cobre instalação, sessão, escrita, gravação e reabertura. Não se atribui ao APK público uma prova offline hospedada não realizada. O aviso de tamanho do bundle permanece.

Workers oficiais DeepSeek 4.1 Flash receberam código público e situações inventadas, sem contexto herdado ou ferramentas. Propostas e críticas foram verificadas pelo coordenador, que corrigiu e integrou. Não houve avaliação humana, aparelho físico ou auditoria integral de leitor de tela. A personalização substantiva e a transferência foram verificadas tecnicamente; não medem aprendizagem humana. Nenhuma importação pessoal, reset, migração SQL ou edição de dados reais foi executada nesta entrega.

## Onde continuar

`src/web/ficha-view.ts` concentra a interface compartilhada por web e Android. `src/repertoire-display.ts` apresenta valores por metadados; `src/repertoire-relations.ts` implementa relações manuais sobre as tabelas existentes. `src/repertoire-ficha.ts`, `repertoire-collection.ts`, `repertoire-stories.ts` e `preparations.ts` preservam compatibilidade, privacidade e consentimento. `tests/experience.*`, os testes anteriores atualizados e `scripts/prove-list-courses.ts` documentam o contrato sem depender de material privado.

Uma continuação deve partir do commit distribuído conferido, preservar a assinatura Android, direitos e recibos e respeitar o novo pedido. Publicar software não autoriza publicar cursos particulares nem enviar repertório privado ao MCP.
