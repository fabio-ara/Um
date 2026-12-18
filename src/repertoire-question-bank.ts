import {
  naturalBank,
  naturalCollections,
  naturalFields,
  type NaturalField,
  type NaturalRecipe,
} from './natural-bank.ts';

export type QuestionDefinition = {
  id: string;
  version: number;
  prompt: string;
  type: 'text' | 'time' | 'reference' | 'choices' | 'rows' | 'ordered';
  options?: { id: string; label: string }[];
  columns?: { key: string; label: string }[];
  referenceKind?: string;
  roles?: Record<string, string>;
  defaultRole?: string;
  sourceFieldId?: string;
  group?: string;
  hint?: string;
};

export type RepertoireType = {
  id: string;
  label: string;
  family: string;
  examples: string;
  collectionId: string;
  kind: string;
  self?: boolean;
  variants?: { id: string; label: string }[];
  initial: QuestionDefinition;
  questions: QuestionDefinition[];
};

export const repertoireFamilies: { id: string; label: string; examples: string }[] = [
  { id: 'life', label: 'Minha vida', examples: 'nascimento, fases da vida, rotinas, experiências e ocasiões' },
  { id: 'people', label: 'Pessoas e personagens', examples: 'pessoas, personagens, animais e grupos' },
  { id: 'places', label: 'Lugares', examples: 'lugares, estabelecimentos, caminhos e trajetos' },
  { id: 'interests', label: 'Gostos e interesses', examples: 'comidas, receitas, músicas, livros, filmes, séries, jogos, ideias e tradições' },
  { id: 'work', label: 'Estudos e trabalho', examples: 'atividades, projetos, empresas, unidades e ferramentas' },
  { id: 'skills', label: 'O que sei fazer', examples: 'assuntos, procedimentos, habilidades e idiomas' },
];

const QUESTION_VERSION = 1;

const FAMILY_BY_KIND: Record<string, string> = {
  comida: 'interests', preparo: 'interests', musica: 'interests', criador: 'interests',
  selecao_musical: 'interests', obra_escrita: 'interests', personagem: 'people',
  parte_obra: 'interests', audiovisual: 'interests', jogo: 'interests',
  situacao_jogo: 'interests', elemento_jogo: 'interests', ideia: 'interests', tradicao: 'interests',
  atividade: 'work', ferramenta: 'work', projeto: 'work', empresa: 'work', unidade: 'work',
  lugar: 'places', trajeto: 'places', pessoa: 'people', experiencia: 'life',
  assunto: 'skills', procedimento: 'skills', material: 'skills', habilidade: 'skills', idioma: 'skills',
  livre: 'interests', perfil: 'life', fase: 'life', rotina: 'life',
};

const COMMON_OCCASION_QUESTIONS: QuestionDefinition[] = [
  { id: 'occasion.what', version: QUESTION_VERSION, prompt: 'O que aconteceu?', type: 'text', group: 'occasion', hint: 'Conte como quiser; não é preciso dar um título.' },
  { id: 'occasion.when', version: QUESTION_VERSION, prompt: 'Quando aconteceu, se quiser contar?', type: 'time', group: 'occasion', hint: 'Pode ser aproximado; não é necessário informar uma data exata.' },
  { id: 'occasion.who', version: QUESTION_VERSION, prompt: 'Com quem?', type: 'reference', referenceKind:'pessoa', group: 'occasion' },
  { id: 'occasion.where', version: QUESTION_VERSION, prompt: 'Onde?', type: 'reference', referenceKind:'lugar', group: 'occasion' },
];

function cloneQuestion(question: QuestionDefinition): QuestionDefinition {
  return {
    ...question,
    ...(question.options ? { options: question.options.map(option => ({ ...option })) } : {}),
    ...(question.columns ? { columns: question.columns.map(column => ({ ...column })) } : {}),
    ...(question.roles ? { roles: { ...question.roles } } : {}),
  };
}

function questionType(type: string): QuestionDefinition['type'] {
  if (type === 'short_text' || type === 'long_text') return 'text';
  if (type === 'relation_list') return 'reference';
  if (type === 'explicit_multi_choice') return 'choices';
  if (type === 'row_list') return 'rows';
  if (type === 'ordered_name_list') return 'ordered';
  throw new Error(`Tipo de campo natural não suportado: ${type}.`);
}

function optionsOf(field: NaturalField): { id: string; label: string }[] | undefined {
  if (!field.options) return undefined;
  return field.options.map(option =>
    typeof option === 'string'
      ? { id: option, label: option }
      : { id: option.id ?? option.value ?? option.label, label: option.label },
  );
}

function questionFromNaturalField(
  field: NaturalField,
  variant: string | undefined,
  group?: string,
): QuestionDefinition {
  const type = questionType(field.type);
  const prompt = (variant && field.variant_prompts?.[variant]) || field.prompt;
  const relationKind =
    (variant && field.variant_relation_kinds?.[variant]) || field.relation_kind;

  const question: QuestionDefinition = {
    id: field.id,
    version: QUESTION_VERSION,
    prompt,
    type,
    sourceFieldId: field.id,
  };

  if (group) question.group = group;
  if (type === 'choices') question.options = optionsOf(field);
  if (type === 'rows') {
    question.columns = (field.columns ?? []).map(column => ({
      key: column.key,
      label: column.label,
    }));
  }
  if (type === 'reference' && relationKind) question.referenceKind = relationKind;
  if (field.role_labels) question.roles = { ...field.role_labels };
  if (field.role_default) question.defaultRole = field.role_default;

  return question;
}

function recipeById(id: string): NaturalRecipe {
  const recipe = naturalBank.recipes.find(item => item.id === id);
  if (!recipe) throw new Error(`Receita natural desconhecida: ${id}.`);
  return recipe as NaturalRecipe;
}

function collectionIdForRecipe(recipe: NaturalRecipe): string {
  if (recipe.id === naturalBank.free_recipe_id) return 'common.livre';
  const collection = naturalCollections.find(item => item.recipeId === recipe.id);
  if (!collection) throw new Error(`Coleção natural não encontrada para ${recipe.id}.`);
  return collection.id;
}

function variantsOf(recipe: NaturalRecipe): { id: string; label: string }[] | undefined {
  if (!recipe.variants) return undefined;
  const variants = Object.entries(recipe.variants).map(([id, variant]) => ({ id, label: variant.label }));
  return variants.length ? variants : undefined;
}

function examplesOf(recipe: NaturalRecipe): string {
  const cues = (recipe.recognition_cues ?? []).map(cue => cue.label).filter(Boolean);
  return cues.length ? cues.join(' · ') : recipe.entry_prompt;
}

function initialQuestionForRecipe(
  recipe: NaturalRecipe,
  variant: string | undefined,
): QuestionDefinition {
  const variantPrompt =
    variant && recipe.variants?.[variant]?.identity_prompt;

  let prompt = variantPrompt || recipe.identity?.prompt || recipe.entry_prompt;
  if (recipe.id === naturalBank.free_recipe_id) prompt = 'O que você quer registrar sobre este assunto?';
  if (recipe.id === 'experiencia') prompt = 'Que experiência ou ocasião você quer contar?';

  return {
    id: 'identity.label',
    version: QUESTION_VERSION,
    prompt,
    type: 'text',
    sourceFieldId: 'identity.label',
  };
}

function questionsForRecipe(
  recipe: NaturalRecipe,
  collectionId: string,
  variant: string | undefined,
): QuestionDefinition[] {
  const result: QuestionDefinition[] = [initialQuestionForRecipe(recipe, variant)];

  if (recipe.initial_detail) {
    result.push(questionFromNaturalField(recipe.initial_detail, variant));
  }

  for (const facet of recipe.facets ?? []) {
    result.push(questionFromNaturalField(facet, variant));
  }

  for (const action of recipe.local_actions ?? []) {
    for (const field of action.fields ?? []) {
      result.push(questionFromNaturalField(field, variant, action.id));
    }
  }

  const included = new Set(
    result.filter(question => question.sourceFieldId).map(question => question.sourceFieldId as string),
  );
  for (const field of naturalFields(collectionId)) {
    if (!included.has(field.id)) {
      result.push(questionFromNaturalField(field as NaturalField, variant));
      included.add(field.id);
    }
  }

  for (const question of COMMON_OCCASION_QUESTIONS) {
    result.push(cloneQuestion(question));
  }

  const seen = new Set<string>();
  for (const question of result) {
    if (seen.has(question.id)) {
      throw new Error(`Pergunta duplicada na ficha ${recipe.id}: ${question.id}.`);
    }
    seen.add(question.id);
  }

  return result;
}

const NEW_TYPES: RepertoireType[] = [
  {
    id:'animal',label:'Animal',family:'people',examples:'um animal conhecido, com nome ou só uma descrição',collectionId:'common.livre',kind:'animal',
    initial:{id:'identity.label',version:QUESTION_VERSION,prompt:'Como você chama ou descreve esse animal?',type:'text'},
    questions:[{id:'animal.relation',version:QUESTION_VERSION,prompt:'Qual é ou foi a relação de vocês?',type:'text'},{id:'animal.scene',version:QUESTION_VERSION,prompt:'O que você lembra desse animal?',type:'text'}],
  },
  {
    id:'grupo',label:'Grupo de pessoas',family:'people',examples:'família, turma, equipe ou grupo sem nomes completos',collectionId:'common.livre',kind:'grupo',
    initial:{id:'identity.label',version:QUESTION_VERSION,prompt:'Como você chama ou descreve esse grupo?',type:'text'},
    questions:[{id:'group.relation',version:QUESTION_VERSION,prompt:'Qual é ou foi a sua relação com esse grupo?',type:'text'},{id:'group.scene',version:QUESTION_VERSION,prompt:'O que você lembra de fazer com esse grupo?',type:'text'}],
  },
  {
    id: 'perfil',
    label: 'Eu',
    family: 'life',
    examples: 'nascimento, origem e dados que você quer guardar sobre você',
    collectionId: 'common.livre',
    kind: 'perfil',
    self: true,
    initial: {
      id: 'life.birth.when',
      version: QUESTION_VERSION,
      prompt: 'Quando você nasceu, pelo que você sabe ou ouviu contar?',
      type: 'time',
      hint: 'Pode ser aproximado; não é necessário documento nem data exata.',
    },
    questions: [
      { id: 'life.birth.where', version: QUESTION_VERSION, prompt: 'Onde você nasceu, se quiser contar?', type: 'text' },
      { id: 'life.birth.context', version: QUESTION_VERSION, prompt: 'O que você sabe ou ouviu contar sobre esse começo?', type: 'text' },
    ],
  },
  {
    id: 'fase',
    label: 'Fase da vida',
    family: 'life',
    examples: 'infância, adolescência, mudanças, períodos e fases',
    collectionId: 'common.livre',
    kind: 'fase',
    initial: { id: 'identity.label', version: QUESTION_VERSION, prompt: 'Que fase da vida você quer lembrar?', type: 'text' },
    questions: [
      { id: 'phase.what', version: QUESTION_VERSION, prompt: 'O que acontecia ou mudava nessa fase?', type: 'text' },
      { id: 'phase.when', version: QUESTION_VERSION, prompt: 'Em que época da vida essa fase aconteceu, se quiser contar?', type: 'text', hint: 'Pode ser descrita de modo aproximado; não é necessário informar datas exatas.' },
      { id: 'phase.who', version: QUESTION_VERSION, prompt: 'Quem fazia parte dessa fase, se você quiser lembrar?', type: 'text' },
    ],
  },
  {
    id: 'rotina',
    label: 'Rotina',
    family: 'life',
    examples: 'hábitos, maneiras de fazer, horários e atividades repetidas',
    collectionId: 'common.livre',
    kind: 'rotina',
    initial: { id: 'identity.label', version: QUESTION_VERSION, prompt: 'Nome ou descrição da rotina', type: 'text' },
    questions: [
      { id: 'routine.what', version: QUESTION_VERSION, prompt: 'O que costuma acontecer nessa rotina?', type: 'text' },
      { id: 'routine.when', version: QUESTION_VERSION, prompt: 'Em que parte do dia ou da semana isso costuma acontecer?', type: 'text' },
      { id: 'routine.where', version: QUESTION_VERSION, prompt: 'Onde essa rotina costuma acontecer, se quiser contar?', type: 'text' },
    ],
  },
  {
    id: 'habilidade',
    label: 'Habilidade',
    family: 'skills',
    examples: 'coisas que você sabe fazer, reconhecer ou desenvolveu',
    collectionId: 'common.livre',
    kind: 'habilidade',
    initial: { id: 'identity.label', version: QUESTION_VERSION, prompt: 'Nome ou descrição da habilidade', type: 'text' },
    questions: [
      { id: 'skill.what', version: QUESTION_VERSION, prompt: 'O que você consegue fazer ou reconhecer nessa habilidade?', type: 'text' },
      { id: 'skill.use', version: QUESTION_VERSION, prompt: 'Em que situação você usa ou usou isso?', type: 'text' },
      { id: 'skill.learned', version: QUESTION_VERSION, prompt: 'Como você aprendeu ou desenvolveu isso, se quiser contar?', type: 'text' },
    ],
  },
  {
    id: 'idioma',
    label: 'Idioma',
    family: 'skills',
    examples: 'línguas, idiomas e formas de falar ou entender',
    collectionId: 'common.livre',
    kind: 'idioma',
    initial: { id: 'identity.label', version: QUESTION_VERSION, prompt: 'Nome do idioma ou forma de falar', type: 'text' },
    questions: [
      { id: 'language.remember', version: QUESTION_VERSION, prompt: 'O que você sabe dizer, entender ou lembrar nesse idioma?', type: 'text' },
      { id: 'language.use', version: QUESTION_VERSION, prompt: 'Em que situações você usa ou usou esse idioma?', type: 'text' },
    ],
  },
  {
    id: 'empresa',
    label: 'Empresa ou organização',
    family: 'work',
    examples: 'empresas, organizações e marcas que você conhece',
    collectionId: 'common.livre',
    kind: 'empresa',
    initial: { id: 'identity.label', version: QUESTION_VERSION, prompt: 'Nome ou descrição da empresa ou organização', type: 'text' },
    questions: [
      { id: 'company.what', version: QUESTION_VERSION, prompt: 'O que você conhece ou como se relaciona com essa empresa ou organização?', type: 'text' },
      { id: 'company.context', version: QUESTION_VERSION, prompt: 'Em que contexto você a conheceu ou teve contato com ela?', type: 'text' },
    ],
  },
  {
    id: 'unidade',
    label: 'Unidade ou estabelecimento',
    family: 'work',
    examples: 'filiais, lojas, escritórios, unidades e estabelecimentos',
    collectionId: 'common.livre',
    kind: 'unidade',
    initial: { id: 'identity.label', version: QUESTION_VERSION, prompt: 'Nome ou descrição da unidade ou estabelecimento', type: 'text' },
    questions: [
      { id: 'unit.company', version: QUESTION_VERSION, prompt: 'A que empresa ou organização essa unidade está ligada, se você souber?', type: 'text' },
      { id: 'unit.where', version: QUESTION_VERSION, prompt: 'Onde fica ou como você localiza essa unidade?', type: 'text' },
      { id: 'unit.what', version: QUESTION_VERSION, prompt: 'O que você encontra ou faz nessa unidade?', type: 'text' },
    ],
  },
];

function buildNaturalType(recipe: NaturalRecipe): RepertoireType {
  const collectionId = collectionIdForRecipe(recipe);
  const isFree = recipe.id === naturalBank.free_recipe_id;
  const questions = questionsForRecipe(recipe, collectionId, undefined);
  const [initial, ...rest] = questions;

  return {
    id: recipe.id,
    label: isFree ? 'Assunto' : recipe.label,
    family: FAMILY_BY_KIND[recipe.id] ?? 'interests',
    examples: examplesOf(recipe),
    collectionId,
    kind: recipe.id,
    variants: variantsOf(recipe),
    initial,
    questions: rest,
  };
}

const NATURAL_TYPES = naturalBank.recipes.map(recipe => buildNaturalType(recipe as NaturalRecipe));

export const repertoireTypes: RepertoireType[] = [
  ...NATURAL_TYPES,
  ...NEW_TYPES.map(type => ({
    ...type,
    initial: cloneQuestion(type.initial),
    questions: type.questions.map(cloneQuestion),
  })),
];

const typeByCanonicalId = new Map(repertoireTypes.map(type => [type.id, type]));

const recipeAliases = new Map<string, string>();
recipeAliases.set('common.livre','livre');
for (const recipe of naturalBank.recipes) {
  for (const theme of naturalBank.themes) {
    if (theme.recipe_ids.includes(recipe.id)) {
      recipeAliases.set(`${theme.id}.${recipe.id}`, recipe.id);
      recipeAliases.set(`${theme.id}:${recipe.id}`, recipe.id);
    }
  }
}
for (const route of naturalBank.legacy_collection_routes) {
  if (typeByCanonicalId.has(route.recipe_id)) {
    recipeAliases.set(route.source_collection_id, route.recipe_id);
  }
}

function resolveType(typeId: string): RepertoireType {
  const direct = typeByCanonicalId.get(typeId);
  if (direct) return direct;
  const canonical = recipeAliases.get(typeId);
  if (canonical) {
    const type = typeByCanonicalId.get(canonical);
    if (type) {
      const route=naturalCollections.find(c=>c.id===typeId);
      return route?{...type,collectionId:route.id}:type;
    }
  }
  throw new Error(`Tipo de repertório desconhecido: ${typeId}.`);
}

function resolveVariant(type: RepertoireType, variant: string | undefined): string | undefined {
  if (!variant) return undefined;
  if (!type.variants || !type.variants.some(item => item.id === variant)) {
    throw new Error(`Variante desconhecida para ${type.id}: ${variant}.`);
  }
  return variant;
}

function naturalRecipeFor(type: RepertoireType): NaturalRecipe | undefined {
  const recipe = naturalBank.recipes.find(item => item.id === type.kind);
  return recipe as NaturalRecipe | undefined;
}

function questionsForResolved(type: RepertoireType, variant: string | undefined): QuestionDefinition[] {
  const checkedVariant = resolveVariant(type, variant);
  const recipe = naturalRecipeFor(type);
  if (recipe) return questionsForRecipe(recipe, type.collectionId, checkedVariant);
  return [
    cloneQuestion(type.initial),
    ...type.questions.map(cloneQuestion),
    ...COMMON_OCCASION_QUESTIONS.map(cloneQuestion),
  ];
}

export function repertoireType(id: string): RepertoireType {
  return resolveType(id);
}

export function questionsFor(typeId: string, variant?: string): QuestionDefinition[] {
  return questionsForResolved(resolveType(typeId), variant);
}

export function questionFor(typeId: string, questionId: string, variant?: string): QuestionDefinition {
  const question = questionsFor(typeId, variant).find(item => item.id === questionId);
  if (!question) throw new Error(`Pergunta desconhecida em ${typeId}: ${questionId}.`);
  return question;
}

function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim();
}

const aliasesByType = new Map<string, string[]>();
for (const recipe of naturalBank.recipes) {
  const aliases: string[] = [recipe.id];
  for (const theme of naturalBank.themes) {
    if (theme.recipe_ids.includes(recipe.id)) aliases.push(theme.label, theme.id);
  }
  for (const route of naturalBank.legacy_collection_routes) {
    if (route.recipe_id === recipe.id) aliases.push(route.source_collection_id);
  }
  if (recipe.variants) {
    for (const [id, variant] of Object.entries(recipe.variants)) {
      aliases.push(id, variant.label);
    }
  }
  aliasesByType.set(recipe.id, aliases.map(fold));
}
for (const type of NEW_TYPES) {
  aliasesByType.set(type.id, [type.id, type.kind, type.label, type.examples].map(fold));
}

const FLEXION_ALIASES: Record<string, string[]> = {
  pessoa: ['vizinha', 'vizinho', 'amigo', 'amiga', 'amigos', 'amigas', 'vizinhos', 'vizinhas', 'conhecida', 'conhecido', 'parente', 'parentes', 'familiar', 'familiares', 'mãe', 'mães', 'pai', 'pais', 'avó', 'avós', 'avô', 'avôs', 'irmã', 'irmãs', 'irmão', 'irmãos', 'tia', 'tio', 'prima', 'primo'],
  animal: ['cachorro', 'cachorra', 'cachorros', 'cachorras', 'cadelas', 'cadela', 'cao', 'caes', 'gato', 'gata', 'gatos', 'gatas', 'bicho', 'bichos', 'pet', 'pets', 'passaro', 'passaros', 'peixe', 'peixes'],
  grupo: ['turma', 'turmas', 'equipe', 'equipes', 'time', 'times', 'familia', 'familias', 'grupos', 'galera', 'pessoal', 'colegas'],
  fase: ['mudanca', 'mudancas', 'infancia', 'adolescencia', 'juventude', 'maturidade', 'velhice', 'periodo', 'periodos', 'etapa', 'etapas', 'fases'],
  rotina: ['habito', 'habitos', 'costume', 'costumes', 'rotinas', 'ritual', 'rituais', 'dia a dia'],
  habilidade: ['habilidades', 'talento', 'talentos', 'capacidade', 'capacidades', 'aptidao', 'aptidoes', 'saber fazer', 'destreza'],
  idioma: ['idiomas', 'lingua', 'linguas', 'linguagem', 'linguagens', 'dialeto', 'dialetos', 'fala'],
  empresa: ['empresas', 'organizacao', 'organizacoes', 'companhia', 'companhias', 'marca', 'marcas', 'firma', 'firmas', 'instituicao', 'instituicoes', 'negocio', 'negocios'],
  unidade: ['unidades', 'estabelecimento', 'estabelecimentos', 'filial', 'filiais', 'loja', 'lojas', 'escritorio', 'escritorios', 'endereco', 'enderecos', 'sucursal', 'sucursais'],
  musica: ['musica', 'musicas', 'cancao', 'cancoes', 'canto', 'cantos', 'melodia', 'melodias', 'ritmo', 'ritmos', 'album', 'albuns', 'disco', 'discos'],
  criador: ['criador', 'criadora', 'criadores', 'criadoras', 'autor', 'autora', 'autores', 'autoras', 'artista', 'artistas', 'compositor', 'compositora', 'compositores', 'compositoras', 'banda', 'bandas', 'cantor', 'cantora', 'cantores', 'cantoras', 'escritor', 'escritora', 'escritores', 'escritoras'],
  selecao_musical: ['playlist', 'playlists', 'selecao musical', 'selecoes musicais', 'lista de musicas'],
  audiovisual: ['filme', 'filmes', 'cinema', 'cinemas', 'serie', 'series', 'novela', 'novelas', 'documentario', 'documentarios', 'animacao', 'animacoes', 'desenho', 'desenhos', 'video', 'videos', 'audiovisual'],
  parte_obra: ['cena', 'cenas', 'capitulo', 'capitulos', 'episodio', 'episodios', 'trecho', 'trechos', 'parte', 'partes'],
  personagem: ['personagem', 'personagens', 'protagonista', 'protagonistas', 'vilao', 'viloes', 'heroi', 'herois', 'heroina', 'heroinas'],
  obra_escrita: ['livro', 'livros', 'leitura', 'leituras', 'texto', 'textos', 'poema', 'poemas', 'poesia', 'poesias', 'romance', 'romances', 'conto', 'contos', 'cronica', 'cronicas', 'revista', 'revistas', 'quadrinho', 'quadrinhos'],
  jogo: ['jogo', 'jogos', 'jogar', 'game', 'games', 'videogame', 'videogames', 'brincadeira', 'brincadeiras', 'tabuleiro', 'cartas'],
  situacao_jogo: ['fase do jogo', 'fases do jogo', 'partida', 'partidas', 'nivel', 'niveis', 'desafio', 'desafios', 'conquista', 'conquistas'],
  elemento_jogo: ['item', 'itens', 'arma', 'armas', 'habilidade do jogo', 'carta', 'cartas', 'peca', 'pecas', 'personagem de jogo', 'personagens de jogo'],
  ideia: ['ideias', 'pensamento', 'pensamentos', 'reflexao', 'reflexoes', 'conceito', 'conceitos', 'opiniao', 'opinioes', 'crenca', 'crencas'],
  tradicao: ['tradicoes', 'costume', 'costumes', 'festa', 'festas', 'festa popular', 'festas populares', 'ritual', 'rituais', 'comemoracao', 'comemoracoes', 'celebracoes', 'folclore', 'crenca', 'crencas'],
  comida: ['comida', 'comidas', 'comer', 'alimento', 'alimentos', 'prato', 'pratos', 'culinaria', 'gastronomia', 'sabor', 'sabores', 'doce', 'doces', 'salgado', 'salgados', 'bebida', 'bebidas'],
  preparo: ['preparo', 'preparos', 'preparar', 'preparacao', 'preparacoes', 'modo de preparo', 'receita', 'receitas', 'cozinhar', 'cozinha', 'culinaria'],
  lugar: ['lugar', 'lugares', 'local', 'locais', 'endereco', 'enderecos', 'cidade', 'cidades', 'bairro', 'bairros', 'regiao', 'regioes', 'pais', 'paises', 'espaco', 'espacos', 'ambiente', 'ambientes', 'ponto', 'pontos', 'templo', 'templos', 'igreja', 'igrejas', 'restaurante', 'restaurantes', 'lanchonete', 'lanchonetes', 'cafe', 'cafes', 'bar', 'bares', 'loja', 'lojas', 'mercado', 'mercados', 'escola', 'escolas', 'hospital', 'hospitais', 'moradia', 'moradias', 'casa', 'casas', 'apartamento', 'apartamentos', 'residencia', 'residencias', 'lar', 'lares', 'habitat', 'habitacao'],
  trajeto: ['trajeto', 'trajetos', 'caminho', 'caminhos', 'rota', 'rotas', 'percurso', 'percursos', 'viagem', 'viagens', 'passeio', 'passeios', 'caminhada', 'caminhadas', 'deslocamento', 'deslocamentos', 'itinerario', 'itinerarios'],
  atividade: ['atividade', 'atividades', 'trabalho', 'trabalhos', 'faculdade', 'universidade', 'escola', 'curso', 'cursos', 'aula', 'aulas', 'estudo', 'estudos', 'profissao', 'profissoes', 'ocupacao', 'ocupacoes', 'oficio', 'oficios', 'tarefa', 'tarefas'],
  ferramenta: ['ferramenta', 'ferramentas', 'instrumento', 'instrumentos', 'aparelho', 'aparelhos', 'dispositivo', 'dispositivos', 'utensilio', 'utensilios', 'recurso', 'recursos', 'equipamento', 'equipamentos', 'programa', 'programas', 'software', 'softwares', 'aplicativo', 'aplicativos'],
  projeto: ['projeto', 'projetos', 'planejamento', 'planejamentos', 'plano', 'planos', 'iniciativa', 'iniciativas', 'empreitada', 'empreitadas', 'obra', 'obras', 'trabalho em andamento'],
  experiencia: ['experiencia', 'experiencias', 'ocasiao', 'ocasioes', 'acontecimento', 'acontecimentos', 'episodio', 'episodios', 'historia', 'historias', 'lembranca', 'lembrancas', 'memoria', 'memorias', 'recordacao', 'recordacoes', 'vivencia', 'vivencias', 'momento', 'momentos'],
  assunto: ['assunto', 'assuntos', 'tema', 'temas', 'questao', 'questoes', 'materia', 'materias', 'topico', 'topicos', 'conteudo', 'conteudos', 'curiosidade', 'curiosidades', 'interesse', 'interesses'],
  procedimento: ['procedimento', 'procedimentos', 'processo', 'processos', 'metodo', 'metodos', 'tecnica', 'tecnicas', 'passo', 'passos', 'jeito', 'jeitos'],
  material: ['material', 'materiais', 'substancia', 'substancias', 'ingrediente', 'ingredientes', 'insumo', 'insumos', 'recurso', 'recursos'],
  livre: ['livre', 'outro', 'outros', 'outra', 'outras', 'diversos', 'diversas', 'variado', 'variados', 'geral'],
  perfil: ['perfil', 'eu', 'minha vida', 'vida', 'biografia', 'historia pessoal', 'origem', 'nascimento'],
};

for (const [id, words] of Object.entries(FLEXION_ALIASES)) {
  const existing = aliasesByType.get(id) ?? [];
  aliasesByType.set(id, [...existing, ...words.map(fold)]);
}

type ScoredType = { type: RepertoireType; score: number };

function scoreAlias(value: string, folded: string): number {
  if (!value || !folded) return 0;
  if (value === folded) return 100;
  if (value.startsWith(folded)) return 80;
  if (value.includes(folded)) return 50;
  return 0;
}

export function findRepertoireTypes(query: string): RepertoireType[] {
  const folded = fold(query);
  if (!folded) return [...repertoireTypes];
  const scored: ScoredType[] = [];
  for (const type of repertoireTypes) {
    const family = repertoireFamilies.find(item => item.id === type.family);
    const aliases = aliasesByType.get(type.id) ?? [];
    const exactIds = [type.id, type.kind].map(fold);
    const labels = [type.label, family?.label ?? ''].map(fold);
    const examples = fold(type.examples);
    let score = Math.max(0, ...(FLEXION_ALIASES[type.id] ?? []).map(value => scoreAlias(fold(value), folded) * 1.1));
    for (const value of exactIds) score = Math.max(score, scoreAlias(value, folded));
    for (const value of labels) score = Math.max(score, scoreAlias(value, folded) * 0.9);
    for (const value of aliases) score = Math.max(score, scoreAlias(value, folded) * 0.85);
    score = Math.max(score, scoreAlias(examples, folded) * 0.6);
    if (score > 0) scored.push({ type, score });
  }
  return scored.sort((a, b) => b.score - a.score).map(item => item.type);
}
