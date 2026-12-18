# Continuidade do Um 0.12.1 — usabilidade

**18 de dezembro de 2026 — publicado na web, no backend/MCP e no APK Android assinado.** Esta rodada parte da 0.12.0 publicada (`e6899cc`) e da continuidade em `6ba9727`, preservando os avanços existentes. Este registro permite continuar sem consultar o prompt privado.

## Canais conferidos

| Canal | Versão efetivamente disponível | Prova |
| --- | --- | --- |
| [Web](https://fabio-ara.github.io/Um/) | 0.12.1, commit limpo `5a0a7f5767b62a7b3c7a9bb2f99412c307efee1b` | [CI](https://github.com/fabio-ara/Um/actions/runs/50217057440), [Pages](https://github.com/fabio-ara/Um/actions/runs/50218235978), identidade servida e jornada hospedada. |
| Backend/MCP `um-api` | 0.12.1, revisão de gerenciamento 39, mesma fonte | Saúde HTTPS, OAuth/PKCE e 85 arquivos de runtime mais o ponto de entrada relidos da função e comparados com a candidata. As outras funções não mudaram. |
| [APK Android](https://github.com/fabio-ara/Um/releases/tag/v0.12.1) | 0.12.1, código 33, mesma fonte e certificado anterior | Atualização sem desinstalar, bytes instalados e cópia pública iguais; escrita nativa e conferência no backend real. |

APK: 4.209.601 bytes; SHA-256 `82d36e2883f3452720e9645a587ae750a99d3afd08fd6748bdf826563727cf88`. Certificado SHA-256 `c8006ea50cd05f74af7fffae44259767f49f132fc8be151fa034c48b22999b0e`. [Recibo da publicação](evidencias/0.12.1/publication.json), [artefato](evidencias/0.12.1/android-artifact.json), [instalação](evidencias/0.12.1/android-installed.json) e [código do backend](evidencias/0.12.1/backend-runtime.json). O commit posterior de documentação registra a entrega; não modifica esses artefatos.

A API de gerenciamento indicava revisão 38 antes da promoção, embora o caminho interno do bundle e a continuidade anterior mencionassem 34. A comparação confirmou os mesmos 85 arquivos de fonte da 0.12.0; nenhum avanço de código hospedado foi substituído.

## Mudanças integradas

Conta permite editar nome, apelido e descrição mesmo em perfil vazio. Comandos com texto têm dimensões naturais; somente ícones isolados ficam quadrados. Exclusão definitiva fica separada, com confirmação e cancelamento. O Acervo sai do cadastro e fica em Estudar → Consultar materiais, preservando Lista, Mapa, Rede e o link antigo.

Meu repertório conserva coleção, Adicionar e perguntas progressivas sem IA. Busca de itens salvos e busca de tipos têm nomes distintos; acentos, plurais e sinônimos encontram música, filme, parentes, animais e lugares. Uma busca desconhecida abre uma lembrança guiada sem transformar a consulta em resposta.

Quem estava lá?, Onde? e Quando? permitem vincular ou corrigir referências sem perder a frase e a seleção. A releitura mostra a fase vinculada. Uma ação Editar reúne correção, mudança, histórico e retirada; ocasiões mantêm participantes independentes. Títulos neutros podem ser alterados sem reescrever o relato. Valores antigos são apresentados pela semântica declarada, preservando palavras literais.

Rascunhos comparam conteúdo, contexto e vínculos com a versão inicial. Abrir e fechar sem mudar não gera rascunho; o descarte é individual e protege pendências e conflitos. Durante o carregamento, campos ficam temporariamente desabilitados para impedir que a interface aceite digitação que ainda não possa guardar. O servidor continua usando recibos e revisão para evitar duplicação e substituição silenciosa.

Não houve migração SQL, reset, importação pessoal, alteração de dados reais ou publicação de curso real. O novo `ficha_title_save` pertence apenas ao aplicativo; não amplia o acesso do MCP. Prévia, finalidade, perfil e autorização por curso continuam controlando a divulgação.

## Executado e conferido

| Jornada | Evidência desta rodada |
| --- | --- |
| Domínio e integração | 348 testes: 346 passaram, zero falhas, duas dispensas de fixtures opcionais. [Contagem](evidencias/0.12.1/domain-tests.json). |
| Navegador local | 33 cenários distintos aprovados, consolidando execuções e repetindo somente os percursos afetados. [Matriz](evidencias/0.12.1/browser-gates.json). Perfis vazios e antigos, busca paginada, troca de conta/perfil, código restrito, conflitos, offline e três formatos anteriores de rascunho. |
| Ocasiões | Música, filme e prato criados pela UI; três ocasiões do prato, seis vínculos, correção com original, mudança, retirada e restauração delimitadas. [Recibo](evidencias/0.12.1/occasions.json). |
| Memória e referências | Duas fases com idade incerta, homônimos distintos, animal com apelido, rotina e visita, pessoa compartilhada, lugares distintos, seleção preservada e relação nos dois sentidos sem inventar o inverso. [Recibo](evidencias/0.12.1/childhood.json). |
| Web publicada | Login normal, primeiro toque, perfil vazio, cadastro, pergunta própria, papel de referência, leitura no servidor e autorização pela tela. [Recibo](evidencias/0.12.1/hosted-web-proof.json). Busca por “músicas” também conferida na web publicada. |
| MCP hospedado | Cliente HTTPS/OAuth real: prévia igual ao contexto, marcadores privados ausentes, métodos privados negados, revogação, invalidação após edição da fonte e repetição com efeito único. [Recibo](evidencias/0.12.1/hosted-mcp-proof.json). |
| Android local | APK debug: teclado e Voltar nativos, geometria de botões com teclado aberto, edição offline, fechamento forçado, retomada, reconexão e recibo único. [Recibo](evidencias/0.12.1/android-local-offline.json). |
| Android publicado | APK release assinado, sem CDP: atualização 0.11.1 → 0.12.1 no emulador disponível, sessão anterior preservada, escrita e salvamento nativos, reinício e exatamente um registro no backend real. [Recibo](evidencias/0.12.1/hosted-android-upgrade.json). |

TypeScript, build web, Deno, compilação Android e CI passaram. A lógica do servidor não mudou após a suíte integral; os últimos ajustes de interface e instrumentação foram conferidos nos percursos correspondentes. As dispensas opcionais são a fixture publicada de demonstração e a fixture destrutiva de Storage, sem alteração desses contratos nesta rodada. As provas hospedadas obrigatórias foram executadas separadamente.

Foram inspecionadas capturas sem legendas explicativas de Conta, Acervo, coleção, ficha e diálogos. Os testes medem rótulos dentro de cada botão e ausência de sobreposição em 320, 360, 390, 768 e 1440 px, com texto/zoom a 200%, além de teclado e toque. [Antes/depois e roteiro curto](usabilidade-0.12.1.md).

## Limites e continuidade

Não houve aceite humano, aparelho físico ou auditoria integral com leitor de tela/TalkBack. A prova MCP usa um cliente real do protocolo, não a interface do ChatGPT. No APK debug, navegação e inspeção usam CDP; digitação, teclado, Voltar e encerramento usam ADB. A prova offline não deve ser atribuída ao APK release hospedado, cuja jornada cobre atualização, sessão, escrita, persistência e reabertura.

O emulador apresentou aviso de System UI sem resposta durante o boot; a prova foi retomada após estabilização, sem reset. Na instrumentação, foi corrigida a espera pelos módulos internos antes de simular perda de rede; a rota física da API já estava removida. O servidor de desenvolvimento agora ignora artefatos de build e worktrees, que antes podiam interromper testes com recarregamentos. Uma espera local de sincronização excedeu o limite durante preparação concorrente; o mesmo percurso passou isoladamente, com rastreamento de falha habilitado. O aviso de tamanho do bundle permanece.

Workers DeepSeek Flash disponíveis pela rota oficial receberam somente código público e casos fictícios, sem contexto herdado, ferramentas ou credenciais. Houve propostas delimitadas e revisão independente por modelo; o coordenador verificou as críticas, integrou e executou as provas. Isso não constitui revisão humana.

Para continuar: `src/web/ficha-view.ts` e `ficha-drafts.ts` concentram interface e comparação dos rascunhos; `repertoire-question-bank.ts` contém o vocabulário extensível; `repertoire-ficha.ts`, `repertoire-display.ts` e `repertoire-collection.ts` mantêm persistência, apresentação e busca autorizada. Consulte `tests/usability.browser.ts`, `tests/usability.test.ts`, o [manual](manual.md) e os [primeiros passos](primeiros-passos.md). A assinatura, os direitos, os recibos e os dados existentes devem permanecer preservados.
