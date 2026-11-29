/** Operational guidance for the author. Never rendered in the student's course. */
export const authoringGuideVersion='2026-11-29.2';
export const profilePreparationGuide={
 version:authoringGuideVersion,
 scope:'Orientação operacional atual do servidor. Os textos efetivamente aplicados a uma edição são os dois prompts preservados em draft.prompts.',
 purpose:'Conhecer pontos de apoio reais para explicar, sem classificar a pessoa num estilo de aprendizagem.',
 reuse:'Leia campos, procedências, perguntas e respostas já salvas. Uma resposta ausente não é recusa; uma recusa não é lacuna a preencher por inferência.',
 personalReferences:{
  optional:true,
  question:'Há pessoas, lugares ou situações reais da sua vida que você gostaria de usar como referência nas explicações? Pode contar um episódio breve e dizer o que lhe é familiar. Use nomes, apelidos ou apenas a relação, como preferir; pode também não responder.',
  followUp:'Pergunte somente o esclarecimento que muda a explicação. Não peça lista de contatos, detalhes íntimos ou conversas inteiras. Não atribua profissão, setor, vínculo ou experiência a alguém sem declaração.',
  unavailable:'Se a pessoa não estiver disponível, use o repertório já autorizado ou uma hipótese explícita. Deixe a pergunta opcional recuperável; não registre resposta, consentimento ou recusa fictícios.',
 },
 collection:'Inclua explicitamente esse convite ao criar o perfil, salvo se já respondido ou recusado. Formação, trabalho e interesses não substituem experiências concretas. Mantenha o questionário finito, com respostas discursivas e possibilidade de pular; não há obrigação de seis perguntas.',
 diagnosis:'Para cada resposta, distinga conhecimento demonstrado, erro observado e conhecimento ainda não avaliado. Acertar RAM versus SSD não permite classificar hardware e software inteiros como revisão. Declaração de familiaridade também não prova domínio.',
};
export const courseReviewGuide={
 version:authoringGuideVersion,
 scope:'Orientação operacional atual, complementar aos prompts históricos da preparação; não integra o recibo imutável da operação nem certifica qualidade semântica.',
 purpose:'Julgar se o conteúdo salvo ensina ao estudante concreto. Entrega, hash e preenchimento do parecer não certificam compreensão ou qualidade.',
 screenAssessment:[
  'Qual entendimento esta tela pretende construir ou exercitar? Qual conhecimento prévio ela exige, e onde ele foi demonstrado ou ensinado?',
  'Que passagem liga a situação ou finalidade à relação conceitual e ao termo técnico? Cite o conteúdo efetivo e explique a ligação; listar os termos presentes não basta.',
  'Há mudança de assunto, sigla, símbolo ou passo que o estudante precisaria reconstruir sozinho? Se houver, registre achado e desenvolva ou separe o trecho, preservando a cobertura.',
  'Cada parágrafo desenvolve um passo compreensível? Ao mudar de observação para conceito, explicação ou generalização, a organização deixa essa passagem visível sem fragmentar frases que precisam permanecer juntas?',
  'Quando o texto fala em utilidade, finalidade, contexto ou dependência, mostra concretamente o que permite conhecer, decidir ou fazer? Cite a relação efetiva; apenas separar frases não supre uma ligação ausente.',
  'O exemplo é declarado, hipotético ou apenas suposto? A familiaridade explica a relação ou só troca os nomes de um texto genérico?',
  'Na atividade, qual raciocínio novo é exigido ou o que precisa ser lembrado sem pista antecipada? Resolva e confira também os distratores e o feedback.',
 ],
 report:'Em screens.assessment, justifique a adequação ou a falha desta tela para seu ponto de partida. Em screens.evidence, cite a passagem examinada e a relação que ela ensina. Registre em findings as lacunas impeditivas. Não produza avaliações em série trocando só título/ID.',
 global:'Compare o começo, o meio e o fim; confira encadeamento, cobertura desenvolvida, redundâncias e pistas recorrentes. Reabra as correções e preserve os trechos que funcionam. O curso pode ter mais telas e textos de extensões diferentes.',
};
