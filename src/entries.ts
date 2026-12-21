import {isQuestionKey} from './entry-category.ts';
import {z} from 'zod';
import {id,revision} from './contracts.ts';

export const entryKind=z.enum(['relato','evento','ficha','marca','ligacao','nota','rascunho']);
export type Kind=z.infer<typeof entryKind>;
export type Entry={id:string;kind:Kind;revision:number;body:any};
export type Change={id:string;kind:Kind;expectedRevision:number;body:any|null};
const text=z.string().max(1500000).refine(s=>!/[\u0000\uD800-\uDFFF]/u.test(s));
const exact=text.refine(s=>!!s.trim(),'Preencha o texto.');
const label=z.string().max(1000).refine(s=>!/[\u0000\uD800-\uDFFF]/u.test(s)).refine(s=>!!s.trim());
const opt=text.optional();
const point=z.number().int().nonnegative();
const range=z.strictObject({de:point,ate:point,trecho:exact});
const target=z.strictObject({
  alvoId:id,id,papel:label,obra:id.optional(),pontoDeVista:opt,forma:opt,
  preferencia:z.strictObject({tipo:z.enum(['gosto','interesse','evito']),nota:opt}).optional()
});
const story=z.strictObject({titulo:label,texto:exact});
const records={
  relato:story,
  evento:story.extend({significado:opt,perspectiva:opt,fontes:z.array(range.extend({relato:id,revision,motivo:opt})).max(500).optional()}),
  ficha:z.strictObject({eixo:z.enum(['quem','onde','quando','oque']),classe:label,nome:label,tipo:z.boolean(),pista:opt,
    nomes:z.array(label).max(250).optional(),eu:z.boolean().optional(),de:point.optional(),ate:point.optional(),pessoa:id.optional(),
    estimativa:z.boolean().optional(),ano:z.number().int().min(1).max(9999).optional(),semestre:z.union([z.literal(1),z.literal(2)]).optional(),
    inicio:z.iso.date().optional(),fim:z.iso.date().optional()}),
  marca:z.strictObject({evento:id,recorte:range.nullable(),modo:z.enum(['conjunto','duvida']),alvos:z.array(target).min(1).max(250)}),
  ligacao:z.strictObject({de:id,para:id,rel:label,escopo:id.optional(),estado:opt,qualificador:opt,autor:opt,fonte:opt}),
  nota:z.strictObject({em:id,texto:exact,classe:label.refine(s=>!isQuestionKey(s),'Use uma categoria em palavras.')}),
};
const shape={id,expectedRevision:point};
const recordChange=<K extends keyof typeof records>(kind:K)=>z.strictObject({...shape,kind:z.literal(kind),body:records[kind].nullable()});
const detailChange=z.discriminatedUnion('kind',[recordChange('ficha'),recordChange('marca'),recordChange('nota'),recordChange('ligacao')]);
const details=z.strictObject({
  evento:id,perspectiva:opt,alteracoes:z.array(detailChange).max(999),
  revisar:z.array(z.strictObject({id,trecho:text})).max(999).optional()
});
export interface DraftDetails {evento:string;perspectiva?:string;alteracoes:Change[];revisar?:{id:string;trecho:string}[]}
const bodies={...records,rascunho:z.strictObject({
  titulo:text,texto:text,destino:id.optional(),classe:z.enum(['relato','evento']),significado:opt,
  base:point.optional(),detalhes:details.optional()
})};
// Expose the same discriminated contracts in the MCP catalog and the application.
const variant=<K extends Kind>(kind:K)=>z.strictObject({...shape,kind:z.literal(kind),body:bodies[kind].nullable()});
export const changes=z.array(z.discriminatedUnion('kind',[
  variant('relato'),variant('evento'),variant('ficha'),variant('marca'),variant('ligacao'),variant('nota'),variant('rascunho')
])).min(1).max(1000);

const profile={profileId:id},write={...profile,operationId:id},page={cursor:id.optional(),limit:z.number().int().min(1).max(200).optional()};
const seal=z.string().regex(/^[0-9a-f]{64}$/);
const query=z.strictObject({ficha:id.optional(),obra:id.optional(),papel:label.optional(),nome:label.optional(),pontoDeVista:label.optional(),
  perspectiva:label.optional(),texto:label.optional(),incertas:z.boolean().optional(),descendentes:z.boolean().optional(),
  contidos:z.boolean().optional(),herdar:z.boolean().optional(),rel:label.optional(),estado:label.optional(),eixo:bodies.ficha.shape.eixo.optional()});
export const entrySchemas={
  repertoire_list:z.strictObject({...profile,...page,kind:entryKind.optional(),relatedId:id.optional(),text:label.optional()}),
  repertoire_get:z.strictObject({...profile,id,revision:revision.optional()}),
  repertoire_history:z.strictObject({...profile,id,before:revision.optional()}),
  repertoire_read:z.strictObject({...profile,id,revision,offset:point,limit:z.number().int().positive().max(16000).optional()}),
  repertoire_search:z.strictObject({...profile,...page,query}),
  repertoire_preview:z.strictObject({...profile,changes}),
  repertoire_apply:z.strictObject({...write,changes,seal:seal.optional()}),
  repertoire_undo:z.strictObject({...write,targetOperationId:id}),
  repertoire_grant:z.strictObject({...write,clientId:id,permission:z.enum(['read','write','revoke']),sourceId:id.optional(),sourceRevision:revision.optional()}),
  repertoire_permissions:z.strictObject(profile),
  repertoire_confirm:z.strictObject({...write,seal}),
  repertoire_cancel:z.strictObject({...write,seal})
};
export const entryAppOnly=['repertoire_grant','repertoire_permissions','repertoire_confirm'] as const;
export const entryReads=new Set(['repertoire_list','repertoire_get','repertoire_history','repertoire_read','repertoire_search','repertoire_preview','repertoire_permissions']);
export function links({kind,body:b}:Pick<Entry,'kind'|'body'>):[string,string][]{
  const out:[string,string][]=[];
  const add=(role:string,target?:string)=>{if(target&&!out.some(([r,t])=>r===role&&t===target))out.push([role,target]);};
  if(!b)return out;
  switch(kind){
    case 'evento': for(const s of b.fontes??[])add('relato',s.relato);break;
    case 'marca': add('evento',b.evento);for(const a of b.alvos){add('ficha',a.id);add('obra',a.obra);}break;
    case 'ligacao': add('de',b.de);add('para',b.para);add('escopo',b.escopo);break;
    case 'nota': add('em',b.em);break;
    case 'ficha': add('pessoa',b.pessoa);break;
    case 'rascunho': {
      add('destino',b.destino);
      const d:DraftDetails|undefined=b.detalhes;
      if(!d)break;
      const local=new Set(d.alteracoes.filter(c=>!c.expectedRevision).map(c=>c.id));
      for(const c of d.alteracoes){
        if(c.expectedRevision)add('edicao',c.id);
        for(const [,target] of links(c))if(target!==d.evento&&!local.has(target))add('referencia',target);
      }
      break;
    }
  }
  return out;
}
