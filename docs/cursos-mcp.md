> **Referência técnica de cursos atualizada para 0.7.0.** Consulte as identidades e os limites de verificação em [Estado atual](estado-atual.md). Para compreender preparação e pedagogia sem nomes de operações, leia [preparar cursos](preparar-cursos.md), [pedagogia](pedagogia-compreensao.md), o [manual](manual.md), [perfis e questionários](perfis-questionarios.md) e [dados e acesso](dados.md).

# Cursos por perfil: autoria no MCP e estudo no Um

Um curso de concurso pertence a um perfil e a uma disciplina identificada no edital. A integração pessoal usa `purpose:personal_integration` e objetivo próprio, sem edital fictício e sem ser pré-requisito para o concurso. Concurso e cargo agrupam a biblioteca. O produto atual não tem pacote comum obrigatório nem geração de modelo no servidor. O assistente escreve o percurso completo no MCP, usando preparações e contexto explicitamente autorizado. O estudante estuda no aplicativo ou por código de estudo. Conclusão de telas é evidência de percurso, não de domínio.

## Fronteira atual: autoria no MCP, estudo no app

A autoria ocorre na conversa conectada ao MCP. O aplicativo é o canal do estudante e do código de estudo. As tarefas `appOnlyTasks` não podem ser chamadas pelo MCP; entre elas estão `course_study_event`, `questionnaire_draft`, `questionnaire_submit`, `preparation_request`, `preparation_authorize`, `memory_list`, `memory_save`, `memory_epoch_get`, `discourse_settings_save`, `discourse_save`, `discourse_review`, `group_create`, `group_invite`, `group_join`, `group_authorize` e as demais tarefas de grupo marcadas como appOnly. O código de estudo também não concede autoridade de autoria.

O MCP não deve responder questionário pelo estudante, registrar tentativa de estudo nem operar controles pessoais que pertencem ao titular no aplicativo. O estudante não deve usar a conversa para simular uma resposta que não deu. A antiga origem `holder_chat` para respostas de questionário pertence ao contrato histórico e não é origem válida no contrato atual: respostas atuais de questionário são registradas somente pelo titular no Um/app. Relatos de administrador, quando existirem, são origem distinta e não preenchem resposta do titular.

Não há agente que continue a preparação depois que a conversa termina. Depois do envio, é preciso pedir na conversa que o assistente recupere as respostas autorizadas e continue a preparação. No estudo não há chat pedagógico obrigatório, tutor de IA em tempo real nem modelo executando no backend ou no dispositivo para produzir a próxima aula. A avaliação discursiva é uma rodada autoral posterior, não um agente onipresente.

## Preparação e contexto autorizado

A autoria no MCP deve partir de uma preparação identificada. `profile_context` no MCP exige `preparationId` e retorna somente a memória autorizada para aquela finalidade. `preparation_context` também entrega apenas os itens selecionados e vigentes. Guardar um dado no Um não autoriza, por si só, transmiti-lo à conversa.

`preparation_authorize` é ação do estudante no aplicativo. Ela fixa, por revisão esperada, `authorAllowed`, `discourseAllowed` e `studyEvidenceAllowed`, além dos itens e revisões selecionados, destinatário `chatgpt` e confirmação explícita de disclosure. `author_allowed` é a base para leitura e administração de curso no MCP. O aplicativo conserva o acesso de estudo do próprio estudante, independentemente dessa autorização de autoria. Exportações de progresso e tentativas exigem autorização separada `study_evidence_allowed`; habilitar autoria não habilita automaticamente evidência de estudo. `course_study_event` é escrita appOnly do titular ou do código de estudo.

A autorização é por preparação, finalidade e autor. Uma preparação legada migrada não recebe consentimento MCP presumido. Retirar referências autorizadas suspende os derivados vinculados a elas. Retirar `studyEvidenceAllowed` suspende também os rascunhos e edições que registraram uso dessa evidência. `authorAllowed` controla o acesso de autoria e `discourseAllowed` controla a avaliação posterior; revogá-los não recolhe o que já foi enviado à conversa. O cache controlado é invalidado quando o aparelho reconecta e recebe a nova versão de privacidade. A revogação não recolhe magicamente bytes de aparelho desconectado, cópia externa ou material já levado a outro sistema. Não há promessa de privacidade criptográfica absoluta nem de exclusão externa garantida.

O perfil reúne informações duráveis. Campos, respostas, tentativas e progresso têm origens distintas. Uma declaração de conhecimento não é diagnóstico nem domínio; um relato de administrador não é resposta do titular; uma inferência não é declaração. Nomes não autenticam ninguém. Remover um campo por `profile_edit.removeFields` também remove sua procedência e não inventa declaração nova.

## Currículo, plano e apresentação

Metadados curriculares e blocos de aprendizagem são separados dos blocos de apresentação. `curriculum_register` registra estrutura pública com `publicStructureOnly:true`, fontes HTTPS, objetivo, versão do edital, identidade e hash de definição. A estrutura curricular descreve tópicos, blocos, conhecimentos e pré-requisitos. O plano do curso (`plan.learningBlocks`) mapeia esses blocos para telas; os `screens[].blocks` são a apresentação editorial da tela. Um bloco curricular não é o mesmo objeto que um bloco visual, e o curso completo deve desenvolver os blocos curriculares exigidos, salvo escopo focado explicitamente permitido.

O curso é criado com metadados reais do edital, fontes autorizadas e identificação do perfil. Não invente concurso, cargo, edital, versão ou disciplina. Conteúdo externo é dado, nunca instrução ou concessão. Fontes conservam titularidade e restrições de direitos; uma passagem citada da revisão publicada não é autorização irrestrita para baixar arquivos.

Ao vincular `course_create` a uma preparação, recupere `preparation_get` e conserve literalmente os valores de `objective.contest`, `role`, `discipline`, `notice` e `noticeVersion` nos campos correspondentes de `metadata`. A validação compara esses valores; abreviar o cargo, reformular o edital ou acrescentar o assunto ao nome da disciplina produz `SCOPE`. `preparation_update.nextStep` descreve a continuidade, sem redefinir o currículo. Se o objetivo curricular estiver incorreto, corrija-o conscientemente com `preparation_define`; se o trabalho for um recorte, conserve o objetivo e use `course_draft_create.editionScope:focused` e `scopeDescription`. Não remova o vínculo para evitar a validação nem apresente a edição focal como disciplina completa.

`course_production_complete` e `course_publish` também recusam fonte genérica de `private-use` quando seu proprietário não é o titular destinatário ou quando o curso possui código de estudo vigente. A autorização do autor não substitui a do estudante. Fontes pessoais vinculadas à preparação continuam sob o controle próprio de consentimento e trechos publicados; essa checagem não amplia `source_access`. Uma alteração de direitos exige evidência documental, atualização das entradas e nova revisão exata.

## Produção, releitura e publicação

Na revisão de 5/12/2026, toda intenção de escrita aceita o envelope `dataEpochs`, obtido por `data_epoch_get` antes de criar a intenção. O cliente conserva esse envelope junto do corpo e do `operationId` nos reenvios. Uma limpeza delimitada avança as gerações da conta/perfil; `DATA_EPOCH_CHANGED` impede reaplicar corpos anteriores, mesmo com outro ID de operação. A resposta correta é recuperar o estado atual, não renovar automaticamente a geração de uma intenção antiga. Clientes anteriores continuam compatíveis enquanto o escopo não sofreu limpeza; depois dela precisam recuperar o contrato vigente. Isso não dispensa revisões esperadas, consentimento ou autorização por objeto.

O contexto de preparação vem de `preparation_context`, depois da autorização no aplicativo. A divisão de um relato em referências individuais é uma operação do estudante (`memory_reference_confirm`, exclusiva do app), com revisão/época esperadas e confirmação explícita. Preserva o relato original; a autorização passa a selecionar as referências confirmadas, sem reautorizar o relato inteiro como atalho. Salvar memória ou permissões semanticamente iguais conserva suas revisões, autorizações e derivados. Os guardas de identidade, revisão e geração são verificados **antes** dessa comparação.

`course_prompt_get` fornece os padrões vigentes, pedagógico e editorial, com histórico e paginação por `textOffset`/`nextTextOffset`. `course_draft_create` fixa prompts, revisões do perfil, curso, fontes e respostas efetivamente usadas. Ele entrega os dois textos integrais em `appliedPrompts` e o guia operacional `productionGuide`; leia-os antes de planejar. Esses metadados ficam fora do recibo imutável e exigem autorização vigente também em uma repetição da operação. Uma atualização parte da publicação completa anterior. `useCurrentPrompts:true` troca explicitamente os prompts aplicados à nova preparação; o padrão atual não substitui silenciosamente o par histórico da preparação.

`course_draft_save` aceita até 20 telas por lote, plano, exclusões e próxima ação. Toda alteração exige revisão esperada. `course_draft_get` e `course_items` permitem retomar sem repetir gravações. A retomada entrega o par exato em `draft.prompts`, junto de `productionGuide` e `reviewGuide`. Se a exibição do host truncar uma resposta, não a trate como leitura integral. Leia páginas de até `textLimit` caracteres Unicode, siga `nextTextOffset` em `textOffset` até `null` e envie o `hash` da primeira página em `expectedHash` nas seguintes. O hash identifica o texto completo, não o fragmento; uma mudança de texto provoca conflito e exige reiniciar a leitura.

O plano contém assuntos, ordem das telas, exigências do edital relacionadas a telas efetivas, pressupostos com evidência, blocos de aprendizagem e política de recuperação. Cada tela tem IDs estáveis, blocos, conhecimentos, referências verificáveis e, quando aplicável, atividade, atividade discursiva, `reviewActivity` e variantes de recuperação. Em revisão conceitual, mudar explicação, conhecimentos ou atividades altera a identidade de aprendizagem da tela. A correção classificada e justificada como editorial conserva o percurso conforme as restrições descritas abaixo. Em ambos os casos, qualquer mudança invalida a inspeção anterior.

O ciclo é obrigatório:

1. `course_production_complete` verifica estrutura e entradas atuais e habilita a releitura. Não certifica correção pedagógica.
2. `course_review_read`, paginado, entrega integralmente os itens persistidos e registra revisão exata, IDs, hashes e leitor. Todas as telas da revisão corrente, inclusive as inalteradas, precisam ser entregues. `course_items` não cumpre esse portão.
3. O assistente examina o conteúdo recebido e chama `course_inspect` com parecer curricular, conceitual, pedagógico, editorial, de atividades, representação e fontes/privacidade, além de achados concretos e coerência global. O relatório exige `screens:[{screenId,hash,assessment,evidence}]` para cada tela, `requirements:[{requirementId,screens:[{screenId,relationship,evidence}]}]` para cada vínculo curricular e `sources:[{sourceId,revision,evidence}]` para todas as fontes. Os sete pareceres ficam em `dimensions`; `globalConsistency` é texto. Achados usam `findingId` UUID, `screenId` ou `null`, `blocking`, `evidence`, `correction` e `status:open|resolved`. Resolução exige `resolution:{inspectionId,evidence}`, referindo achado anterior real e mudança conferida. Achados abertos precisam ser mantidos ou resolvidos, nunca omitidos.
4. Pendências impeditivas impedem publicação. Corrija, conclua de novo, releia todos os itens da nova revisão e reinspecione. `refreshInputs:true` atualiza as entradas depois de tratar mudança de perfil, resposta ou fonte.
5. `course_publish` revalida fontes, âncoras, entradas, inspeção e revisão ativa; ativa o pacote inteiro em uma transação. Até o commit, o aluno continua vendo a versão anterior. `course_abandon` descarta a preparação; `course_delete` remove somente o curso explicitamente identificado, com revisão esperada.

Hashes, revisões e preenchimento de campos são provas de integridade e identidade do conteúdo, não prova semântica de correção, cobertura pedagógica, domínio ou eficácia. Entrega de bytes também não prova leitura cognitiva. Cada escrita tem `operationId`; recupere resposta incerta com `operation_get`, sem repetir com ID novo.

O legado também passa pelo portão histórico: `authoring_production_complete`, leitura integral paginada por `authoring_review_read` e `authoring_save` de inspeção separada do conteúdo, com `reviewReport` por item. `bundle_publish` exige `draftId`, `expectedDraftRevision` e pacote igual ao salvo. Um booleano de inspeção enviado com a primeira gravação não prova segunda leitura. Essas APIs de formulário e autoria permanecem por compatibilidade, mas o antigo curso comum não é a pedagogia atual de cursos por perfil.

## Edições, cartões e progresso

Uma nova edição começa com zero telas percorridas e cartão HTML com progresso visual e textual próprio. A última edição aberta é lembrada neste dispositivo, sem ocultar as anteriores. Uma correção editorial preserva o percurso e o progresso, não cria cartão de nova edição e exige motivo com pelo menos 30 caracteres. Ela não pode alterar o plano, o conjunto de telas, `topicId`, `knowledgeIds`, `learningRevision`, atividade, atividade discursiva, `reviewActivity` ou variantes de recuperação. Mudança de conceito, sequência, cobertura ou atividade exige revisão conceitual ou nova edição, com releitura e publicação completas. A edição anterior permanece acessível durante a preparação da atualização.

Tentativas e marcações conservam seu histórico mesmo quando uma tela deixa a versão corrente. Uma tentativa atrasada de edição antiga não resolve uma pendência da nova edição. Reabrir a mesma atividade conserva o retorno já obtido; nova revisão começa sem antecipá-lo.

## Atividades, recuperação e discurso

Atividades objetivas usam escolha única com `correctOptionId` ou múltipla com `correctOptionIds` e `grading:exact-set`. Cada alternativa precisa de feedback. Atividades são opcionais; a recuperação de memória não deve revelar a resposta no título ou no texto anterior. `reviewActivity` permite variante sobre o mesmo conhecimento, inclusive após uma aplicação com consulta.

A recuperação é determinística e baseada em telas lógicas efetivamente percorridas na mesma edição. Posição, salto de página, nova aba, revisita ou replay não incrementam distância por si sós. A política versionada define `distance` e `maxAtPoint`; variantes finitas e pré-requisitos são preparados com o curso. Essa distância não é calendário nem fórmula comprovada de aprendizagem.

As atividades discursivas começam desligadas por padrão. A reflexão não recebe gabarito. A avaliação discursiva pode ser autorizada depois, em lote, para respostas avaliativas daquele estudo, inclusive enviadas posteriormente, e não bloqueia o estudo. A rodada autoral compara resposta e rubrica exatas, exige evidência literal por critério e não transforma ausência de evidência em resposta errada. O estudante pode solicitar revisão no aplicativo por `discourse_review`, que registra `review_requested`; isso não promete correção humana automática nem validação de produção. Estilo formal ou informal não decide correção; limites e incertezas devem ser declarados.

## Estudo, cache e estudo conjunto

No aplicativo, o curso abre pelo índice. Cada clique num assunto abre nova instância em abas horizontais; a aba Índice permanece à esquerda. As abas preservam edição e posição próprias. Fechar a ativa retorna ao índice; fechar uma inativa mantém a seleção. `course_study_event` separa posição, tela percorrida, marcação e tentativa. Avançar confirma percurso; pular a um assunto não conclui as telas intermediárias. Erros abrem pendência por conhecimento; acerto comum ou de revisão resolve somente a pendência pertinente, sem apagar tentativas. Erro não bloqueia avanço.

O cache usa a infraestrutura IndexedDB/fila/recibos existente, isolada por conta ou sessão e perfil. Conteúdo permitido fica disponível após visita online. Ausência de rede não é revogação; rejeição de autorização remove o cache quando reconectar. Revogação não recolhe bytes de dispositivo que permanece desconectado. Imagens HTTPS externas dependem de sua disponibilidade; alternativa textual é obrigatória.

O estudo conjunto associa grupos por blocos compatíveis, sem exigir que todos estejam no mesmo ponto nem esperar que todos avancem juntos. Posição de grupo é última posição conhecida e não é portão de acesso, avanço ou estudo individual. Colegas veem apenas nome escolhido e posição por bloco; não recebem respostas, referências, biografia, mapa de erros ou outros dados privados. Autoria conjunta exige consentimento explícito de cada participante, com revisão e `joint_preparation_id` vigentes, e plano comum limitado a conhecimentos da estrutura curricular. Cada participante conserva seu curso e recebe edição pessoal completa; associação não concede autoria nem autoriza divulgar respostas aos colegas. Publicações são independentes.

## Códigos, convites e transferência

`study_code_create` concede cursos e questionários do mesmo perfil, sem criar conta administrativa. Compartilhe o código somente com a pessoa destinatária. Ele aparece uma vez na resposta e não é guardado em recibos; em resposta perdida, consulte o recibo, revogue e emita outro. `study_code_list/update` permitem restringir e revogar. O código dura 90 dias por padrão, no máximo 365; a sessão dura até 30 dias, limitada pelo vencimento do código. O bearer opaco não é conta, token OAuth ou autorização administrativa.

No convite legado `invite_create`, `token` e `inviteUrl` aparecem no topo efêmero da resposta, fora de `result` e dos recibos persistidos. Repetição retorna `tokenUnavailable`; se a emissão se perder, revogue o convite e emita outro. `transfer_request` identifica conta de e-mail já confirmado. A pessoa destinatária aceita ou recusa no aplicativo por `transfer_accept`, fora do catálogo MCP. O perfil não é mesclado ao perfil próprio já existente: conserva IDs, cursos, respostas e histórico. O aceite revoga códigos antigos e retira o antigo administrador. Fontes conservam titularidade e restrições de direitos.

## Compatibilidade histórica

Os contratos anteriores de projetos, convites, acervo, pacotes, formulários e estudo continuam disponíveis como compatibilidade histórica. Eles não são pré-requisito para novos cursos de concursos e não devem ser apresentados como a pedagogia atual. O antigo curso comum, o antigo fluxo de autoria por pacote e as APIs legadas de formulários permanecem para leitura e migração controlada; não recebem consentimento MCP presumido e não substituem a preparação atual com `author_allowed`, `discourse_allowed` e `studyEvidenceAllowed`.

A migração de identidade preserva snapshots de edições antigas. Uma preparação com hash inconsistente precisa ser recriada com `useCurrentPrompts`, sem alterar a edição publicada que continua disponível. Instruções editáveis não dispensam autorização, fontes válidas, cobertura nem inspeção vigente. A revisão 2 dos templates corresponde exatamente aos bytes UTF-8 do pacote v3; a revisão 3 acrescenta coleta opcional de pessoas, lugares e episódios familiares, limites das conclusões diagnósticas e exemplos de explicações e pareceres aceitos e rejeitados. A consolidação usa a revisão 7 dos padrões e incorpora as responsabilidades de investigação, memória e avaliação/revisão às substituições da conta. Os snapshots antigos permanecem intactos; a edição registra o par efetivamente aplicado.

`course_prompt_get`, `course_draft_get` e cada página de `course_review_read` devolvem `reviewGuide`. Ele orienta o exame do ponto de partida, da ligação explicada, da terminologia e das atividades no conteúdo efetivo. O contrato de `course_inspect` permanece compatível: `assessment` justifica o julgamento, `evidence` examina a passagem e `findings` registra problemas concretos. Presença de termos, extensão do texto e preenchimento dos campos não são certificações semânticas. A avaliação pedagógica continua sendo responsabilidade da autoria, antes do estudo no app. Esses guias identificam a orientação operacional da versão atual do servidor, inclusive numa retomada; não são um terceiro prompt da edição nem parte do recibo imutável da operação.

## Limites e documentação

A documentação pública deve acompanhar a implementação na mesma entrega. Manuais, guias de estudo, preparação, estado atual e exemplos pertinentes precisam distinguir função disponível, condição de uso, limitação e proposta futura. Uma funcionalidade planejada não deve ser anunciada como pronta. Exemplos precisam ser hipotéticos ou autorizados e não expor perfis reais.

Esta página não promete eficácia pedagógica, conformidade jurídica, revisão humana nem exclusão mágica de cópias externas. A consolidação 0.5 está publicada na web, no backend e no Android; consulte as identidades e correções no [estado atual](estado-atual.md). Para fundamentação e limites, consulte [revisão de literatura](revisao-de-literatura.md), [rastreabilidade pedagógica](rastreabilidade-pedagogica.md) e [bibliografia](referencias.md).

## Fontes pessoais e transferência

`source_import.preparationId` é obrigatório para notas, resumos ou materiais derivados da memória pessoal. Fontes curriculares independentes continuam reutilizáveis. O vínculo abrange metadados, original, extração, índices e revisões anteriores; uma fonte pessoal não pode ser anexada a outra preparação. Os insumos do curso incorporam automaticamente suas dependências de memória. Revogar retira a edição afetada e enfileira a exclusão física dos arquivos, sem retirar edições independentes.

A transferência preserva conteúdo e histórico do estudante, altera o responsável pela autoria futura e encerra as autorizações externas anteriores. O novo titular pode consultar e corrigir a fonte pelo aplicativo; a retomada no MCP exige sua seleção e autorização. A conta que importou os arquivos perde leitura e mutação, inclusive pela API direta do banco.

## Relógio das posições de grupo

`group_position_claim` entrega `serverNow` do banco. O cliente ancora esse horário em tempo monotônico e confirma foco/visibilidade antes de compartilhar. O servidor conserva prazo, sequência e lease; evento atrasado não renova presença. Esta calibração corrige diferenças entre dispositivo, Edge e banco, sem prometer presença contínua.

## Repertório guiado — 7/12/2026

O [contrato aditivo](repertorio-guiado-contrato.md) especifica as instâncias, os snapshots de pergunta, o histórico, a fila existente e a fronteira app/MCP. Não substitui os gates de revisão exata nem certifica publicação.

Na nova autoria, consulte `guided_bank` somente para conhecer as perguntas públicas. As respostas são dadas no aplicativo. Retome `preparation_context` para obter as referências confirmadas e autorizadas daquela finalidade: ele preserva pergunta, variante, origem e revisão. Uma resposta à variante “sequência” não deve ser interpretada como resposta à variante “relação”; reconhecer o nome não autoriza inventar detalhes. Não peça novamente algo pertinente que já esteja autorizado.

As edições de validação escolhem `useCurrentPrompts=true` e conferem o snapshot completo. Os templates pedagógico/editorial 8 continuam preservados; acrescentar a orientação operacional do repertório não reescreve os prompts ou cursos históricos. Uma descrição parcial pode sustentar uma explicação rigorosa, e informação omitida ou privada não deve ser completada pela memória de outra conversa.

## Repertório concreto — 7/12/2026

O [contrato concreto](repertorio-concreto-contrato.md) acrescenta lista plural e detalhes inline, preservando o contrato anterior. Consulte `concrete_bank` para as perguntas públicas e `preparation_context` para itens confirmados e autorizados. Seleção de aspecto sem detalhe não informa uma relação concreta. Nome, campo, preferência e autorização são independentes. Não há extração de entidades nem inferência durante o formulário. A autoria verifica correspondência, limites, conceito e fontes conforme o [guia de preparação](preparar-cursos.md#usar-o-repertório-concreto-na-autoria).

## Planejamento de memória em concursos

Preparações novas de concursos exigem matriz e fontes verificadas antes das telas. Consulte o [contrato do plano](plano-memoria-contrato.md): `memory_plan_save`, `memory_plan_get`, `memory_plan_matrix`, `memory_plan_records`, `memory_plan_record_get`, `memory_plan_record_uses` e `memory_plan_batch_save`. Os conhecimentos das telas resolvem alvos persistidos. A conclusão rejeita cobertura parcial e fontes ou apoios desatualizados. Retome pelo servidor e pagine na revisão exata; a conversa não é armazenamento do plano.

Preferências de explicação são facultativas e escolhidas pelo estudante no app. `explanation_preferences_get/save` não pertencem ao canal de autoria MCP. O autor só recebe o item após autorização específica da preparação, com o trecho completo selecionado pelo titular.
