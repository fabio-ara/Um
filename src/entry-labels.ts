import {isQuestionKey} from './entry-category.ts';
import type { Kind } from './entries.ts';

export type LabelAxis = 'quem' | 'onde' | 'quando' | 'oque';

export const DEFAULT_NOTE_CLASS = 'observacao';

const KIND_LABELS: Record<Kind, string> = {
  relato: 'Relato',
  evento: 'Evento',
  ficha: 'Ficha',
  marca: 'Marcação',
  ligacao: 'Ligação',
  nota: 'Nota',
  rascunho: 'Rascunho',
};

const FIELD_LABELS: Record<string, string> = {
  titulo: 'Título',
  texto: 'Texto',
  significado: 'Significado',
  perspectiva: 'Perspectiva',
  fontes: 'Trechos originais',
  nome: 'Nome',
  nomes: 'Outros nomes',
  pista: 'Descrição',
  eixo: 'Eixo',
  classe: 'Categoria',
  tipo: 'Tipo',
  inicio: 'Início',
  fim: 'Fim',
  ano: 'Ano',
  semestre: 'Semestre',
  de: 'De',
  ate: 'Até',
  pessoa: 'Pessoa',
  estimativa: 'Estimativa',
  eu: 'Eu',
  em: 'Em',
  rel: 'Relação',
  para: 'Destino',
  estado: 'Situação',
  qualificador: 'Detalhe da relação',
  autor: 'Autoria',
  fonte: 'Fonte',
  escopo: 'Ocasião',
  evento: 'Evento',
  recorte: 'Trecho',
  modo: 'Modo',
  alvos: 'Referências',
  papel: 'Papel',
  obra: 'Obra',
  pontoDeVista: 'Ponto de vista',
  forma: 'Forma usada',
  motivo: 'Motivo',
  preferencia: 'Preferência',
  nota: 'Nota',
  destino: 'Destino',
  detalhes: 'Detalhes',
  alteracoes: 'Alterações',
  revisar: 'Trechos a revisar',
  base: 'Versão de base',
  revision: 'Versão',
  trecho: 'Passagem',
  relato: 'Relato',
  id: 'Referência',
  expectedRevision: 'Versão de origem',
  kind: 'Registro',
  body: 'Conteúdo',
};

const FICHA_CLASS_LABELS: Record<string, string> = {
  pessoa: 'Pessoa',
  animal: 'Animal',
  personagem: 'Personagem',
  divindade: 'Divindade',
  'ser espiritual': 'Ser espiritual',
  grupo: 'Grupo',
  lugar: 'Lugar',
  'meio de comunicação': 'Meio de comunicação',
  'ambiente virtual': 'Ambiente virtual',
  data: 'Data',
  periodo: 'Período',
  idade: 'Idade',
  semestre: 'Semestre',
  recorrencia: 'Recorrência',
  nascimento: 'Nascimento',
  objeto: 'Objeto',
  obra: 'Obra',
  conceito: 'Conceito',
  'proposição': 'Proposição',
  alimento: 'Alimento',
  'símbolo': 'Símbolo',
  'prática': 'Prática',
};

const PERSPECTIVE_LABELS: Record<string, string> = {
  lembranca: 'Lembrança',
  relato: 'Relato de outra pessoa',
  interpretacao: 'Interpretação',
  hipotese: 'Hipótese',
  ficcao: 'Ficção',
};

const ROLE_LABELS: Record<string, string> = {
  participou: 'Participou',
  mencionada: 'Foi mencionado',
  'presenca sentida': 'Presença sentida',
  personagem: 'Personagem de uma obra',
  autoria: 'Autoria',
  dedicatoria: 'Dedicatória',
  'na obra': 'Na obra',
  'em aberto': 'Em aberto',
  lugar: 'Lugar',
  meio: 'Meio de comunicação',
  cenario: 'Cenário da obra',
  periodo: 'Período',
  data: 'Data precisa',
  recorrencia: 'Recorrência',
  'epoca aproximada': 'Época aproximada',
  'data relativa': 'Data relativa',
  'na cena': 'Na cena',
  obra: 'Obra',
  assunto: 'Assunto',
  instrumento: 'Instrumento',
  ideia: 'Ideia',
  'conceito na obra': 'Conceito na obra',
  'outro papel': 'Outro papel',
};

const MENTION_LABELS: Record<LabelAxis,string> = {
  quem: 'Foi mencionado', onde: 'Só foi citado', quando: 'Época mencionada', oque: 'Foi mencionado',
};

const RELATION_LABELS: Record<string, string> = {
  subtipo: 'É tipo de',
  exemplar: 'É exemplar de',
  dentro: 'Está dentro de',
  parte: 'Faz parte de',
  'faz parte de': 'Faz parte de',
  antes: 'Aconteceu antes de',
  depois: 'Aconteceu depois de',
  'aconteceu antes de': 'Aconteceu antes de',
  'aconteceu depois de': 'Aconteceu depois de',
  durante: 'Aconteceu durante',
  'mesma ocasiao': 'Na mesma ocasião de',
  lembrei: 'Lembrei a partir de',
  relacionado: 'Relacionado a',
  evoca: 'Evoca',
  onde: 'Onde',
  inspirou: 'Inspirou',
  inspira: 'Inspirou',
  contem: 'Contém',
  'contém': 'Contém',
  inclui: 'Inclui',
  tipo: 'É tipo de',
  'fica em': 'Fica em',
};

const INVERSE_RELATIONS: Record<string, string> = {
  antes: 'Aconteceu depois de',
  depois: 'Aconteceu antes de',
  parte: 'Inclui',
  'faz parte de': 'Inclui',
  dentro: 'Inclui',
  'fica em': 'Inclui',
  subtipo: 'Tem como subtipo',
  exemplar: 'Tem como exemplar',
  tipo: 'Tem como tipo',
  lembrei: 'Lembrança derivada',
  inspirou: 'Inspirado por',
  inspira: 'Inspirado por',
  contem: 'Contido em',
  'contém': 'Contido em',
  inclui: 'Faz parte de',
  evoca: 'Evoca',
  relacionado: 'Relacionado a',
  durante: 'Aconteceu durante',
  'mesma ocasiao': 'Na mesma ocasião de',
};

const RELATION_STATE_LABELS: Record<string, string> = {
  afirmado: 'Confirmada',
  confirmado: 'Confirmada',
  afirmacao: 'Confirmada',
  hipotese: 'Hipótese',
};

const INTERNAL_NOTE_CLASSES = new Set(['observacao', 'significado', 'descricao', 'interpretacao']);
const hasOwn = (map: object, key: PropertyKey): boolean => Object.hasOwn(map, key);
const ownValue = (map: Record<string, string>, key: string): string | undefined =>
  hasOwn(map, key) ? map[key] : undefined;

function cleanText(value: unknown, fallback = ''): string {
  const raw = String(value ?? '').replace(/\s+/g, ' ').trim();
  return raw || fallback;
}

/** Preserva texto humano livre sem transformar identificadores em frases. */
export function freeLabel(value: unknown, fallback = ''): string {
  return cleanText(value, fallback);
}

export function entryKindLabel(kind: unknown): string {
  return ownValue(KIND_LABELS, String(kind ?? '').trim()) ?? 'Registro';
}

export function fieldLabel(field: unknown, fallback = 'Informação adicional'): string {
  return ownValue(FIELD_LABELS, String(field ?? '').trim()) ?? fallback;
}

export function fichaTypeLabel(tipo: unknown): string {
  return tipo === true ? 'Tipo' : 'Em particular';
}

export function fichaClassLabel(value: unknown): string {
  const raw = cleanText(value);
  if (!raw) return '';
  return ownValue(FICHA_CLASS_LABELS, raw) ?? raw;
}

export function perspectiveLabel(value: unknown): string {
  const raw = cleanText(value);
  if (!raw) return 'Sem classificação';
  return ownValue(PERSPECTIVE_LABELS, raw) ?? 'Outra perspectiva';
}

export function roleLabel(value: unknown, axis?: LabelAxis): string {
  const raw = cleanText(value);
  if (!raw) return 'Papel não informado';
  const contextual = raw === 'mencionada' && axis ? ownValue(MENTION_LABELS, axis) : undefined;
  return contextual ?? ownValue(ROLE_LABELS, raw) ?? 'Outro papel';
}

export function relationLabel(value: unknown): string {
  const raw = cleanText(value);
  if (!raw) return 'Ligação';
  return ownValue(RELATION_LABELS, raw) ?? raw;
}

export function inverseRelationLabel(value: unknown): string {
  const raw = cleanText(value);
  if (!raw) return 'Ligação';
  return ownValue(INVERSE_RELATIONS, raw) ?? relationLabel(raw);
}

export function relationStateLabel(value: unknown): string {
  const raw = cleanText(value);
  if (!raw) return '';
  return ownValue(RELATION_STATE_LABELS, raw) ?? 'Situação registrada';
}

export function isInternalNoteClass(value: unknown): boolean {
  return INTERNAL_NOTE_CLASSES.has(cleanText(value));
}

function isHiddenNoteClass(value: unknown): boolean {
  const raw = cleanText(value);
  return !raw || isInternalNoteClass(raw) || isQuestionKey(raw);
}

/** Nome humano livre da nota; códigos internos e antigos ficam ausentes. */
export function noteClassLabel(value: unknown): string {
  return isHiddenNoteClass(value) ? '' : freeLabel(value);
}

export function noteClassForSave(input: unknown): string {
  return noteClassLabel(input) || DEFAULT_NOTE_CLASS;
}
