import {noteClassLabel,relationLabel} from './entry-labels.ts';
import type {Kind} from './entries.ts';

/** Entradas que podem integrar um contexto autorizado. Rascunhos nunca são aprovados. */
export const approvedEntryKinds = ['relato','evento','ficha','marca','ligacao','nota'] as const;
export type ApprovedKind = typeof approvedEntryKinds[number];
export const projectionTextLimit=500;

export function isApprovedEntryKind(kind: string): kind is ApprovedKind {
  return (approvedEntryKinds as readonly string[]).includes(kind);
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function clipPoints(text: string, limit: number): string {
  const points = Array.from(text);
  return points.length <= limit ? text : points.slice(0, limit).join('');
}

function preferenceLabel(preference: any): string {
  if (!preference || typeof preference !== 'object') return '';
  const kind = preference.tipo === 'gosto' ? 'Gosto' : preference.tipo === 'interesse' ? 'Interesse' : preference.tipo === 'evito' ? 'Evito' : clean(preference.tipo);
  const note = clean(preference.nota);
  return kind ? (note ? `${kind}: ${note}` : kind) : note;
}

/**
 * Texto mínimo do recorte aprovado. Omite IDs de vizinhos, fontes, obras e
 * vínculos familiares; o titular confere este texto exato na prévia.
 */
export function entryProjectionText(kind: Kind | string, body: any, limit = projectionTextLimit): string {
  if (!body || typeof body !== 'object') return '';
  let text = '';
  switch (kind) {
    case 'relato':
    case 'evento':
    case 'nota':
      text = typeof body.texto === 'string' ? body.texto : '';
      break;
    case 'ficha':
      text = typeof body.nome === 'string' ? body.nome : '';
      break;
    case 'marca': {
      const lines: string[] = [];
      for (const target of Array.isArray(body.alvos) ? body.alvos : []) {
        if (!target || typeof target !== 'object') continue;
        const parts = [clean(target.papel), clean(target.forma), clean(target.pontoDeVista), preferenceLabel(target.preferencia)].filter(Boolean);
        if (parts.length) lines.push(parts.join(' · '));
      }
      text = lines.join('\n');
      break;
    }
    case 'ligacao': {
      const parts = [clean(body.rel), clean(body.qualificador), clean(body.estado), clean(body.autor), clean(body.fonte)].filter(Boolean);
      text = parts.join(' · ');
      break;
    }
  }
  return clipPoints(text, limit);
}

export function projectionLabel(kind: string): string {
  return ({relato:'Relato aprovado',evento:'Evento aprovado',ficha:'Ficha aprovada',marca:'Marcação aprovada',ligacao:'Ligação aprovada',nota:'Nota aprovada'} as Record<string,string>)[kind] ?? 'Entrada aprovada';
}

/** Rótulo curto para a lista de candidatos do próprio titular. */
export function entryLabel(kind: Kind | string, body: any): string {
  if (!body || typeof body !== 'object') return kind === 'ficha' ? 'Ficha' : 'Registro do repertório';
  switch (kind) {
    case 'relato': return clean(body.titulo) || 'Relato';
    case 'evento': return clean(body.titulo) || 'Evento';
    case 'ficha': return clean(body.nome) || 'Ficha';
    case 'marca': return 'Marcação';
    case 'ligacao': return clean(body.rel) ? `Ligação · ${relationLabel(body.rel)}` : 'Ligação';
    case 'nota': return ['Nota',noteClassLabel(body.classe)].filter(Boolean).join(' · ');
    case 'rascunho': return clean(body.titulo) || 'Rascunho';
    default: return 'Registro do repertório';
  }
}

/** Prévia curta na lista do titular; deriva do mesmo texto mínimo autorizável. */
export function entryPreview(kind: Kind | string, body: any, limit = 240): string {
  return entryProjectionText(kind, body, limit).replace(/\s+/g, ' ').trim();
}

export type ProjectedEntry={
  id:string;
  kind:ApprovedKind;
  revision:number;
  value:string;
  provenance:{origin:'entry';meaning:'declared_not_mastery';confirmedByStudent:true;questionPrompt:string;entryKind:ApprovedKind;entryRevision:number};
};

export function projectionItem(id:string,kind:ApprovedKind,revision:number,value:string):ProjectedEntry{
  return {id,kind,revision,value,provenance:{origin:'entry',meaning:'declared_not_mastery',confirmedByStudent:true,questionPrompt:projectionLabel(kind),entryKind:kind,entryRevision:revision}};
}
