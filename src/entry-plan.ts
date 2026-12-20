import {ensure} from './errors.ts';
import {links,type Entry,type Change,type Kind,type DraftDetails} from './entries.ts';
import type {Transaction} from './db.ts';

function valid(ok:unknown,message:string): asserts ok { ensure(ok,'VALIDATION',message); }
function exact(text:string,r:any){
  valid(r.ate>r.de&&r.ate<=Array.from(text).length&&Array.from(text).slice(r.de,r.ate).join('')===r.trecho,'Confira a passagem na versão indicada.');
}
function move(previous:string,next:string,range:any){
  if(!range||/^(?:eu|el[ea]s?|nós|a gente|lá|ali|aqui|então|iss[oa]|amb[oa]s)$/iu.test(range.trecho.trim()))return;
  const unique=(s:string)=>s.indexOf(range.trecho)>=0&&s.indexOf(range.trecho,s.indexOf(range.trecho)+1)<0;
  if(!unique(previous)||!unique(next))return;
  const context=(s:string)=>{
    const [a,b]=s.split(range.trecho);
    return [a.split(/[.!?…\r\n]/u).at(-1)!.trimStart(),b.split(/[.!?…\r\n]/u)[0].trimEnd()];
  };
  if(context(previous).some((s,i)=>context(next)[i]!==s))return;
  const de=Array.from(next.slice(0,next.indexOf(range.trecho))).length;
  return {...range,de,ate:de+Array.from(range.trecho).length};
}

function detach(entry:Entry,id:string){
  const b=structuredClone(entry.body);
  if(entry.kind==='evento'){b.fontes=b.fontes.filter((s:any)=>s.relato!==id);if(!b.fontes.length)delete b.fontes;return b;}
  if(entry.kind==='marca'&&b.evento!==id){
    b.alvos=b.alvos.filter((a:any)=>a.id!==id);
    for(const a of b.alvos)if(a.obra===id)delete a.obra;
    valid(b.modo!=='duvida'||b.alvos.length!==1,'Resolva a dúvida ou retire a marca inteira.');
    return b.alvos.length?b:null;
  }
  if(entry.kind==='rascunho'&&b.destino!==id&&b.detalhes){
    const d:DraftDetails=b.detalhes;
    d.alteracoes=d.alteracoes.filter(c=>c.id!==id&&!links(c).some(([,target])=>target===id));
    if(d.revisar)d.revisar=d.revisar.filter(r=>d.alteracoes.some(c=>c.id===r.id));
    return b;
  }
  if(entry.kind==='ficha'&&b.pessoa===id){delete b.pessoa;return b;}
  return null;
}
const positive=(b:any)=>!b.estado||['afirmado','confirmado','afirmacao'].includes(b.estado);
const relations=['parte','dentro','antes','subtipo','exemplar'];
function noCycles(rows:Entry[]){
  for(const family of [['parte','dentro','subtipo','exemplar'],['antes']]){
    const edges=new Map<string,string[]>(),visiting=new Set<string>(),seen=new Set<string>();
    for(const {body:b} of rows)if(positive(b)&&family.includes(b.rel))edges.set(b.de,[...edges.get(b.de)??[],b.para]);
    function visit(id:string){
      if(seen.has(id))return;
      valid(!visiting.has(id),'A ligação fecharia um ciclo.');
      visiting.add(id);for(const to of edges.get(id)??[])visit(to);
      visiting.delete(id);seen.add(id);
    }
    for(const id of edges.keys())visit(id);
  }
}

export async function planEntries(db:Transaction,p:string,input:Change[]){
  const changed=new Map<string,Change>(),original=new Map<string,Entry>();
  const pending:string[]=[];
  for(const c of input){valid(!changed.has(c.id),'Uma alteração por registro no conjunto.');changed.set(c.id,structuredClone(c));}
  async function load(ids:string[],incoming=false){
    if(!ids.length)return;
    const found=await db.query<Entry>(`select id,kind,revision,body from um.entries where profile_id=$1 and
     (id=any($2::uuid[]) ${incoming?'or id in(select source_id from um.entry_links where profile_id=$1 and target_id=any($2::uuid[]))':''})`,[p,ids]);
    for(const row of found.rows)original.set(row.id,row);
  }
  await load([...changed.keys()],true);
  const required=new Set<string>();
  function current(id:string):Entry|undefined{
    const c=changed.get(id);
    return c?c.body?{kind:c.kind,id,body:c.body,revision:c.expectedRevision+1}:undefined:original.get(id);
  }
  function requireEntry(id:string,...kinds:Kind[]){
    const row=current(id);
    ensure(row,'FORBIDDEN','Vínculo indisponível neste perfil.',403);
    valid(!kinds.length||kinds.includes(row.kind),'Tipo de vínculo incompatível.');
    required.add(id);return row;
  }
  for(const c of input){
    const old=original.get(c.id);
    if(!old&&c.expectedRevision)ensure(false,'FORBIDDEN','Registro indisponível neste perfil.',403);
    ensure((old?.revision??0)===c.expectedRevision,'CONFLICT','O registro mudou. Reabra para comparar.',409);
    valid(old?old.kind===c.kind:c.body!==null,'O tipo de registro não pode mudar.');
    if(c.kind==='evento'&&old&&c.body&&old.body.texto!==c.body.texto){
      for(const m of original.values())if(m.kind==='marca'&&m.body.evento===c.id&&!changed.has(m.id)){
        const recorte=move(old.body.texto,c.body.texto,m.body.recorte);
        if(!recorte||m.body.modo==='duvida')pending.push(m.id);
        else changed.set(m.id,{kind:'marca',id:m.id,expectedRevision:m.revision,body:{...m.body,recorte}});
      }
    }
  }
  if(pending.length)return {status:'esclarecer' as const,pendencias:pending};
  // Deleting a source only detaches its citations. Cascades are part of the reviewed plan.
  const removed=input.filter(c=>!c.body).map(c=>c.id),initial=removed.length,explicit=new Set(input.map(c=>c.id));
  for(let i=0;i<removed.length;i++){
    const id=removed[i];
    if(i>=initial)await load([id],true);
    for(const row of original.values()){
      const active=current(row.id);
      if(!active||explicit.has(row.id)||!links(active).some(([,t])=>t===id))continue;
      const body=detach(active,id);
      changed.set(row.id,{id:row.id,kind:row.kind,expectedRevision:row.revision,body});
      if(!body)removed.push(row.id);
    }
  }
  const changes=[...changed.values()];
  const related=changes.flatMap(c=>links(c).map(([,t])=>t));
  await load([...new Set(related)],true);
  // Validate existing incoming references as well, e.g. a work becoming a different category.
  const check=[...new Set([...changed.keys(),...original.keys()])].map(current).filter((e):e is Entry=>!!e&&
    (changed.has(e.id)||links(e).some(([,t])=>changed.has(t))||e.kind==='marca'&&related.includes(e.body.evento)));
  await load([...new Set(check.flatMap(e=>links(e).map(([,t])=>t)).filter(t=>!current(t)))]);
  const slots=new Set<string>(),targets=new Set<string>();
  for(const e of check){
    const b=e.body;
    if(e.kind==='marca'){
      const scene=requireEntry(b.evento,'evento');
      if(b.recorte)exact(scene.body.texto,b.recorte);
      valid(b.modo!=='duvida'||b.alvos.length>1,'Indique as alternativas em dúvida.');
      const axis=new Set<string>(),used=new Set<string>();
      for(const a of b.alvos){
        const ref=requireEntry(a.id,'ficha');
        axis.add(ref.body.eixo);
        const key=JSON.stringify([a.id,a.papel,a.obra,a.pontoDeVista]);
        valid(!used.has(key)&&!targets.has(a.alvoId),'Alvo repetido.');used.add(key);targets.add(a.alvoId);
        if(a.obra)valid(requireEntry(a.obra,'ficha').body.classe==='obra','Escolha a obra.');
        if(a.forma)valid(a.forma===ref.body.nome||ref.body.nomes?.includes(a.forma),'Forma ausente da ficha.');
      }
      valid(axis.size===1,'Use uma marca por eixo.');
      if(b.recorte){
        const slot=[scene.id,...axis,b.recorte.de,b.recorte.ate].join('/');
        valid(!slots.has(slot),'Reúna os alvos na mesma ocorrência.');slots.add(slot);
      }
    }
    if(e.kind==='evento')for(const r of b.fontes??[]){
      const source=requireEntry(r.relato,'relato');
      const text=source.revision===r.revision?source.body.texto:(await db.query("select body->>'texto' as t from um.entry_versions where profile_id=$1 and id=$2 and revision=$3",[p,r.relato,r.revision])).rows[0]?.t;
      valid(text,'Revisão de origem indisponível.');exact(text,r);
    }
    if(e.kind==='ficha'){
      valid(!b.eu||b.eixo==='quem'&&!b.tipo,'O titular precisa ser uma pessoa específica.');
      valid(!b.tipo||b.eixo!=='quando','Ocasião não é um tipo.');
      if(b.pessoa)valid(requireEntry(b.pessoa,'ficha').body.eixo==='quem'&&b.pessoa!==e.id,'Indique de quem é a idade.');
      if(b.ate!=null)valid(b.ate>b.de,'Confira os limites da idade.');
      if(b.fim)valid(b.inicio&&b.inicio<b.fim,'O fim é exclusivo e deve ser posterior ao início.');
      if(b.semestre)valid(b.ano,'Informe o ano.');
    }
    if(e.kind==='nota')requireEntry(b.em,'relato','evento','ficha','marca','ligacao');
    if(e.kind==='rascunho'){
      if(b.destino)requireEntry(b.destino,b.classe);
      const d:DraftDetails|undefined=b.detalhes;
      if(d){
        valid(b.classe==='evento'&&(!b.destino||b.destino===d.evento),'Confira a cena deste rascunho.');
        const ids=new Set([e.id,d.evento]);
        for(const c of d.alteracoes){
          valid(!ids.has(c.id),'Detalhe repetido no rascunho.');ids.add(c.id);
          if(c.expectedRevision){
            const stored=requireEntry(c.id,c.kind);
            if(c.kind==='marca')valid(stored.body.evento===d.evento,'Marcação de outro evento.');
            if(c.kind==='nota')valid(stored.body.em===d.evento,'Nota de outro evento.');
          }else valid(c.body,'O detalhe ainda não existe.');
          if(!c.body)continue;
          if(c.kind==='marca'){
            valid(c.body.evento===d.evento,'A marcação pertence a outra cena.');
            if(c.body.recorte)exact(b.texto,c.body.recorte);
          }
          if(c.kind==='nota')valid(c.body.em===d.evento,'A nota pertence a outra cena.');
          if(c.kind==='ligacao')valid(c.body.de===d.evento&&!c.expectedRevision,'Confira a ligação do rascunho.');
        }
        for(const [role,target] of links(e))if(role==='referencia')requireEntry(target,'evento','ficha');
      }
    }
    if(e.kind==='ligacao'){
      valid(b.de!==b.para,'Ligação circular.');
      const a=requireEntry(b.de,'evento','ficha'),z=requireEntry(b.para,'evento','ficha');
      if(b.escopo)requireEntry(b.escopo,'evento');
      if(b.rel==='parte')valid(a.kind==='evento'&&z.kind==='evento','Componha eventos.');
      if(['exemplar','subtipo','dentro'].includes(b.rel)){
        valid(a.kind==='ficha'&&z.kind==='ficha'&&a.body.eixo===z.body.eixo,'Escolha fichas do mesmo eixo.');
        if(b.rel!=='dentro')valid(z.body.tipo&&a.body.tipo===(b.rel==='subtipo'),'Confira tipo e exemplar.');
      }
    }
  }
  if(changes.some(c=>c.kind==='ligacao'&&c.body&&relations.includes(c.body.rel))){
    const rows=(await db.query<Entry>("select id,body from um.entries where profile_id=$1 and kind='ligacao' and body->>'rel'=any($2)",[p,relations])).rows;
    noCycles([...rows.filter(r=>!changed.has(r.id)),...check.filter(e=>e.kind==='ligacao'&&changed.has(e.id))]);
  }
  return {status:'ok' as const,changes,before:changes.flatMap(c=>original.get(c.id)??[]),dependencies:[...required].sort().map(id=>[id,current(id)!.revision])};
}
