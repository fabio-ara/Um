# Repertório com campos compreensíveis — Um 0.9.4

**Publicado em 10 de dezembro de 2026 na web, no backend/MCP e no Android. O aceite obrigatório de compreensão humana permanece pendente.**

A versão 0.9.3 simplificou o cadastro novo, mas ainda mostrava muitas respostas antigas sob o mesmo rótulo “Seu relato”. Também abria um relato vazio antes do conteúdo já salvo e misturava perguntas gerais do tema à ficha do item. Esse percurso não atendia ao pedido do estudante.

A 0.9.4 usa o significado dos campos de origem para organizar o conteúdo já preenchido. Na comida, aparecem campos como sabor, preparo, pessoas e lugares, reunidos em seções legíveis. Os textos permanecem literais. O cadastro novo continua com os três campos naturais e um Salvar. Não se extrai nome de pessoa de uma narrativa nem se transforma lembrança em fato.

As respostas gerais de um tema passam fisicamente a entradas próprias. Preferências de estudo ficam em Mais opções. O catálogo semântico é persistido em cada fragmento, com mapa recuperável para sua origem. Valores, revisões, histórico e autorizações permanecem nos registros originais. Rascunhos da versão anterior continuam reconhecidos.

| Antes, com dados inventados | Depois, com os mesmos dados inventados |
| --- | --- |
| ![Formulário anterior com rótulos repetidos](repertorio-semantico-evidencias/antes-390.png) | ![Formulário com campos nomeados](repertorio-semantico-evidencias/depois-390.png) |

[Lembranças e significado](repertorio-semantico-evidencias/lembrancas-390.png) · [Pessoas e lugares](repertorio-semantico-evidencias/pessoas-lugares-390.png).

## Verificações realizadas

- 265 testes de domínio e integração aprovados, incluindo os ensaios explícitos de Storage e demonstração.
- 33 casos de navegador do repertório e percurso relacionado aprovados: itens antigos preenchidos, seis cadastros, edições, privacidade, histórico, rascunhos, offline e conflito entre aparelhos. O ensaio de largura cobre 320, 360, 390, 430 e 1.440 px, com fonte ampliada a 200%.
- Backup real restaurado somente em banco isolado, sem API: 85 tabelas, 3.039 registros e 174 chaves estrangeiras conferidos. Valores, histórico, direitos e módulos alheios ficam inalterados; alterações nos mapas canônicos são reconciliadas explicitamente. Repetição e rollback antes e depois do commit foram ensaiados.
- Revisão automatizada independente de migração e autorização; achados pertinentes corrigidos e verificados. Nenhuma captura ou relato real foi enviado ao revisor ou incluído neste relatório.

## Publicação conferida

| Componente | Evidência |
| --- | --- |
| Fonte distribuída | `0a9f1d1d453ac5cd28ba3b850b6c96893cc2a28f`; [PR 40](https://github.com/fabio-ara/Um/pull/40) incorporado em main |
| CI / Pages | [CI 48665216755](https://github.com/fabio-ara/Um/actions/runs/48665216755) e [Pages 48666146940](https://github.com/fabio-ara/Um/actions/runs/48666146940), sucesso no commit exato |
| Web | [Um](https://fabio-ara.github.io/Um/); os 15 arquivos servidos coincidem byte a byte com o artefato da publicação |
| Backend/MCP | `um-api` v28, versão 0.9.4; 76 arquivos recuperados do serviço conferidos com a candidata |
| Android | [APK 0.9.4](https://github.com/fabio-ara/Um/releases/tag/v0.9.4), código 26; assinatura existente; arquivo público, build e instalação com os mesmos bytes |

SHA-256 do APK: `53205318cd194d8f718ffa7409f31fb9b8464977448ebd6d0d46cf0533e7a4b6`.

No navegador publicado, a conta fictícia abriu respostas antigas preenchidas, editou sabor, recuperou a versão anterior no histórico, alterou a resposta geral do tema em seu próprio percurso e preservou uma interpretação pessoal de música. O espaguete foi criado com três campos e um Salvar; reabriu uma única vez, com contexto e lembrança. O percurso completo foi exercitado em desktop; a inspeção adicional mediu 320/360/390/430 px a 200% e reabriu o formulário de três campos em 390 px. [Prova do navegador](repertorio-semantico-evidencias/navegador-publicado.json) · [Formulário do espaguete](repertorio-semantico-evidencias/web-espaguete-390.png) · [Campos antigos nomeados](repertorio-semantico-evidencias/web-edicao-390.png).

No APK release instalado sobre a versão anterior no emulador Android 15, a edição por teclado virtual chegou ao servidor e reapareceu após reiniciar o processo. A fonte do sistema a 200%, foco e rolagem foram inspecionados; a configuração foi restaurada depois. [Prova nativa](repertorio-semantico-evidencias/android-instalado.json) · [Teclado](repertorio-semantico-evidencias/android-teclado.png) · [Fonte ampliada](repertorio-semantico-evidencias/android-fonte-200.png).

O MCP foi exercitado por cliente HTTP real com OAuth/PKCE, sem representar teste na UI Chat/Work: recebeu somente o item explicitamente autorizado; os relatos privados associados ficaram ausentes. Após revogar a autorização, o acesso à preparação foi negado. [Prova MCP](repertorio-semantico-evidencias/mcp.json).

## Preservação e regressões

As duas migrações foram aplicadas numa transação com verificações de preservação antes do commit. A reconciliação final examinou as 85 tabelas e 3.039 linhas originais: **zero divergências de conteúdo, versões, direitos e histórico**. Os 92 fragmentos receberam metadados de significado; uma resposta geral passou fisicamente a entrada própria. O movimento conserva o mapa para a origem. A expiração de um contador temporário de tentativas de acesso foi conferida separadamente pela regra preexistente; não é resposta do estudante. [Migração](repertorio-semantico-evidencias/migracao.json) · [Reconciliação](repertorio-semantico-evidencias/preservacao.json).

**Zero regressões observadas nos testes executados**, sem equivaler a prova de ausência universal de falhas. A suíte local passou 263 casos; os dois ensaios optativos de demonstração e Storage foram executados separadamente e passaram, totalizando 265. Os 33 casos focais de navegador passaram. Uma primeira tentativa móvel falhou antes de carregar o aplicativo, sob carga concorrente; a repetição focal passou sem alterar código nem timeout. As 134 provas de navegador da 0.9.3 são histórico anterior, não uma nova execução integral nesta versão. [Registro dos testes](repertorio-semantico-evidencias/testes.json).

Workers diretos DeepSeek, pela rota disponível `deepseek/deepseek-flash`, colaboraram na nomenclatura do catálogo público e na revisão de SQL/API. A ferramenta identifica a rota direta, mas não atesta separadamente o sufixo comercial V4.1. Não receberam conteúdo pessoal. Os achados foram conferidos pelo coordenador, corrigidos quando procedentes e testados. A conta, o perfil e o cliente OAuth sintéticos de produção foram retirados por identificação exata; nenhum reset foi executado. [Limpeza](repertorio-semantico-evidencias/limpeza.json).

**Limites:** O teste de compreensão com uma pessoa que desconhece o modelo permanece pendente. Testes automatizados e revisão por agente não substituem essa validação. A fonte ampliada e o teclado virtual em emulador não equivalem a um ensaio com aparelho físico ou auditoria integral de leitor de tela.

[Guia de uso](repertorio-natural.md) · [Manual](manual.md) · [Contrato técnico](repertorio-natural-contrato.md).
