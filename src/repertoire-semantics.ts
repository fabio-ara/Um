import catalog from './repertoire-semantic-fields.json' with {type:'json'};
export type SemanticField={key:string;label:string;section:string;scope:string;order:number;version:number};
export const semanticSections=[['about','O que conheço'],['experience','Lembranças e significado'],['connections','Pessoas e convivência'],['places','Lugares'],['context','Identificação'],['preference','Preferências de estudo'],['theme','Minha relação com o tema'],['other','Outros registros']] as const;
/** Classification uses the declared field, never the words of a personal account.
 * The database persists the same metadata. This fallback also reads old offline drafts. */
export function semanticField(item:any):SemanticField{
 if(item.semantic?.version===3)return item.semantic;
 const p=item.provenance??{},key=p.entryMemory?'entry.memory':p.fieldId??p.questionId??item.question_key??'unknown';
 return (catalog as Record<string,SemanticField>)[key]??{key,label:p.questionPrompt??'O que você contou',section:p.aspectId&&!p.fieldId?'control':'other',scope:p.aspectId&&!p.fieldId?'control':'item',order:9999,version:3};
}
export const isOrdinaryFragment=(item:any)=>semanticField(item).scope==='item'&&!item.readingCovered;
