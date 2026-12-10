# Contrato do plano de memória e da autoria versionada

> **Estado:** contrato de implementação em andamento, em 9 de dezembro de 2026. O plano está descrito a partir de `src/memory-plan-contract.ts` e `src/memory-plan.ts`; não há declaração de teste, migração, publicação ou eficácia pedagógica.

O plano de memória é um registro autoral do servidor. Ele não é um questionário para o estudante nem um painel obrigatório de revisão. Para preparações novas de concursos marcadas com `memory_planning_required`, a matriz, os objetivos, as fontes e o plano global precisam existir antes da redação das telas. Preparações e edições antigas conservam o contrato com que foram produzidas.

## Ordem anterior às telas

1. Recuperar propósito, cargo, disciplina, escopo, fontes, versões, prompts completos e contexto autorizado.
2. Persistir a matriz do escopo, com item de programa, objetivo observável, bloco, operações, fontes, lacunas, verificação e estado.
3. Persistir fontes e versões, board evidence quando houver, limitações e próximo lote.
4. Detalhar alvos exatos e associações em lotes. Cada alvo aponta à matriz; cada associação aponta a alvos em revisões exatas.
5. Produzir as telas, fazendo `knowledgeIds` apontar aos IDs dos alvos persistidos.
6. Na conclusão, conferir cobertura da matriz, fontes verificadas, ausência de lacunas, alvos presentes nas telas, associações na revisão esperada e conflitos de pista resolvidos.

`requireMemoryPlan` bloqueia a produção quando a preparação exige plano e ele ainda não existe, e exige que os conhecimentos de cada tela estejam entre os alvos persistidos. A conclusão também exige que cada item da matriz tenha ao menos um alvo, que todo alvo apareça em alguma tela e que toda associação ativa corresponda à revisão atual do alvo. Essas são condições de contrato, não uma prova de qualidade do conteúdo.

## Plano global e matriz

`memory_plan_save` aceita um plano da preparação, na revisão esperada. A finalidade deve coincidir com a finalidade da preparação. Identificadores de matriz e de fonte são únicos; toda fonte citada por um item deve existir no plano; todo item de contexto autorizado precisa continuar selecionado na revisão correspondente.

| Campo do plano | Conteúdo e limite |
| --- | --- |
| `purpose` | `contest` ou `personal_integration` |
| `discipline` | Disciplina real do escopo, até 300 caracteres |
| `strategy` | `{id, version}`; a versão é checada contra a finalidade |
| `scope` e `notice` | Recorte efetivamente coberto e origem/versão do escopo |
| `sources` | Até 500 objetos com `id`, título, URL, versão, data de verificação e estado |
| `matrix` | De 1 a 5.000 itens, cada um com objetivo e evidência de verificação |
| `boardEvidence` | Até 500 observações com gabarito final, URL, ano, cargo e comparabilidade |
| `limitations` | Até 100 limites materiais declarados |
| `nextStep` | Próxima ação recuperável na nova conversa |
| `context` | Até 100 pares `{itemId, revision}` do contexto autorizado |

Cada item da matriz contém `programItem`, `objective`, `blockId`, `operations`, `sourceIds`, `status`, `gaps` e `verification`. As operações permitidas são `understand`, `procedure`, `distinguish`, `exact_recall` e `apply`; ao menos uma é obrigatória. O estado autoral é `planned`, `detailed`, `produced` ou `reviewed`. Estado de autoria não é domínio do estudante, e quantidade de telas não fecha cobertura.

## Fontes, versões e detecção de mudança

Cada fonte tem `id`, `title`, `url`, `version`, `verifiedAt` e `state` (`verified` ou `pending`). A URL deve ser válida; a versão pode identificar lei, edição, release, trecho ou consulta. `verified` expressa uma declaração registrada pelo autor; a presença do campo não cria verificação externa.

O lote grava um `sourceSnapshot` com o hash canônico dos objetos de fonte usados pelo alvo. Se a fonte mudar, uma alteração posterior precisa ser registrada como `changeKind: factual`. Em alvo já existente, mudar significado, condições, exceções ou `sourceVersion` também exige `factual`; uma mudança de redação mantém os mesmos `sourceIds`. A alteração factual pode afetar associações e atividades dependentes, que aparecem no recibo para revisão.

Para a matriz final, todas as fontes devem estar em `verified` e todos os `gaps` devem estar vazios. Um `pending` é um estado explícito de trabalho, não uma referência completa por presunção.

## Alvos exatos

O alvo é a unidade que a tela precisa ensinar, não cada palavra nem um agrupamento arbitrário para reduzir uma contagem. Cada registro `MemoryTarget` contém:

| Campo | Função |
| --- | --- |
| `id`, `expectedRevision` | Identidade estável e concorrência |
| `programItemId`, `blockId` | Vínculo à matriz e ao bloco |
| `meaning` | Significado/relação que precisa ser compreendida |
| `exactTarget` | Formulação, valor, operação ou discriminação exata |
| `conditions`, `exceptions` | Hipótese de aplicação e casos que alteram a conclusão |
| `operations`, `sourceIds`, `sourceVersion` | Operações exigidas e base exata |
| `changeKind`, `reason` | Natureza da mudança e motivo legível |
| `supportReason` | Por que o apoio escolhido ajuda aquele alvo |
| `sufficiency` | `usable`, `brief_context`, `detail_missing` ou `self_contained` |
| `context` | Dependências autorizadas por ID e revisão |
| `activityIds`, `status` | Prática vinculada e estado autoral |

Os campos não são cotas. Podem registrar um dado normativo com unidade, condição e exceção, ou uma relação conceitual sem inventar valor ou razão. Ausência de um detalhe permanece `detail_missing`; uma referência reconhecida não se torna `self_contained` sem um exemplo que efetivamente ensine a relação.

## Associações, convenção e regra

Uma associação é apoio autoral, não memória real do estudante. Seus campos são `targetIds`, `targetRevisions`, `cue`, `meaning`, `distinguishingContext`, `nature`, `reason`, `limitations`, `conflictResolution`, `context`, `sourceIds`, `status`, `changeKind` e `screenIds`. `nature` distingue `convention`, `comparison` e `explanation`. O estado vai de `proposed` a `presented` ou `superseded`.

Uma **regra** permanece no alvo: formulação, condições, exceções, unidade e fonte/versão. Um **mnemônico convencional** pode ocupar a associação: sua função é recuperar o alvo, ainda que a pista não explique causalmente a regra. Uma **explicação** precisa preservar a relação que afirma; uma **comparação** precisa explicitar o que difere. Em qualquer caso, a associação não altera a regra, não cria fundamento histórico e não se apresenta como fato biográfico.

O servidor normaliza a pista e o contexto para detectar a mesma combinação associada a conjuntos de alvos diferentes. Nesse caso, as associações envolvidas precisam de `conflictResolution` explícito. Um acerto após a pista não encerra a necessidade de recuperação sem pista reveladora. `memory_plan_record_uses` pagina os cursos e publicações que congelaram a revisão do alvo ou associação. O retorno identifica a edição e orienta `course_get` com `publicationRevision`, que conserva as telas, atividades e feedback por alternativa. Tentativas pessoais continuam sujeitas à autorização separada de evidências de estudo.

## Contexto autorizado e privacidade

`context` contém somente `{itemId, revision}`, nunca uma cópia do relato. O servidor consulta a seleção corrente da preparação e rejeita um item ausente, revogado ou modificado com `CONTEXT_REVOKED`. No salvamento do plano, cada par é conferido; no lote, o contexto do plano é combinado com o contexto do alvo/associação e com o contexto dos alvos ligados, preservando a revisão esperada.

O plano só pode ser lido e escrito pelo autor da preparação. As tarefas de leitura também exigem essa autorização. A ausência de acesso a uma referência não vira lacuna pessoal nem autoriza leitura administrativa. O resumo declara que contagens e registros estão limitados ao contexto atualmente autorizado. Perguntas de banca e URLs pertencem ao escopo autoral, não ao repertório privado do estudante.

O plano não é divulgado no estudo conjunto. Um apoio pode ser apresentado, mas uma associação pessoal continua restrita à sua finalidade; a presença de um nome ou de uma linha privada não autoriza enviar o restante da referência.

## Versão, histórico e paginação de 100

As tarefas são `memory_plan_save`, `memory_plan_get`, `memory_plan_matrix`, `memory_plan_records`, `memory_plan_record_get` e `memory_plan_batch_save`. `memory_plan_get` devolve a revisão e o resumo, mas omite a matriz completa; a resposta orienta a paginar `memory_plan_matrix` a partir de `nextOffset`. No código atual, o campo `complete` dessa resposta é `false` e não deve ser lido como estado de fechamento; a conclusão é conferida pelo caminho de produção/publicação.

`memory_plan_matrix` e `memory_plan_records` aceitam `limit` de 1 a 100, com padrão 50. O cliente deve conservar a mesma revisão e seguir `nextOffset` até receber `null`; paginar não é uma segunda versão do plano. Há uma soma: a matriz vem do corpo do plano, enquanto alvos e associações vêm da tabela de registros; portanto, não se deduz que a paginação de uma lista cobre a outra.

Cada salvamento bem-sucedido incrementa a revisão do plano. Atualizações de alvos e associações também incrementam a revisão do plano, mantendo `plan_revision` nos registros. A revisão anterior de plano e de registro é copiada para tabelas de histórico. `memory_plan_record_get` resolve o registro atual ou uma revisão histórica autorizada. O `expectedRevision` preserva o lote do autor e recusa sobrescrita silenciosa; o `operationId` evita repetir a operação após perda de recibo.

## Método por finalidade, disciplina e objetivo

O contrato aplica uma regra estrita de finalidade: `contest` exige `contest-memory` versão 1, e `personal_integration` exige `contextual-understanding` versão 1. Disciplina e objetivo não são usados para contornar esse vínculo; eles orientam as operações e o desenho dentro da finalidade.

| Dimensão | Decisão documentada | Evidência e limite |
| --- | --- | --- |
| Finalidade | Define o registro autoral e o tipo de plano; não é diagnóstico pessoal | Contrato do plano; não demonstra aprendizagem |
| Disciplina | Ajuda a escolher representações e confusões pertinentes, sem determinar sozinha o método | Política editorial; não há taxa universal por matéria |
| Objetivo | Define `operations`, o alvo exato, a prática, o retorno e o apoio necessário | Matriz e alvos persistidos; a revisão confere correspondência |
| Pista e mnemônico | Podem apoiar a recuperação de um alvo específico | Evidência limitada sobre eficácia de pistas; não valida escala do curso |
| Recuperação posterior | Deve existir sem pista reveladora e com variação pertinente | Não transforma distância de telas em intervalo temporal validado |

Para concurso em programação ou redes, a autoria pode combinar explicação de mecanismo, rastreamento, diagnóstico e discriminação de técnicas. Para conteúdo normativo, preserva valor, unidade, condição e exceção. Para interpretação, exige evidência no texto. Em integração pessoal, o contexto pode ampliar compreensão e reflexão, sem transformar a vida do estudante em gabarito ou perfil psicológico. Essas orientações organizam decisões atuais; não comprovam superioridade pedagógica de uma disciplina ou de uma pessoa.

## Escala de mil alvos não é estimativa de edital

A carga de 1.000 alvos descrita no pacote é um ensaio sintético de engenharia para testar persistência, paginação, revisões, dependências, cobertura e retomada. Ela não estima quantos itens um edital real exige, não representa a memória de um estudante e não mede aprendizagem. A paginação de 100 itens é um limite de transporte, não a quantidade de estudo esperada.

O fechamento deste contrato ainda precisa demonstrar, em execução própria, que a matriz foi salva antes da primeira tela, que os alvos e fontes podem ser recuperados em nova conversa, que a paginação chega ao fim sem perder registros e que a mudança de uma fonte factual alcança apenas os dependentes pertinentes. Esta página preserva esses critérios e não antecipa o resultado.

## Mudanças de escopo e prontidão

A matriz inteira precisa de alvos e fontes verificadas antes da primeira tela. Fontes de associações também são conferidas, inclusive quando não participam de nenhum alvo. Sua alteração exige `changeKind: factual`. Um alvo retirado do escopo permanece no histórico e deve ser salvo explicitamente como `superseded`; não satisfaz cobertura nem é incorporado ao novo pacote. Edições já publicadas conservam seus registros identificados, sujeitos à retirada de autorização.

`plan_revision` registra o lote que gravou o registro. Não precisa ser igual à revisão global após cada lote: a validade é verificada pela matriz, fontes, revisões dos alvos e permissões exatas. Se o plano mudar depois de abrir o rascunho do curso, `course_draft_save` precisa de `refreshInputs: true` antes da nova inspeção. Sem essa atualização, o fechamento rejeita entradas desatualizadas.
