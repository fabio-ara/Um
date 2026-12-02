# Consolidação do Um 0.5.0

Registro atualizado em 2 de dezembro de 2026. A web e o backend estão publicados; o fechamento do Marco A permanece em execução. Este documento distingue os resultados observados das verificações ainda abertas.

## 1. Resultado e como começar

Abra o [Um](https://fabio-ara.github.io/Um/). Na entrada, **Meus estudos, repertório e preparações** permite consultar respostas e solicitar uma preparação antes de existir curso publicado. O repertório é facultativo. A preparação para concurso e a integração pessoal são finalidades distintas.

O estudante responde no Um. Depois, pede a continuação da autoria em uma conversa com a integração Um autorizada. A conversa recupera a preparação e o contexto permitido. Não há agente produzindo conteúdo depois que a conversa termina, nem conta ChatGPT obrigatória para estudar.

O [APK 0.5.0](https://github.com/fabio-ara/Um/releases/tag/v0.5.0) foi publicado, obtido por HTTP, conferido e instalado. A atualização 0.5.1 corrige a retomada de acesso revogado e completa a exportação de discursivas; a validação e distribuição dessa correção estão em andamento. Marco B não usa respostas fictícias do titular.

## 2. O que mudou

A preparação passa a existir antes do curso. O repertório conserva respostas independentes e sua procedência; reconhecimento de um nome, lembrança, interesse e conhecimento demonstrado têm significados diferentes. O estudante controla quais referências podem sair para a autoria de cada estudo.

Os cursos conservam edições pessoais com progresso próprio. Uma correção editorial pequena preserva o percurso; uma nova edição didática começa sem progresso herdado. A revisão usa variantes preparadas e distância em telas efetivamente percorridas, com parâmetros identificados. A associação de estudo conjunto compartilha posição em blocos compatíveis, sem obrigar participantes a avançar juntos ou revelar suas respostas.

As discursivas começam desligadas. Reflexão não recebe gabarito; avaliação posterior exige rubrica, evidências presentes na resposta, limites e possibilidade de revisão. O estudo continua enquanto uma avaliação estiver pendente.

Os guias foram atualizados: [manual](manual.md), [primeiros passos](primeiros-passos.md), [estudar](estudar.md), [preparação de cursos](preparar-cursos.md), [perfis e questionários](perfis-questionarios.md), [pedagogia](pedagogia-compreensao.md) e [dados](dados.md). A regra de manter documentação e implementação coerentes permanece no manual.

A [revisão de literatura](revisao-de-literatura.md), a [bibliografia legível](referencias.md), o [BibTeX](referencias.bib) e a [rastreabilidade pedagógica](rastreabilidade-pedagogica.md) incorporam a pesquisa do pacote e a base consultada no AraLearn. O AraLearn não foi alterado. Integração pessoal, distância em telas e estudo conjunto são decisões de desenho do Um; as referências não demonstram sua eficácia específica.

## 3. Dados e reinício

O reset anterior, concluído em 29 de novembro, não foi repetido. Respostas posteriores ao corte, autenticação e dados dos outros produtos permanecem protegidos. A atualização foi precedida por cópia privada, restauração isolada e ensaio das migrações.

O ciclo hospedado utilizou um perfil explicitamente sintético e delimitado, no backend canônico. Não foi um banco separado de produção. Nenhuma resposta de pessoa real foi enviada aos workers. Os objetos do primeiro ciclo sintético foram removidos e os dados reais conferidos por assinatura antes/depois. Um segundo ensaio de estudo conjunto permanece delimitado por manifesto e será removido ao concluir a prova; ele não autoriza limpar qualquer outro perfil.

O [registro operacional](governanca-operacional.md) identifica o responsável e o canal informados pelo titular, os fornecedores efetivamente usados, retenção e limites. Testes não certificam conformidade jurídica. Cópias externas e aparelhos que nunca reconectam não são declarados apagados pelo servidor.

## 4. Testes e conteúdo

A suíte de integração anterior registrou 145 testes: 143 aprovados e duas provas condicionadas executadas separadamente com sucesso. As famílias afetadas por correções posteriores foram repetidas. A matriz final de 94 cenários ainda está sendo consolidada; esses números não significam aprovação automática de cada cenário.

O navegador real verificou fila offline, recibos perdidos, isolamento, cache parcial, largura de 320 a 480 CSS px e desktop, texto longo, feedback, fontes e fonte ampliada. Três sessões sintéticas demonstraram entrada tardia, avanço independente, reabertura e saída do grupo. Dois padrões distintos de erro produziram novas edições pessoais com explicações diferentes e blocos compatíveis. Cinco casos discursivos contrastam resposta informal correta, formal incorreta, parcial, ambígua e vazia.

Na regressão combinada de repertório, editar uma resposta existente e salvar outra offline revelou perda da segunda após sincronizar. A correção distingue mudança local confirmada por recibo de revogação externa. Os testes incluem perda de resposta HTTP, claim ainda ativo em outra aba, dependência entre referências e revogação posterior. A correção passou em 15 testes de navegador e foi publicada na web em a853809; a identidade servida foi conferida.

O ChatGPT real retomou a preparação em outra conversa, recuperou os prompts, produziu quatro telas sintéticas, releu o conteúdo salvo, corrigiu uma ambiguidade, reabriu a revisão alterada, registrou parecer e publicou. O conteúdo foi lido independentemente pelo cliente MCP do Work, aberto na web e estudado no APK instalado. No Android, a resposta offline sobreviveu ao encerramento do aplicativo; depois da reconexão, a fila ficou sem pendências e o servidor registrou quatro telas percorridas. TalkBack foi ativado e sua árvore acessível inspecionada; não houve avaliação humana da locução. Não se afirma homologação em aparelho físico.

Os pilotos locais de Informática da CETESB — Analista de TI, Sistemas (Q), Anexo III — têm 79 e 81 telas, em nove assuntos. A revisão anterior encontrou 22 impedimentos; a revisão corrigida foi relida e publicada somente no ambiente sintético. Um assunto de Português e a integração pessoal também receberam revisão. Quantidade de telas, testes ou hashes não demonstra aprendizagem.

A importação oficial de anexo não foi repetida neste host: o instrumento de navegador rejeitou o caminho local permitido para upload. A fonte do ciclo hospedado entrou como texto original sintético. Não houve desvio do controle por outro mecanismo de navegador. Capturas foram inspecionadas pelo retorno nativo; no Android, os bytes foram obtidos diretamente pelo ADB.

## 5. Identidade da publicação e pendências

| Componente | Identidade observada |
| --- | --- |
| Web | `69695ff8b7f9f5b4b581aa5f44116a1005ab8bcd`, Pages `46829377600`; identidade servida conferida. |
| API | `um-api` v15, fonte `e6780eacdfc6a997cd593e6c9f2ddfd8d693f56e`, versão 0.5.0. |
| Migrações | Bundle `um_consolidation_050`, 34 migrações aplicadas atomicamente. |
| MCP | Uma integração canônica observada; runtime `UM-20261201-consolidation-v2.1`, 127 tarefas; contrato `um-course/2`. |
| Android ensaiado | Release pública 0.5.0, versionCode 12, assinatura existente; hash e instalação do arquivo público conferidos. |
| Coordenação | Host `gpt-6-astra`, esforço `ultra`. |
| Workers | Catálogo `deepseek/deepseek-flash`, DeepSeek V4.1 Flash; tarefas e esforços registrados no checkpoint privado, sem atribuição fictícia. |
| Chat de autoria | GPT-6, configuração Pro 5/5 observada na conversa de retomada. A conversa inicial estava em Latest/Medium; não se atribui a ela uma identidade não confirmada. |

Continuam abertos: publicação e conferência da correção 0.5.1, limpeza exata dos objetos do ensaio adicional de estudo conjunto e fechamento da matriz. O checkpoint privado desta mesma entrega fica em `Um_private/execucoes/consolidacao-20261201/`. Não foi criada nova campanha de reset.

## 6. Minha avaliação geral

A avaliação final ainda não foi atribuída. Nenhuma dimensão recebe **Boa base** enquanto seus comportamentos obrigatórios e as provas da camada pertinente estiverem pendentes. O resultado não usa média entre dimensões. A avaliação pessoal de familiaridade e utilidade continua pertencendo ao estudante, após uso real.

| Dimensão | Situação neste registro |
| --- | --- |
| D01 — Base existente, escopo e compatibilidade | Migração e preservação verificadas; fechamento integrado em curso. |
| D02 — Simplicidade e clareza da interface | Jornadas exercitadas; matriz final em conferência. |
| D03 — Navegação, abas e geometria | Provas de navegador e APK registradas; conferência da distribuição final pendente. |
| D04 — Conteúdo renderizado e acessibilidade | Inspeção visual e árvore acessível; limites assistivos declarados acima. |
| D05 — Personalização e qualidade das explicações | Pilotos sintéticos revistos; não substituem apreciação ou aprendizagem real. |
| D06 — Atividades, memorização e feedback | Objetivas, rubricas e retomadas verificadas; matriz final em conferência. |
| D07 — Progresso, edições e estudo conjunto | Provas com três participantes e duas reelaborações; cenários finais em execução. |
| D08 — Perfil, integração e memória | Correção da fila offline publicada na web; distribuição Android pendente. |
| D09 — Acesso, privacidade e governança | Controles e limites registrados; não equivale a certificação jurídica. |
| D10 — MCP, prompts e continuidade | Ciclo real Chat e leitura Work executados; anexo não repetido. |
| D11 — Produção integral, inspeção e publicação | Ciclo hospedado executado; APK final ainda não distribuído. |
| D12 — Verificação integrada e entrega identificável | Documentação pública em atualização e fechamento da matriz pendente. |
