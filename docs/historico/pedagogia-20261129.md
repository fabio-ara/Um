> Registro histórico. Para o funcionamento atual, consulte o [manual](../manual.md) e o [estado atual](../estado-atual.md). As avaliações abaixo se referem às entregas indicadas, não a cursos futuros.

# Autoria orientada à compreensão — 29/11/2026

O uso real revelou que instruções gerais de clareza não impediam a produção de
resumos com conceitos acumulados e ligações omitidas. A revisão por tela podia
enumerar termos e repetir uma avaliação favorável sem examinar como o texto ensina.
Isso reabre a avaliação da qualidade pedagógica do fluxo; as evidências anteriores
de transporte, autorização e publicação não demonstram a qualidade de cursos futuros.

Os padrões pedagógico e editorial chegaram à revisão 3, com exemplos sintéticos de
aceitação e rejeição, limites para inferências diagnósticas e coleta opcional de
pessoas, lugares e experiências significativas. O critério é preservar as relações
necessárias à compreensão, sem impor uma quantidade fixa de palavras ou conceitos.

O MCP entrega instruções de coleta em `profile_context` e `course_prompt_get`, e
perguntas de revisão em `course_prompt_get`, `course_draft_get` e cada página de
`course_review_read`. Guias são orientações operacionais atuais, identificadas por
versão; o par de prompts efetivamente aplicado permanece no snapshot da edição.
Não há modelo de IA no aplicativo, mudança na interface ou certificação semântica
automática por preenchimento de campos. O autor deve examinar o conteúdo real.

A migração insere somente os dois novos padrões. Preserva os padrões anteriores,
as substituições da conta, os rascunhos, os pareceres e os cursos publicados.
Uma edição nova pode adotar os padrões atuais deliberadamente; a anterior continua
disponível durante a preparação. Respostas opcionais ausentes não são preenchidas
pela IA nem interpretadas automaticamente como recusa.

## Revisão 4: parágrafos e relações explícitas

Uma nova leitura de uso real encontrou condensação também em um exemplo aprovado
no padrão anterior. A revisão 4 organiza os parágrafos pelas etapas do raciocínio
e exige que finalidade, utilidade e dependência sejam explicadas no caso concreto:
o que o estudante pode conhecer, decidir ou fazer com aquela informação.

Os exemplos de dados/informação e de filtro/classificação foram reescritos junto
com a orientação. A regra não exige uma frase por parágrafo, contagem fixa de
palavras ou uma nova tela a cada passo. Frases que desenvolvem a mesma relação
podem permanecer juntas. Dividir um texto em blocos não corrige uma ligação omitida.
O guia `2026-11-29.2` leva essas perguntas às páginas de releitura e à retomada.

A migração da revisão 4 acrescenta dois padrões imutáveis e mantém as revisões
1–3, personalizações e snapshots das edições. Sete testes de integração passaram,
sem skips. Em clone local preenchido, a migração 3→4 preservou personalização,
rascunho, publicação e respostas; recusou duplicação, hash inválido e escrita pelo
papel da aplicação. O cliente MCP HTTP/OAuth confirmou a entrega dos novos guias.
Esses resultados verificam persistência e contrato, não certificam a qualidade de
qualquer texto futuro. A inspeção semântica continua obrigatória.

## Revisões 5–6: progressão e entrega na origem

A leitura das demais telas mostrou que a revisão 4 ainda permitia blocos por tema,
pré-requisitos antecipados e generalizações insuficientes. A revisão 5 reorganizou
os dois textos por entendimentos, dependências, construção do conceito, transferência
e critérios de rejeição. Um ensaio novo em DNS e aumentos percentuais foi rejeitado:
antecipava termos, condensava a notação e continha um erro no feedback.

A revisão 6 calibra esse resultado: coleta pessoal pertence à preparação do perfil,
fora da aula; a estrutura formal vem quando seu problema já é compreensível; operações
e símbolos precedem fórmulas gerais; cada retorno exige conferência literal. As
migrações conservam a revisão intermediária 5 e todos os padrões anteriores. Somente
a revisão 6 é selecionada como padrão pelo servidor. Não há quota de palavras,
frases ou telas, nem remoção de terminologia técnica para aparentar simplicidade.

`course_draft_create` agora entrega automaticamente os dois textos aplicados em
`appliedPrompts`, junto de `productionGuide`. A retomada entrega esse mesmo par em
`draft.prompts`. As instruções MCP deixaram de anunciar uma revisão antiga fixa.
O guia de releitura examina dependências, critério transferível, acréscimos sem
relação, grandezas comparáveis e atividades que não possam ser resolvidas por cópia.

Os metadados ficam fora do recibo imutável. Repetir uma operação exige autorização
atual e recupera os textos salvos, mesmo depois de mudar o padrão da conta. Não
atualiza preparações ou cursos históricos silenciosamente. Nove testes focais e
56 testes determinísticos passaram sem skips. Um cliente MCP HTTP/OAuth real
confirmou criação, replay e retomada. Em clone com respostas, progresso e tentativas,
a migração 4→6 preservou esses dados, personalizações, preparações e publicações.
O backup remoto teve sua tabela de padrões restaurada e migrada em banco isolado.

Essas verificações comprovam entrega e preservação, não obediência infalível do autor
nem aprendizagem garantida. O ensaio rejeitado faz parte da evidência: a segunda
leitura precisa encontrar e corrigir defeitos reais antes da publicação. Mudança de
padrão não certifica novamente o conteúdo de um curso existente.

A prova hospedada no Chat confirmou a revisão 6, mas revelou truncamento do retorno
que incluía o histórico. A leitura específica de cada prompt passou a ser paginada,
com continuação vinculada ao hash inicial, tanto para padrões atuais quanto para
snapshots. Isso limita cada resposta sem cortar o texto nem substituir versões.
Os modos completos existentes permanecem disponíveis. O guia `2026-11-29.4`
ensina a recuperar todas as páginas e distingue hash integral de fragmento entregue.

## Validação anterior da revisão 3

- Tipos, build web e verificação Deno aprovados.
- Sete testes focais aprovados, sem skips: coleta opcional, releitura paginada,
  retomada, recibos, prompts, publicação atômica e preservação dos controles existentes.
- Suíte geral: 104 aprovados, zero falhas, dois testes com ativação explícita.
  Storage real foi executado separadamente e aprovado. O outro depende da antiga
  demonstração de humanidades, removida na limpeza solicitada; não foi recriado
  nem usado como evidência desta alteração.
- Dois testes de navegador Chrome aprovados: questionário com rascunho/retomada e
  percurso com índice, abas, fontes, feedback, revisão, marcação e acesso offline.
- Clone local de base preenchida: atualização revisão 2→3 preservou exatamente
  personalização, rascunho, publicação e respostas. Corpos/hashes canônicos conferidos;
  execução duplicada falhou sem novas linhas; hash incorreto e escrita/exclusão pelo
  papel autenticado foram recusados.
- Cliente MCP HTTP/OAuth real confirmou descoberta e entrega dos novos guias.

Essas provas verificam engenharia e compatibilidade. A qualidade pedagógica deve
ser avaliada no conteúdo salvo, em sua revisão exata; nenhum build ou contagem de
testes substitui esse exame. Evidências de cursos pessoais permanecem privadas.
