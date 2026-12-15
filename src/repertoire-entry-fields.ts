import { naturalCollection, naturalFields } from "./natural-bank.ts";

type Purpose = "identity" | "context" | "story";

export interface EntryFieldMetadata {
  sourceFieldId: string;
  label: string;
  placeholder: string;
  multiline: boolean;
  purpose: Purpose;
}

type ContextSpec = readonly [fieldId: string, label: string];
type RecipeLabels = readonly [
  identityLabel: string,
  storyLabel: string,
  contexts: readonly ContextSpec[],
];

// Same question contracts across generations, not guesses from answer text.
// A populated former answer already serves this context: don't ask it again
// in a new empty field. Its original editor, ID, revision and rights stay intact.
export const earlierContextFields: Record<string, readonly string[]> = {
  'pessoa.facet.contato': ['pes_pessoas.contato.contexto'],
  'lugar.facet.fonte': ['lug_espacos.fonte.origem', 'lug_lugares.outras_fontes.origem'],
  'atividade.facet.objetivo': ['ati_rotinas.objetivo.objetivo'],
  'procedimento.facet.finalidade': ['est_procedimentos.finalidade.uso'],
  'situacao_jogo.facet.jogo': ['jog_situacoes.jogo.nome'],
  'elemento_jogo.facet.jogo': ['jog_elementos.jogo.nome'],
  'personagem.facet.obras': ['liv_personagens.obra.nomes', 'fil_personagens.obra.nomes'],
  'parte_obra.facet.obras': ['liv_passagens.obra.origem', 'fil_cenas.obra.nomes'],
};

const recipeLabels: Record<string, RecipeLabels> = {
  comida: ["Nome do prato", "O que você conhece ou lembra dessa comida? (opcional)", [["comida.facet.culinarias", "Culinária ou modo de cozinhar (opcional)"]]],
  preparo: ["Receita ou modo de preparar", "O que você quer contar? (opcional)", [["preparo.facet.prato", "Prato ou comida (opcional)"]]],
  musica: ["Música", "Lembrança (opcional)", [["musica.facet.creditos", "Artista ou banda (opcional)"], ["musica.facet.conjuntos", "Álbum ou versão (opcional)"]]],
  criador: ["Artista, grupo ou autor", "O que você lembra? (opcional)", [["criador.facet.trabalhos", "Trabalhos e participação (opcional)"]]],
  selecao_musical: ["Álbum, playlist ou seleção", "O que você quer contar? (opcional)", [["selecao_musical.facet.creditos", "Artistas da gravação (opcional)"], ["selecao_musical.facet.musicas", "Músicas (opcional)"]]],
  obra_escrita: ["Livro, história ou texto", "O que você lembra? (opcional)", [["obra_escrita.facet.autoria", "Autor ou autores (opcional)"]]],
  personagem: ["Personagem", "O que você quer contar? (opcional)", [["personagem.facet.obras", "Obras em que aparece (opcional)"], ["personagem.facet.interpretes", "Quem interpreta (opcional)"]]],
  parte_obra: ["Passagem, cena ou episódio", "O que você quer contar? (opcional)", [["parte_obra.facet.obras", "Obra em que aparece (opcional)"], ["parte_obra.facet.localizacao", "Localização na obra (opcional)"]]],
  audiovisual: ["Filme, série ou outra obra", "O que você lembra? (opcional)", [["audiovisual.facet.creditos", "Criação e participação (opcional)"]]],
  jogo: ["Jogo ou brincadeira", "O que você quer contar? (opcional)", [["jogo.facet.versao", "Versão ou jeito de jogar (opcional)"]]],
  situacao_jogo: ["Situação, partida ou estratégia", "O que você quer contar? (opcional)", [["situacao_jogo.facet.jogo", "Jogo (opcional)"]]],
  elemento_jogo: ["Peça, recurso ou elemento de jogo", "O que você quer contar? (opcional)", [["elemento_jogo.facet.jogo", "Jogo (opcional)"]]],
  ideia: ["Ideia, pergunta ou palavra", "O que você quer contar? (opcional)", [["ideia.facet.origens", "Onde encontrou (opcional)"]]],
  tradicao: ["Tradição, prática ou celebração", "O que você quer contar? (opcional)", []],
  atividade: ["Atividade ou rotina", "O que você quer contar? (opcional)", [["atividade.facet.objetivo", "Objetivo ou situação (opcional)"]]],
  ferramenta: ["Ferramenta ou aplicativo", "O que você quer contar? (opcional)", [["ferramenta.facet.tarefa", "Tarefa ou projeto (opcional)"]]],
  projeto: ["Projeto ou criação", "O que você quer contar? (opcional)", []],
  lugar: ["Lugar ou estabelecimento", "O que você quer contar? (opcional)", [["lugar.facet.fonte", "Como você conhece (opcional)"]]],
  trajeto: ["Caminho ou trajeto", "O que você quer contar? (opcional)", [["trajeto.facet.uso", "Uso do trajeto (opcional)"]]],
  pessoa: ["Pessoa ou grupo", "O que você quer contar? (opcional)", [["pessoa.facet.contato", "Como você conhece (opcional)"]]],
  experiencia: ["Ocasião ou experiência", "O que você quer contar? (opcional)", []],
  assunto: ["Assunto ou conceito estudado", "O que você quer contar? (opcional)", [["assunto.facet.origens", "Onde estudou (opcional)"]]],
  procedimento: ["Procedimento ou técnica", "O que você quer contar? (opcional)", [["procedimento.facet.finalidade", "Finalidade (opcional)"]]],
  material: ["Curso ou material de estudo", "O que você quer contar? (opcional)", [["material.facet.formato", "Tipo de material (opcional)"]]],
  livre: ["Nome ou descrição", "O que você quer contar? (opcional)", []],
};

export function entryFields(
  collectionId: string,
  variant?: string,
): EntryFieldMetadata[] {
  const collection = naturalCollection(collectionId);
  const spec = recipeLabels[collection.recipeId];

  if (!spec) {
    throw new Error(`Recipe sem formulário básico: ${collection.recipeId}`);
  }

  const availableIds = new Set(
    naturalFields(collectionId).map((field) => field.id),
  );

  const requireFieldId = (fieldId: string): string => {
    if (!availableIds.has(fieldId)) {
      throw new Error(`Campo ausente em ${collectionId}: ${fieldId}`);
    }

    return fieldId;
  };

  const [defaultIdentity, defaultStory, contexts] = spec;
  const variantInfo=variant?collection.variants?.[variant]:undefined;
  const identityLabel=variant===Object.keys(collection.variants??{})[0]?defaultIdentity:variantInfo?.identity_prompt??variantInfo?.label??defaultIdentity;
  const prompt=collection.initial_detail.variant_prompts?.[variant??'']??collection.initial_detail.prompt;
  const storyLabel=collection.recipeId==='comida'?defaultStory:prompt.replaceAll('{name}','esta referência')+' (opcional)';

  const identityField: EntryFieldMetadata = {
    sourceFieldId: "identity.label",
    label: identityLabel,
    placeholder: "",
    multiline: false,
    purpose: "identity",
  };

  const contextFields = contexts.map(
    ([sourceFieldId, label]): EntryFieldMetadata => ({
      sourceFieldId: requireFieldId(sourceFieldId),
      label,
      placeholder: "",
      multiline: false,
      purpose: "context",
    }),
  );

  const storyField: EntryFieldMetadata = {
    sourceFieldId: requireFieldId(collection.initial_detail.id),
    label: storyLabel,
    placeholder: "",
    multiline: true,
    purpose: "story",
  };

  return [identityField, ...contextFields, storyField];
}
