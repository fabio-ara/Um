import {createHash} from 'node:crypto';
import {ensure} from './errors.ts';
export type PrivateInput={formato:string;versao:number;politica:Record<string,boolean>;fontes:any[];referencias:any[];registros:any[];fases:any[];relacoes:any[];gruposDeLeitura:any[]};
const ok=(v:unknown)=>ensure(v,'PRIVATE_INPUT','Entrada privada inválida. Confira estrutura, integridade e cobertura localmente.',400);
const text=(v:unknown)=>typeof v==='string'&&v.trim().length>0;
export function validatePrivateInput(value:unknown):PrivateInput{
 const x=value as PrivateInput;ok(x&&x.formato==='um-entrada-privada/2'&&x.versao===1);
 ok(JSON.stringify(x).length<=4000000);
 const p=x.politica;ok(p?.privadoPorPadrao===true&&p.concederAcesso===false&&p.enviarParaAutoria===false&&p.fundirPorNome===false&&p.alterarPerfilAutomaticamente===false);
 const ids=(rows:any[])=>{ok(Array.isArray(rows)&&rows.length<=5000);const s=new Set<string>();for(const r of rows){ok(r&&text(r.id)&&r.id.length<=200&&!s.has(r.id));s.add(r.id);}return s;};
 const sources=ids(x.fontes),refs=ids(x.referencias),records=ids(x.registros),phases=ids(x.fases);ids(x.gruposDeLeitura);ok(sources.size&&records.size&&Array.isArray(x.relacoes));
 ok(x.referencias.filter(q=>q.tipo==='titular').length<=1);
 const included=new Set(x.registros.filter(r=>r.acao==='incorporar_privado').map(r=>r.id)),contextRefs=new Set(x.referencias.filter(r=>r.acao==='conferir_existente_sem_criar').map(r=>r.id));
 for(const s of x.fontes){ok(text(s.texto)&&createHash('sha256').update(s.texto,'utf8').digest('hex')===s.sha256);let end=0;const n=Array.from(s.texto).length;
  for(const t of x.registros.map(r=>r.trecho).filter(t=>t?.fonte===s.id).sort((a,b)=>a.de-b.de)){ok(Number.isSafeInteger(t.de)&&t.de===end&&Number.isSafeInteger(t.ate)&&t.ate>t.de&&t.ate<=n);end=t.ate;}ok(end===n);
 }
 for(const r of x.registros){ok(sources.has(r.trecho?.fonte)&&text(r.leitura)&&(r.fase==null||phases.has(r.fase))&&['incorporar_privado','somente_contexto'].includes(r.acao));ok(r.historia===undefined||text(r.historia)&&r.historia.length<=200);ok(r.titulo===undefined||typeof r.titulo==='string'&&r.titulo.length<=500);ok([undefined,'memory','hypothesis','reported','interpretation','unspecified'].includes(r.natureza));ok(Array.isArray(r.vinculos)&&r.vinculos.every((l:any)=>refs.has(l.ref)&&text(l.papel)&&(!included.has(r.id)||!contextRefs.has(l.ref))));}
 for(const r of [...x.fases,...x.referencias,...x.relacoes])ok(Array.isArray(r.origem)&&r.origem.length&&r.origem.every((v:any)=>records.has(v)));
 for(const r of x.referencias)ok(text(r.rotulo)&&text(r.tipo)&&[undefined,'conferir_existente_sem_criar'].includes(r.acao)&&(!r.apelidos||Array.isArray(r.apelidos)&&r.apelidos.every(text)));
 for(const r of x.relacoes)ok(refs.has(r.de)&&refs.has(r.para)&&!contextRefs.has(r.de)&&!contextRefs.has(r.para)&&text(r.relacao));
 const order=x.gruposDeLeitura.flatMap(g=>{ok(Array.isArray(g.ordem));return g.ordem;});ok(new Set(order).size===order.length&&order.length===included.size&&order.every(v=>included.has(v)));
 return x;
}
