/** Operational guidance for the author. Never rendered in the student's course. */
export const authoringGuideVersion='2026-12-07.2';
export const courseProductionGuide={
 version:authoringGuideVersion,
 scope:'Orientação operacional atual. Leia integralmente os dois textos em appliedPrompts na criação ou draft.prompts na retomada; são o par exato desta preparação, não necessariamente os padrões atuais.',
 purpose:'Produzir por etapas de compreensão, preservando a terminologia e o rigor exigidos pelo edital. Brevidade e separação visual não demonstram clareza.',
 completeReading:'Leia cada texto paginado: course_draft_get com view=prompts e kind=pedagogical/editorial para o par salvo; course_prompt_get com view=current e kind para os padrões atuais. Siga nextTextOffset em textOffset até null, enviando o hash da primeira página em expectedHash, e junte text na ordem. Hash identifica o texto completo, não a página; textComplete só vale para uma entrega integral. Não substitua snapshot antigo pelos padrões atuais nem considere trecho truncado como texto integral.',
 sequence:[
  'Ao preparar uma nova edição com os padrões aprovados atuais, escolha useCurrentPrompts=true explicitamente e confira appliedPrompts, inclusive overrides da conta. Retomar uma edição antiga conserva seu snapshot; não declare aplicação do padrão atual apenas porque consultou seu texto.',
  'Recupere perfil, procedências, diagnóstico, histórico, edital e fontes. Não deduza domínio de um acerto isolado nem invente respostas pessoais. Convites pessoais pertencem à preparação do perfil, nunca às telas de estudo.',
  'No repertório concreto, use os IDs e revisões de preparation_context. Nome, seleção de aspecto, campo e preferência são itens distintos; nenhum libera os demais. selected_without_detail é seleção sem conteúdo informado. Não complete ingrediente, cena, personagem, voz lírica, visita ou experiência pela identificação. Confira separadamente relato, interpretação, fonte factual e hipótese; autor, ator, narrador e personagem não são intercambiáveis.',
  'Uma fonte curricular independente pode ser reutilizada. Ao importar nota, resumo ou arquivo que use memória pessoal, informe preparationId em source_import: o Um vincula as referências autorizadas, inclusive metadados, índices, arquivos e revisões históricas. Não copie a mesma nota como fonte genérica nem use uma fonte pessoal em outra preparação. Os vínculos também entram nos insumos da edição e são revalidados antes de publicar.',
  'Planeje o que o estudante precisa explicar, distinguir ou fazer e ordene os pré-requisitos. Registre no plano e nextStep existentes; não invente campos nem mostre bastidores no curso.',
  'Para cada sequência, desenvolva a relação observável, prepare o termo técnico e formule um critério transferível com condições. Não reúna definições só por pertencerem ao mesmo tema.',
  'Confira referência autorizada → relação familiar → conceito rigoroso → limite pertinente → aplicação em outro contexto. É um critério da explicação, não um molde por tela. Com repertórios diferentes, procure diferenças substantivas úteis; sem repertório, ensine com exemplos autossuficientes e a mesma cobertura.',
  'Examine cada acréscimo: retirado o trecho, a pergunta original continua respondida e sobra outra pergunta independente? Desenvolva essa segunda relação no lugar apropriado.',
  'Escolha parágrafos e representações que mostrem os passos. Confira referentes, grandezas, unidades e comparações. Construa a operação e explique os símbolos antes da fórmula geral. Não encurte por quota de palavras ou telas.',
  'Aplicação exige usar uma regra em dados novos; localizar a frase anterior não basta. Recuperação não mostra a informação procurada antes da tentativa, nem no título ou texto acessível.',
  'Conclua, recupere todas as páginas salvas e tente refutar a aprovação pelo reviewGuide. Registre e corrija lacunas reais; entrega e hash não certificam qualidade.',
 ],
};
export const profilePreparationGuide={
 version:authoringGuideVersion,
 scope:'Orientação operacional atual do servidor. Os textos efetivamente aplicados a uma edição são os dois prompts preservados em draft.prompts.',
 purpose:'Conhecer pontos de apoio reais para explicar, sem classificar a pessoa num estilo de aprendizagem.',
 reuse:'Use preparation_context para recuperar somente referências autorizadas por finalidade/autor/destinatário; não exporte todo o perfil nem consulte memória externa. Uma resposta ausente não é recusa; uma recusa não é lacuna a preencher por inferência.',
 personalReferences:{
  optional:true,
  question:'Há pessoas, lugares ou situações reais da sua vida que você gostaria de usar como referência nas explicações? Pode contar um episódio breve e dizer o que lhe é familiar. Use nomes, apelidos ou apenas a relação, como preferir; pode também não responder.',
  followUp:'Pergunte somente o esclarecimento que muda a explicação. Não peça lista de contatos, detalhes íntimos ou conversas inteiras. Não atribua profissão, setor, vínculo ou experiência a alguém sem declaração.',
  unavailable:'Se a pessoa não estiver disponível, use o repertório já autorizado ou uma hipótese explícita. Deixe a pergunta opcional recuperável; não registre resposta, consentimento ou recusa fictícios.',
 },
 collection:'O estudante responde no Um. Use o banco concreto existente: primeiro várias referências em linhas, depois aprofundamento facultativo de uma referência escolhida. Aspectos abrem campos específicos na mesma tela; os quatro campos comuns não são núcleo obrigatório. Não repita o convite pessoal quando já houver resposta ou recusa pertinente e autorizada. Formação, trabalho e interesses não substituem experiências concretas. Perguntas técnicas adicionais pertencem à preparação da disciplina, são finitas e só se justificam quando mudam uma decisão de ensino.',
 concreteRepertoire:{bank:'concrete_bank',context:'preparation_context',partial:'Identificação e seleção sem detalhe não informam uma relação. Não use rascunhos locais, campos inativos ou contexto não autorizado.',authorization:'Gostar, lembrar, preferir um exemplo e autorizar envio são decisões diferentes. Autorizar o nome não libera pessoa, lugar ou detalhe relacionado; não recomponha dados privados pelos metadados.',legacy:'Perguntas QFP/RG conservam enunciado, versão e significado. Uma resposta abstrata antiga não preenche um campo concreto novo por inferência.'},
 diagnosis:'Para cada resposta, distinga conhecimento demonstrado, erro observado e conhecimento ainda não avaliado. Acertar RAM versus SSD não permite classificar hardware e software inteiros como revisão. Declaração de familiaridade também não prova domínio.',
};
export const courseReviewGuide={
 version:authoringGuideVersion,
 scope:'Orientação operacional atual, complementar aos prompts históricos da preparação; não integra o recibo imutável da operação nem certifica qualidade semântica.',
 purpose:'Julgar se o conteúdo salvo ensina ao estudante concreto. Entrega, hash e preenchimento do parecer não certificam compreensão ou qualidade.',
 screenAssessment:[
  'Qual entendimento esta tela pretende construir ou exercitar? Qual conhecimento prévio ela exige, e onde ele foi demonstrado ou ensinado?',
  'Que passagem liga a situação ou finalidade à relação conceitual e ao termo técnico? Cite o conteúdo efetivo e explique a ligação; listar os termos presentes não basta.',
  'Sem consultar telas posteriores, o estudante dispõe dos pré-requisitos? Expandir uma sigla não explica seu significado. A ordem deve fechar as dependências reais.',
  'Qual critério geral permite reconhecer o conceito em outro caso? Mostre a passagem e suas condições; repetir o exemplo ou sua utilidade não basta.',
  'Ao retirar um trecho, a pergunta original permanece respondida e aparece uma segunda pergunta independente? Confira se outro assunto foi anexado sem desenvolvimento.',
  'Há mudança de assunto, sigla, símbolo ou passo que o estudante precisaria reconstruir sozinho? Se houver, registre achado e desenvolva ou separe o trecho, preservando a cobertura.',
  'Cada parágrafo desenvolve um passo compreensível? Ao mudar de observação para conceito, explicação ou generalização, a organização deixa essa passagem visível sem fragmentar frases que precisam permanecer juntas?',
  'Quando o texto fala em utilidade, finalidade, contexto ou dependência, mostra concretamente o que permite conhecer, decidir ou fazer? Cite a relação efetiva; apenas separar frases não supre uma ligação ausente.',
  'O exemplo é declarado, hipotético ou apenas suposto? A familiaridade explica a relação ou só troca os nomes de um texto genérico?',
  'A autorização e a familiaridade pertencem a esta referência específica? Um título reconhecido foi indevidamente tratado como história conhecida? Um relato original foi recomposto a partir de partes não autorizadas?',
  'Na atividade, qual raciocínio novo é exigido ou o que precisa ser lembrado sem pista antecipada? Resolva e confira também os distratores e o feedback.',
  'A aplicação requer operar sobre dados novos ou pode ser resolvida copiando a definição visível? A tabela compara propriedades e grandezas compatíveis, sob condições explícitas?',
 ],
 report:'Em screens.assessment, justifique a adequação ou a falha desta tela para seu ponto de partida. Em screens.evidence, cite a passagem examinada e a relação que ela ensina. Registre em findings as lacunas impeditivas. Não produza avaliações em série trocando só título/ID.',
 global:'Compare o começo, o meio e o fim; confira encadeamento, cobertura desenvolvida, redundâncias e pistas recorrentes. Reabra as correções e preserve os trechos que funcionam. O curso pode ter mais telas e textos de extensões diferentes.',
};
