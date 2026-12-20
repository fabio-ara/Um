import {eventDetails,restoreDetails} from './event-draft.ts';
import type {Entry,Kind,Change,DraftDetails} from '../entries.ts';
import {mountConnections} from './connections.ts';
import './records.css';

type Api=(task:string,args:Record<string,any>)=>Promise<any>;
type Opts={
  profileLabel?:string;
  profileId:string;
  api:Api;
  store?:unknown;
  onExit?:()=>void;
  onBackChange?:(back:(()=>void)|null)=>void;
};
type Axis='quem'|'onde'|'quando'|'oque';
type Screen=
  |{v:'write'}
  |{v:'event';id:string}
  |{v:'ref';id:string}
  |{v:'list';tab:'eventos'|'fichas'|'relatos'}
  |{v:'relato';id:string}
  |{v:'redacao'}
  |{v:'map'};
type Preferencia={tipo:'gosto'|'interesse'|'evito';nota?:string};
type Alvo={
  alvoId:string;
  id:string;
  papel:string;
  obra?:string;
  pontoDeVista?:string;
  forma?:string;
  preferencia?:Preferencia;
};
type Recorte={de:number;ate:number;trecho:string};
type FichaBody={
  eixo:Axis;
  classe:string;
  nome:string;
  tipo:boolean;
  pista?:string;
  nomes?:string[];
  eu?:boolean;
  de?:number;
  ate?:number;
  pessoa?:string;
  estimativa?:boolean;
  ano?:number;
  semestre?:1|2;
  inicio?:string;
  fim?:string;
};
type EventoBody={
  titulo:string;
  texto:string;
  significado?:string;
  perspectiva?:string;
  fontes?:{relato:string;revision:number;de:number;ate:number;trecho:string;motivo?:string}[];
};
type RelatoBody={titulo:string;texto:string};
type MarcaBody={evento:string;recorte:Recorte|null;modo:'conjunto'|'duvida';alvos:Alvo[]};
type LigacaoBody={de:string;para:string;rel:string;escopo?:string;estado?:string;qualificador?:string;autor?:string;fonte?:string};
type NotaBody={em:string;texto:string;classe:string};
type RascunhoBody={detalhes?:DraftDetails;titulo:string;texto:string;destino?:string;classe:'relato'|'evento';significado?:string;base?:number};

const AXES:Axis[]=['quem','onde','quando','oque'];
const AXIS_NAME:Record<Axis,string>={quem:'Quem',onde:'Onde',quando:'Quando',oque:'O quê'};
const AXIS_ICON:Record<Axis,string>={quem:'who',onde:'where',quando:'when',oque:'other'};
const PREF_LABEL:Record<string,string>={gosto:'Gosto',interesse:'Tenho interesse',evito:'Evito'};
const PERSPECTIVAS:Record<string,string>={lembranca:'Lembrança',relato:'Relato de outra pessoa',interpretacao:'Interpretação',hipotese:'Hipótese',ficcao:'Ficção'};
const KIND_LABEL:Record<Kind,string>={relato:'Relato',evento:'Evento',ficha:'Ficha',marca:'Marcação',ligacao:'Ligação',nota:'Nota',rascunho:'Rascunho'};
const TIPO_RELS=['subtipo','exemplar','é um tipo de','é exemplar de'];

const ORDER_INV:Record<string,string>={'antes':'Aconteceu depois de','depois':'Aconteceu antes de','parte':'Inclui','durante':'Aconteceu durante','mesma ocasiao':'Na mesma ocasião de','mesma ocasião':'Na mesma ocasião de','faz parte de':'Inclui'};
const TEMPO_LABEL:Record<string,string>={parte:'Faz parte de',antes:'Aconteceu antes de',depois:'Aconteceu depois de',durante:'Aconteceu durante','mesma ocasiao':'Na mesma ocasião de','mesma ocasião':'Na mesma ocasião de'};

const GLYPH:Record<string,string>={
  scene:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
  group:'M7 9h10v10H7zM9 6h10v10M5 12H3v9h10v-2',
  who:'M5 20v-2a7 7 0 0 1 14 0v2M16 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  where:'M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  when:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
  other:'M12 3l9 4.5v9L12 21l-9-4.5v-9zM3 7.5l9 4.5 9-4.5M12 12v9',
  link:'M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 1 0 7 7l2-2',
  plus:'M5 12h14M12 5v14',
  back:'m10 5-7 7 7 7M3 12h18',
  go:'m9 6 6 6-6 6',
  close:'M6 6 18 18M6 18 18 6',
  pen:'m4 16 12-12q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4',
  yes:'m4 12 5 5 11-11',
  more:'M5 6h14M5 12h14M5 18h14',
  detail:'M4 4h16v13H9l-5 4zM8 9h8M8 13h5',
  list:'M3 5h7v6H3zM14 5h7v6h-7zM3 15h7v5H3zM14 15h7v5h-7z',
  heart:'M12 21 4 13C-3 5 7 0 12 7c5-7 15-2 8 6z',
  book:'M12 6c-3-2-6-2-10-2v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-4 0-7 0-10 2v14',
  page:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h4',
  map:'M5 3a3 3 0 1 1 0 6 3 3 0 1 1 0-6ZM19 3a3 3 0 1 1 0 6 3 3 0 1 1 0-6ZM12 15a3 3 0 1 1 0 6 3 3 0 1 1 0-6ZM8 6h8M6 9l5 6m2 0 5-6',
  help:'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20ZM9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v.2',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  tag:'M3 4h9l9 9-8 8-10-10zM8 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  part:'M3 3h18v18H3zM7 7h7v7H7z',
  flag:'M5 4v16M5 4h12l-2 4 2 4H5',
  stand:'M5 4h14v16H5zM9 9h6M9 13h6',
  warning:'M12 3 2 21h20zM12 9v6m0 3v.2',
  cloud:'M7 18a5 5 0 0 1 0-10 6 6 0 0 1 11-1 4.5 4.5 0 0 1 0 11z',
  search:'M11 4a7 7 0 1 1 0 14 7 7 0 1 1 0-14ZM20 20l-4-4'
};

const esc=(t:unknown)=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] as string));
const svg=(name:string)=>name&&GLYPH[name]?'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+GLYPH[name]+'"/></svg>':'';
const picIcon=(axis:string)=>'<span class="pic '+(axis==='oque'?'other':axis)+'">'+svg(AXIS_ICON[axis as Axis]||axis)+'</span>';
const icoBtn=(action:string,icon:string,label:string,extra='')=>'<button type="button" class="ghost icon" data-rec="'+esc(action)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'"'+extra+'>'+svg(icon)+'</button>';
const btn=(action:string,label:string,cls='ghost',icon='')=>'<button type="button" class="'+cls+'" data-rec="'+esc(action)+'">'+(icon?svg(icon):'')+esc(label)+'</button>';
const actionBtn=(action:string,label:string,icon='')=>btn(action,label,'ghost',icon);
const primaryBtn=(action:string,label:string,icon='')=>btn(action,label,'primary',icon);
const dangerBtn=(action:string,label:string)=>btn(action,label,'ghost danger','trash');

const rowHtml=(action:string,title:string,sub='',icon='',cls='',end='go')=>'<button type="button" class="listrow '+cls+'" data-rec="'+esc(action)+'">'+(icon?picIcon(icon):'')+'<span class="text">'+esc(title)+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+(end?svg(end):'')+'</button>';
const stackHtml=(t:string)=>t?'<div class="stack">'+t+'</div>':'';
const lineHtml=(a:string,b='')=>'<div class="between">'+a+b+'</div>';
const noticeHtml=(t:string)=>'<div class="scope">'+esc(t)+'</div>';
const inputHtml=(id:string,label:string,value='',placeholder='')=>'<label for="'+esc(id)+'">'+esc(label)+'</label><input id="'+esc(id)+'" value="'+esc(value)+'" placeholder="'+esc(placeholder)+'" autocomplete="off">';

function uuid():string{
  try{const c=globalThis.crypto as any;if(c?.randomUUID)return c.randomUUID();}catch{}
  const b=new Uint8Array(16);
  try{(globalThis.crypto as any)?.getRandomValues?.(b);}catch{}
  if(!b.some(Boolean))for(let i=0;i<16;i++)b[i]=Math.floor(Math.random()*256);
  b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
  const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
  return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
}
const norm=(t:unknown)=>String(t??'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/\s+/g,' ').trim();
const sameText=(a:unknown,b:unknown)=>norm(a)===norm(b);
const shortText=(t:unknown,n=60)=>{const s=String(t??'');return s.length>n?s.slice(0,n-1)+'…':s;};
const unique=<T,>(arr:T[])=>[...new Set(arr)];
const trimOpt=(t:unknown)=>{const s=String(t??'').trim();return s?s:undefined;};
const clone=<T,>(v:T):T=>v===undefined?v:JSON.parse(JSON.stringify(v));
const elId=(id:string):HTMLElement|null=>document.getElementById(id) as HTMLElement|null;

function parseIso(s:string):Date|null{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;
  const [y,m,d]=s.split('-').map(Number);
  if(y<1||y>9999||m<1||m>12||d<1||d>31)return null;
  const dt=new Date(Date.UTC(y,m-1,d));
  if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d)return null;
  return dt;
}
const isIso=(s:unknown)=>typeof s==='string'&&!!parseIso(s);
const isoOf=(d:Date)=>String(d.getUTCFullYear()).padStart(4,'0')+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');
const addDays=(iso:string,n:number)=>{const d=parseIso(iso);if(!d)return '';d.setUTCDate(d.getUTCDate()+n);return isoOf(d);};
const prevDay=(iso:string)=>addDays(iso,-1);
const nextDay=(iso:string)=>addDays(iso,1);
const brDate=(iso:string)=>{const p=iso.split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:iso;};
const MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];

function quandoDetalhe(f:Partial<FichaBody>|null|undefined){
  if(!f)return '';
  const partes:string[]=[];
  if(f.de!=null||f.ate!=null){
    const de=f.de??0,ate=f.ate??de;
    if(de===0&&ate>0)partes.push('Até os '+ate+(ate===1?' ano':' anos'));
    else if(de===ate)partes.push('Com '+de+(de===1?' ano':' anos'));
    else partes.push('Dos '+de+' aos '+ate+' anos');
  }
  if(f.ano&&f.semestre)partes.push((f.semestre===2?'2º':'1º')+' semestre de '+f.ano);
  else if(f.ano)partes.push(String(f.ano));
  if(f.inicio||f.fim){
    if(f.inicio&&f.fim){
      const ini=f.inicio,fim=f.fim;
      const yIni=ini.slice(0,4),yFim=fim.slice(0,4);
      const fimInc=prevDay(fim);
      if(ini.endsWith('-01-01')&&fim.endsWith('-01-01')&&Number(yFim)===Number(yIni)+1)partes.push(yIni);
      else if(ini.endsWith('-01-01')&&fim.endsWith('-07-01')&&yIni===yFim)partes.push('1º semestre de '+yIni);
      else if(ini.endsWith('-07-01')&&fim.endsWith('-01-01')&&Number(yFim)===Number(yIni)+1)partes.push('2º semestre de '+yIni);
      else if(ini.slice(8,10)==='01'&&fimInc.slice(8,10)===String(new Date(Date.UTC(+yIni,+ini.slice(5,7),0)).getUTCDate()).padStart(2,'0')&&ini.slice(0,7)===fimInc.slice(0,7))partes.push(MESES[+ini.slice(5,7)-1]+' de '+yIni);
      else if(fimInc===ini)partes.push(brDate(ini));
      else partes.push(brDate(ini)+' a '+brDate(fimInc));
    }else if(f.inicio)partes.push(brDate(f.inicio));
    else if(f.fim)partes.push('Até '+brDate(prevDay(f.fim)));
  }
  return (f.estimativa&&partes.length?'≈ ':'')+partes.join(' · ');
}

function corteFrase(t:string):number{
  if(typeof t!=='string'||!t.trim())return -1;
  const abreviacoes=/(?:^|[^\p{L}])(?:sras?|srs?|srtas?|dras?|drs?|profs?|profas?|profª|engs?|pe|sta?|sto|jr|jrs|júnior|av|al|rod|pça|trav|depto|ed|págs?|pág|tel|aprox|ex|esp|etc|obs|art|vol|inc|min|máx|ref|fig|cap|p\.?\s?ex|[a-zà-ú])\.$/iu;
  const continua=/(?:^|\s)(?:e|ou|mas|porque|que|quando|em|na|no|nas|nos|a|o|os|as|de|da|do|das|dos|com|para|pra|por|sobre|entre|até|à|ao|às|aos)$/iu;
  const limpo=t.replace(/“[^”]*”|"[^"]*"|«[^»]*»|‘[^’]*’|\([^()]*\)/gu,b=>b.replace(/[.!?…\r\n\u2028\u2029]+(?![.!?…]|["”’»)]$)/gu,x=>'x'.repeat(x.length)));
  const finais=/([.!?…]+)(["”’»)\]]*)\s+|[\r\n\u2028\u2029]\s*/gu;
  for(const s of limpo.matchAll(finais)){
    const i=(s.index??0)+s[0].length;
    if(i>=limpo.length)continue;
    const antes=limpo.slice(0,s.index).trimEnd(),depois=limpo.slice(i);
    if(!/[\p{L}\p{N}]/u.test(antes))continue;
    if(!/^(?:[—–-]\s*)?["“‘«(¿¡]*[\p{L}\p{N}]/u.test(depois))continue;
    const fim=s[1];
    if(fim==='.'&&(abreviacoes.test(antes+'.')||/^\d+$/u.test(antes)))continue;
    if(/^(?:\.{2,}|…+)$/u.test(fim))continue;
    if(/[,;:\-–—…]$/u.test(antes)||continua.test(antes))continue;
    return i;
  }
  return -1;
}

// Posições canônicas em pontos de código [de, ate); a interface usa UTF-16.

function u16ToCp(text:string,index:number):number{
  let cp=0,i=0;const max=Math.max(0,Math.min(index,text.length));
  while(i<max){const c=text.codePointAt(i)??0;const step=c>0xffff?2:1;if(i+step>max)break;i+=step;cp++;}
  return cp;
}
function cpToU16(text:string,index:number):number{
  let i=0;for(let n=0;n<index&&i<text.length;n++){const c=text.codePointAt(i)??0;i+=c>0xffff?2:1;}
  return i;
}
function recorteDeSpan(text:string,l:number,r:number):Recorte|null{
  if(l<0||r<=l)return null;
  const de=u16ToCp(text,l),ate=u16ToCp(text,r);
  return {de,ate,trecho:Array.from(text).slice(de,ate).join('')};
}
function spanDeRecorte(text:string,rec:Recorte|null|undefined):{l:number;r:number}|null{
  if(!rec)return null;
  const l=cpToU16(text,rec.de),r=cpToU16(text,rec.ate);
  return {l,r};
}

function rewritePositions<T extends {l:number;r:number;review?:boolean;was?:string}>(marks:T[],oldText:string,newText:string){
  if(oldText===newText)return;
  const delta=newText.length-oldText.length;let i=0,j=0;
  const min=Math.min(oldText.length,newText.length);
  while(i<min&&oldText[i]===newText[i])i++;
  while(j<min-i&&oldText[oldText.length-j-1]===newText[newText.length-j-1])j++;
  for(const m of marks){
    if(m.review||m.l<0||m.r<=i)continue;
    if(m.l>=oldText.length-j){m.l+=delta;m.r+=delta;}
    else{m.was=oldText.slice(m.l,m.r);m.review=true;m.l=-1;m.r=-1;}
  }
}

// Reconhecimento local de datas e idades no texto livre.
type DataMencao={l:number;r:number;kind:'data'|'periodo'|'idade'|'semestre';inicio?:string;fim?:string;de?:number;ate?:number;ano?:number;semestre?:1|2;estimativa?:boolean;texto:string};
const MES_RX=MESES.map(m=>m.slice(0,3)+(m.length>3?'(?:'+m.slice(3)+'|)?':'')).join('|').replace('ç','[çc]');
function parseDataMencionada(txt:string):Partial<DataMencao>|null{
  const t=txt.toLowerCase().replace('ç','c');
  const approx=/^(?:por volta de|em torno de|cerca de|aproximadamente|mais ou menos|talvez|l[aá] por)\s+/i.test(t);
  const limpo=t.replace(/^(?:por volta de|em torno de|cerca de|aproximadamente|mais ou menos|talvez|l[aá] por)\s+/i,'').replace(/[.,;!?]$/,'').trim();
  let m=limpo.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(m){const iso=m[1]+'-'+m[2]+'-'+m[3];if(isIso(iso))return {kind:'data',inicio:iso,fim:nextDay(iso),estimativa:approx||undefined};}
  m=limpo.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
  if(m){const iso=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');if(isIso(iso))return {kind:'data',inicio:iso,fim:nextDay(iso),estimativa:approx||undefined};}
  m=limpo.match(/^(\d{1,2})\s+de\s+([a-zç]+)\s+de\s+(\d{4})$/);
  if(m){const mi=MESES.findIndex(x=>x.startsWith(norm(m![2]).slice(0,3)));if(mi>=0){const iso=m[3]+'-'+String(mi+1).padStart(2,'0')+'-'+m[1].padStart(2,'0');if(isIso(iso))return {kind:'data',inicio:iso,fim:nextDay(iso),estimativa:approx||undefined};}}
  m=limpo.match(/^([a-zç]+)\s+de\s+(\d{4})$/);
  if(m){const mi=MESES.findIndex(x=>x.startsWith(norm(m![1]).slice(0,3)));if(mi>=0){const y=+m[2];const ini=isoOf(new Date(Date.UTC(y,mi,1))),fim=isoOf(new Date(Date.UTC(y,mi+1,1)));return {kind:'periodo',inicio:ini,fim,estimativa:approx||undefined};}}
  m=limpo.match(/^(\d{1,2})\/(\d{4})$/);
  if(m){const mi=+m[1];if(mi>=1&&mi<=12){const ini=m[2]+'-'+String(mi).padStart(2,'0')+'-01';const d=new Date(Date.UTC(+m[2],mi,1));return {kind:'periodo',inicio:ini,fim:isoOf(d),estimativa:approx||undefined};}}
  m=limpo.match(/^(?:entre\s+)?(\d{1,3})\s*(?:a|e|at[ée]|–|—|-)\s*(\d{1,3})\s+anos?(?:\s+de\s+idade)?$/);
  if(m){const a=+m[1],b=+m[2];if(a<=b&&b<=150)return {kind:'idade',de:a,ate:b,estimativa:approx||undefined};}
  m=limpo.match(/^(?:com|aos?|com\s+os)?\s*(\d{1,3})\s+anos?(?:\s+de\s+idade)?$/);
  if(m){const a=+m[1];if(a<=150)return {kind:'idade',de:a,ate:a,estimativa:approx||undefined};}
  m=limpo.match(/^([12])\s*[º°o]?\s*sem(?:estre|\.?)\s+(?:de\s+)?(\d{4})$/);
  if(m)return {kind:'semestre',ano:+m[2],semestre:(+m[1]===2?2:1),estimativa:approx||undefined};
  m=limpo.match(/^(\d{4})$/);
  if(m){const y=+m[1];if(y>=1&&y<=9999)return {kind:'periodo',inicio:y+'-01-01',fim:(y+1)+'-01-01',estimativa:approx||undefined};}
  m=limpo.match(/^de\s+(\d{4})\s+a\s+(\d{4})$/);
  if(m){const y1=+m[1],y2=+m[2];if(y1<=y2)return {kind:'periodo',inicio:y1+'-01-01',fim:(y2+1)+'-01-01',estimativa:approx||undefined};}
  return null;
}
function extrairDatas(texto:string):DataMencao[]{
  if(typeof texto!=='string'||!texto)return [];
  const res:DataMencao[]=[];
  const usados:{l:number;r:number}[]=[];
  const livre=(l:number,r:number)=>!usados.some(u=>l<u.r&&r>u.l);
  const add=(l:number,r:number,parsed:Partial<DataMencao>|null)=>{
    if(!parsed||!livre(l,r))return;
    usados.push({l,r});res.push({l,r,texto:texto.slice(l,r),kind:parsed.kind||'periodo',inicio:parsed.inicio,fim:parsed.fim,de:parsed.de,ate:parsed.ate,ano:parsed.ano,semestre:parsed.semestre,estimativa:parsed.estimativa});
  };
  const approx='(?:por\\s+volta\\s+de|em\\s+torno\\s+de|cerca\\s+de|aproximadamente|mais\\s+ou\\s+menos|talvez|l[áa]\\s+por)\\s+';
  const dataRx=new RegExp('(?:'+approx+')?(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[\\/.-]\\d{1,2}[\\/.-]\\d{4}|\\d{1,2}(?:\\s+de\\s+)?(?:'+MES_RX+')\\s+(?:de\\s+)?\\d{4}|(?:'+MES_RX+')\\s+(?:de\\s+)?\\d{4}|\\d{1,2}\\/\\d{4}|\\d{4})','giu');
  for(const m of texto.matchAll(dataRx)){
    const l=m.index??0,r=l+m[0].length;
    if(/^\d{4}$/.test(m[0])){const before=texto.slice(Math.max(0,l-30),l),after=texto.slice(r,r+16);if(/(?:R\$|n[º°]|CEP|CPF|ramal|código)\s*$/iu.test(before))continue;if(/^\s*(?:reais|km|metros|kg|pessoas|vezes|CPF|CEP)\b/iu.test(after))continue;}
    add(l,r,parseDataMencionada(m[0]));
  }
  const idadeRx=new RegExp('(?:'+approx+')?(?:(?:dos?\\s+|de\\s+|entre\\s+)?\\d{1,3}\\s*(?:aos?|a|e|at[ée]|–|—|-)\\s*\\d{1,3}\\s+anos?(?:\\s+de\\s+idade)?|(?:aos?|com(?:\\s+os)?|por\\s+volta\\s+dos)\\s+\\d{1,3}\\s+anos?(?:\\s+de\\s+idade)?|\\d{1,3}\\s+anos?\\s+de\\s+idade)','giu');
  for(const m of texto.matchAll(idadeRx)){const l=m.index??0,r=l+m[0].length;add(l,r,parseDataMencionada(m[0]));}
  const semRx=new RegExp('(?:'+approx+')?(?:[12]\\s*[º°o]?\\s*sem(?:estre|\\.?)\\s+(?:de\\s+)?\\d{4})','giu');
  for(const m of texto.matchAll(semRx)){const l=m.index??0,r=l+m[0].length;add(l,r,parseDataMencionada(m[0]));}
  return res.sort((a,b)=>a.l-b.l);
}

class Repo{
  entries=new Map<string,Entry>();
  version=0;
  error:unknown=null;
  loaded=new Set<Kind>();
  unavailable=new Set<Kind>();
  loading=new Map<Kind,Promise<void>>();
  constructor(private api:Api,private profileId:string){
  }
  put(e:Entry){if(e&&e.id)this.entries.set(e.id,e);}
  get(id:string){return this.entries.get(id)||null;}
  byKind(kind:Kind){return [...this.entries.values()].filter(e=>e.kind===kind);}
  async ensureKind(kind:Kind){
    if(this.loaded.has(kind)||this.unavailable.has(kind))return;
    const pending=this.loading.get(kind);
    if(pending)return pending;
    const p=(async()=>{
      let cursor:string|undefined;
      do{
        const args:Record<string,any>={profileId:this.profileId,kind,limit:200};
        if(cursor)args.cursor=cursor;
        const r=await this.api('repertoire_list',args);
        for(const e of (r?.items||[]))if(e?.id)this.entries.set(e.id,e);
        cursor=r?.nextCursor||undefined;
      }while(cursor);
      this.loaded.add(kind);this.version++;
    })().finally(()=>{this.loading.delete(kind);});
    this.loading.set(kind,p);
    try{await p;}catch(e){this.unavailable.add(kind);throw e;}
  }
  async ensureKinds(kinds:Kind[]){
    await Promise.all(unique(kinds).map(k=>this.ensureKind(k)));
  }
  async refreshLoaded(){
    const kinds=[...this.loaded];
    for(const k of kinds)this.loaded.delete(k);
    if(kinds.length)await this.ensureKinds(kinds);
  }
  clearUnavailable(){this.unavailable.clear();}
  invalidateKinds(kinds:Kind[]){
    for(const k of kinds){
      this.loaded.delete(k);
      this.unavailable.delete(k);
      for(const [id,e] of [...this.entries])if(e.kind===k)this.entries.delete(id);
    }
  }
  updateCache(changes:Change[]){
    for(const ch of changes){
      if(ch.body===null){this.entries.delete(ch.id);continue;}
      const prev=this.entries.get(ch.id);
      this.entries.set(ch.id,{id:ch.id,kind:ch.kind,revision:ch.expectedRevision+1,body:ch.body});
      if(prev&&prev.revision>ch.expectedRevision)this.entries.set(ch.id,{id:ch.id,kind:ch.kind,revision:ch.expectedRevision+1,body:ch.body});
    }
    this.version++;
  }
  async events(text:string,cursor?:string){
    const args:Record<string,unknown>={profileId:this.profileId,kind:'evento',limit:40};
    if(text)args.text=text;
    if(cursor)args.cursor=cursor;
    return await this.api('repertoire_list',args) as {items:Entry[];nextCursor:string|null};
  }
  earlier=new Map<string,number>();
  async history(id:string,more=false){
    const before=more?this.earlier.get(id):undefined;
    const page=await this.api('repertoire_history',{profileId:this.profileId,id,...(before?{before}:{})});
    if(page.nextBefore)this.earlier.set(id,page.nextBefore);else this.earlier.delete(id);
    return page.items as Entry[];
  }
  async getRevision(id:string,revision:number){const r=await this.api('repertoire_get',{profileId:this.profileId,id,revision});return r as Entry;}
  async search(query:Record<string,any>,cursor?:string|null){
    const args:Record<string,any>={profileId:this.profileId,query,limit:100};
    if(cursor)args.cursor=cursor;
    return await this.api('repertoire_search',args) as {items:Entry[];nextCursor:string|null};
  }
}

let rootEl=null as unknown as HTMLElement;
let wrapEl=null as unknown as HTMLElement;
let toolbarEl=null as unknown as HTMLDivElement;
let flashEl=null as unknown as HTMLDivElement;
let viewEl=null as unknown as HTMLDivElement;
let dialogEl=null as unknown as HTMLDialogElement;
let currentOpts=null as unknown as Opts;
let repo=null as unknown as Repo;
let disposed=false;
let abortCtl:AbortController|null=null;
let listState:{field:HTMLButtonElement;menu:HTMLDivElement;options:[string,string][];index:number;search:string;time:number}|null=null;
let screen:Screen={v:'write'};
let trail:Screen[]=[];
let flashMsg='';
let undoOp:string|null=null;
let pendingNotice='';
let listQuery='';
let draftEvent:EventDraft|null=null;
let relDraft:RelatoDraft|null=null;

type MarkDraft={
  id:string;
  expectedRevision:number;
  original:boolean;
  originalBody?:MarcaBody;
  l:number;
  r:number;
  review:boolean;
  was?:string;
  modo:'conjunto'|'duvida';
  alvos:Alvo[];
  dirty:boolean;
  deleted?:boolean;
};
type FichaNova={id:string;body:FichaBody};
type DraftNote={id:string;expectedRevision:number;original:boolean;texto:string;classe:string;deleted?:boolean;dirty?:boolean};
type DraftLink={id:string;para:string;rel:string;escopo?:string;estado?:string;qualificador?:string;autor?:string;fonte?:string};
export type EventDraft={
  id?:string;
  expectedRevision?:number;
  newId:string;
  title:string;
  text:string;
  meaning:string;
  perspective:string;
  fontes?:EventoBody['fontes'];
  originalBody?:EventoBody;
  originalNotes:Map<string,Entry>;
  marks:MarkDraft[];
  newFichas:FichaNova[];
  fichaEdits:Map<string,FichaBody>;
  fichaOriginals:Map<string,FichaBody>;
  notes:DraftNote[];
  links:DraftLink[];
  originId?:string;
  changed:boolean;
  rascunhoId?:string;
  rascunhoRevision?:number;
  base?:number;
};
type RelatoDraft={rascunhoId?:string;rascunhoRevision?:number;destino?:string;base?:number;title:string;text:string;dirty:boolean};
type FilterState={ficha:string;obra:string;papel:string;nome:string;pontoDeVista:string;perspectiva:string;texto:string;incertas:string;descendentes:boolean;contidos:boolean;herdar:boolean;rel:string;estado:string;eixo:string};
let filters:FilterState={ficha:'',obra:'',papel:'',nome:'',pontoDeVista:'',perspectiva:'',texto:'',incertas:'',descendentes:false,contidos:false,herdar:false,rel:'',estado:'',eixo:''};
let searchResults:Entry[]|null=null;
let searchCursor:string|null=null;
let searchQuery:Record<string,any>|null=null;
let searchError='';
let searchLoading=false;

let listLoading=false;
let pageIntent=0;
let findTimer:number|undefined;
let skippedHints=new Set<string>();
let dismissedDates=new Set<string>();
let historyCache=new Map<string,Entry[]>();

let mapDispose:(()=>void)|null=null;
let sheetState:any=null;
let profileBlocked=false;
let profileBlockedMessage='';

function setFlash(msg:string,targetUndo:string|null=null){flashMsg=msg;undoOp=targetUndo;}

function closeSheet(){
  closeListbox();
  if(dialogEl.open)dialogEl.close();
  dialogEl.innerHTML='';
  sheetState=null;
}
function openSheet(title:string,body:string){
  closeListbox();
  dialogEl.innerHTML='<div class="sheettop"><h2 id="rec-sheet-title" tabindex="-1">'+esc(title)+'</h2>'+icoBtn('sheet-close','close','Fechar')+'</div><div class="sheetbody">'+body+'</div>';
  if(!dialogEl.open)dialogEl.showModal();
  dialogEl.scrollTop=0;
  const h=dialogEl.querySelector('#rec-sheet-title') as HTMLElement|null;
  h?.focus({preventScroll:true});
}
function sheetAlert(msg:string){
  const target=dialogEl.querySelector('#rec-err') as HTMLElement|null;
  if(target){target.textContent=msg;target.scrollIntoView({block:'nearest'});return;}
  const body=dialogEl.querySelector('.sheetbody') as HTMLElement|null;
  if(body){const p=document.createElement('p');p.className='rec-alert';p.setAttribute('role','alert');p.textContent=msg;body.appendChild(p);p.scrollIntoView({block:'nearest'});}
}
function pageAlert(msg:string){
  const target=viewEl.querySelector('#rec-page-alert') as HTMLElement|null;
  if(target){target.textContent=msg;target.scrollIntoView({block:'nearest'});}
}
function comboboxHtml(id:string,title:string,items:Record<string,string>|Array<[string,string]>,value=''){
  const pairs:Array<[string,string]>=Array.isArray(items)?items.map(([k,v])=>[String(k),String(v??'')]):Object.entries(items).map(([k,v])=>[String(k),String(v??'')]);
  const chosen=pairs.find(([k])=>k===String(value))||pairs[0]||['',''];
  return '<label id="rot-'+esc(id)+'" for="'+esc(id)+'">'+esc(title)+'</label>'+
    '<button type="button" role="combobox" aria-expanded="false" aria-haspopup="listbox" aria-labelledby="rot-'+esc(id)+'" class="campoSelect" id="'+esc(id)+'" value="'+esc(chosen[0])+'" data-items="'+esc(JSON.stringify(pairs))+'"'+(pairs.length?'':' disabled')+'><span>'+esc(chosen[1])+'</span>'+svg('go')+'</button>';
}
function valOf(id:string):string{const e=elId(id) as HTMLInputElement|null;return e?.value?.trim()||'';}
function rawVal(id:string):string{const e=elId(id) as HTMLInputElement|null;return e?.value??'';}

function closeListbox(){
  const a=listState;if(!a)return;
  listState=null;
  a.field.setAttribute('aria-expanded','false');
  a.field.removeAttribute('aria-activedescendant');
  a.field.removeAttribute('aria-controls');
  a.menu.remove();
}
function positionListbox(){
  if(!listState)return;
  const {field,menu}=listState;
  if(!field.isConnected||!menu.isConnected){closeListbox();return;}
  const box=field.getBoundingClientRect(),vv=(window as any).visualViewport;
  const ox=vv?.offsetLeft||0,oy=vv?.offsetTop||0;
  const vw=vv?.width||document.documentElement.clientWidth,vh=vv?.height||window.innerHeight;
  const modal=field.closest('dialog')?.getBoundingClientRect();
  const topLimit=Math.max(oy,modal?.top??oy),bottomLimit=Math.min(oy+vh,modal?.bottom??(oy+vh));
  if(!box.height||box.bottom<=topLimit||box.top>=bottomLimit){closeListbox();return;}
  const width=Math.min(Math.max(box.width,192),vw-16);
  const below=oy+vh-box.bottom-12,above=box.top-oy-12;
  const up=below<Math.min(260,menu.children.length*46+10)&&above>below;
  const height=Math.min(332,vh-16,Math.max(94,up?above:below));
  menu.style.width=width+'px';menu.style.maxHeight=height+'px';
  menu.style.left=Math.max(ox+8,Math.min(box.left,ox+vw-width-8))+'px';
  const top=up?box.top-4-menu.offsetHeight:box.bottom+4;
  menu.style.top=Math.max(oy+8,Math.min(top,oy+vh-menu.offsetHeight-8))+'px';
}
function highlightListbox(index:number){
  const a=listState;if(!a)return;
  a.menu.children[a.index]?.classList.remove('active');
  a.index=Math.max(0,Math.min(index,a.options.length-1));
  const opt=a.menu.children[a.index] as HTMLElement|undefined;
  if(!opt)return;
  opt.classList.add('active');
  a.field.setAttribute('aria-activedescendant',opt.id);
  const ini=opt.offsetTop,fim=ini+opt.offsetHeight;
  if(ini<a.menu.scrollTop)a.menu.scrollTop=ini;
  else if(fim>a.menu.scrollTop+a.menu.clientHeight)a.menu.scrollTop=fim-a.menu.clientHeight;
}
function openCombobox(field:HTMLButtonElement){
  closeListbox();
  let options:[string,string][]=[];
  try{options=JSON.parse(field.dataset.items||'[]');}catch{return;}
  if(!options.length||field.disabled)return;
  const menu=document.createElement('div');
  menu.className='records-listbox';menu.id='rec-list-'+field.id;menu.setAttribute('role','listbox');
  const labelId=field.getAttribute('aria-labelledby');if(labelId)menu.setAttribute('aria-labelledby',labelId);
  const idx=options.findIndex(([k])=>k===field.value);
  menu.innerHTML=options.map(([,t],i)=>'<div role="option" id="rec-opt-'+i+'" data-opt="'+i+'" aria-selected="'+(i===idx)+'"><span>'+esc(t)+'</span>'+(i===idx?svg('yes'):'')+'</div>').join('');
  field.focus({preventScroll:true});
  const host=field.closest('dialog')||wrapEl;
  host.appendChild(menu);
  listState={field,menu,options,index:idx<0?0:idx,search:'',time:0};
  field.setAttribute('aria-expanded','true');field.setAttribute('aria-controls',menu.id);
  positionListbox();highlightListbox(listState.index);
}
function chooseListbox(index:number){
  const a=listState;if(!a||!a.options[index])return;
  const {field}=a,[k,t]=a.options[index],id=field.id;
  closeListbox();
  field.focus({preventScroll:true});
  if(field.value===k)return;
  field.value=k;
  const first=field.firstElementChild as HTMLElement|null;if(first)first.textContent=t;
  field.dispatchEvent(new Event('input',{bubbles:true}));
  const destino=document.getElementById(id) as HTMLButtonElement|null;
  destino?.dispatchEvent(new Event('change',{bubbles:true}));
  if(!field.isConnected)(document.getElementById(id) as HTMLElement|null)?.focus({preventScroll:true});
}
function insideListbox(el:EventTarget|null):boolean{
  const a=listState;if(!a||!(el instanceof Node))return false;
  return a.field.contains(el)||a.menu.contains(el);
}
function bindListboxEvents(ctl:AbortController){
  const opt={signal:ctl.signal};
  document.addEventListener('click',(ev:Event)=>{
    const e=ev as MouseEvent,target=e.target as Element|null;if(!target)return;
    const field=target.closest('button.campoSelect') as HTMLButtonElement|null;
    if(field){
      if(listState?.field===field)closeListbox();else openCombobox(field);
      return;
    }
    const option=target.closest('[data-opt]') as HTMLElement|null;
    if(option&&listState?.menu.contains(option))chooseListbox(+option.dataset.opt!);
    else if(!insideListbox(target))closeListbox();
  },opt);
  document.addEventListener('pointerdown',(ev:Event)=>{
    if(!listState)return;
    const e=ev as PointerEvent,target=e.target as Element|null;
    if(!insideListbox(target))closeListbox();
    else if(e.pointerType==='mouse'&&target?.closest('[data-opt]'))e.preventDefault();
  },{...opt,capture:true});
  document.addEventListener('focusin',(ev:Event)=>{if(!insideListbox(ev.target as Node|null))closeListbox();},opt);
  document.addEventListener('keydown',(ev:Event)=>{
    const e=ev as KeyboardEvent;
    const target=e.target as Element|null;
    const field=target?.closest?.('button.campoSelect') as HTMLButtonElement|null;
    if(!field||e.isComposing||e.ctrlKey||e.metaKey)return;
    const key=e.key;
    if(key==='Tab'){closeListbox();return;}
    if(key==='Escape'){if(listState){e.preventDefault();e.stopPropagation();closeListbox();}return;}
    const confirm=key==='Enter'||key===' ';
    const nav=['ArrowDown','ArrowUp','PageDown','PageUp','Home','End'].includes(key);
    const letter=key.length===1&&!confirm&&!e.altKey;
    if(!confirm&&!nav&&!letter)return;
    e.preventDefault();
    if(listState?.field!==field){
      openCombobox(field);
      if(confirm||!listState||e.altKey)return;
    }else if(confirm){
      if(!e.repeat)chooseListbox(listState.index);
      return;
    }
    const a=listState;if(!a)return;
    if(letter){
      const now=Date.now(),c=norm(key);
      a.search=now-a.time>800||a.search===c?c:a.search+c;a.time=now;
      const start=a.search.length===1?a.index+1:a.index;
      for(let n=0;n<a.options.length;n++){
        const i=(start+n)%a.options.length;
        if(norm(a.options[i][1]).startsWith(a.search)){highlightListbox(i);break;}
      }
      return;
    }
    const jump=Math.max(1,Math.floor(a.menu.clientHeight/44));
    const map:Record<string,number>={Home:0,End:a.options.length-1,ArrowDown:a.index+1,ArrowUp:a.index-1,PageDown:a.index+jump,PageUp:a.index-jump};
    highlightListbox(map[key]??a.index);
  },{...opt,capture:true});
  document.addEventListener('scroll',(ev:Event)=>{
    if(listState&&ev.target!==listState.menu)positionListbox();
  },{...opt,capture:true,passive:true});
  window.addEventListener('resize',positionListbox,opt);
  try{(window as any).visualViewport?.addEventListener('resize',positionListbox,opt);(window as any).visualViewport?.addEventListener('scroll',positionListbox,opt);}catch{}
}

function hasInternalBack(){
  if(trail.some(screenValid))return true;
  return screen.v!=='write';
}
function toolbarHtml(){
  const s=screen;
  const nav:string[]=[];
  const draftAberto=draftEvent&&draftEvent.changed&&s.v!=='write';
  if(draftAberto)nav.push(icoBtn('resume-draft','pen','Retomar rascunho de evento'));
  if(s.v==='list'){
    if(s.tab==='fichas')nav.push(icoBtn('new-ficha','plus','Nova ficha'));
    else if(s.tab==='eventos')nav.push(icoBtn('new-event','plus','Novo evento'));
  }else{
    nav.push(icoBtn('open-list','book','Meus registros'));
  }
  if(s.v!=='map')nav.push(icoBtn('more-menu','more','Mais opções'));
  const back=hasInternalBack()?icoBtn('internal-back','back','Voltar'):'';
  return '<div class="rec-top">'+back+
    '<button type="button" class="rec-brand" data-rec="exit-records" aria-label="Um — voltar a Estudar" title="Voltar a Estudar"><span class="rec-brand-mark" aria-hidden="true"></span><span class="rec-brand-name">Um</span></button>'+
    '<div class="rec-nav nav" role="group" aria-label="Ações do repertório">'+nav.join('')+'</div></div>';
}
function renderToolbar(){
  toolbarEl.innerHTML=toolbarHtml();
}
function renderFlash(){
  const msg=flashMsg||pendingNotice;
  flashEl.innerHTML=msg?'<div role="status" class="message"><span>'+esc(msg)+'</span>'+(flashMsg&&undoOp&&!pendingNotice?actionBtn('undo','Desfazer'):'')+'</div>':'';
}
function screenValid(sc:Screen):boolean{
  try{
    if(sc.v==='event'||sc.v==='ref'||sc.v==='relato')return !!repo.get(sc.id);
    if(sc.v==='write')return true;
    if(sc.v==='redacao')return true;
    if(sc.v==='list'||sc.v==='map')return true;
  }catch{return false;}
  return false;
}
function updateBack(){
  try{currentOpts?.onBackChange?.(()=>{void handleBack().catch(e=>presentError(e,'page'));});}catch{}
}
async function persistActiveDraftBeforeLeaving(){
  if(screen.v==='write'&&draftEvent&&draftEvent.changed)await persistEventDraft();
  if(screen.v==='redacao'&&relDraft)await persistRelatoDraft();
}
async function handleBack(){
  if(disposed)return;
  flashMsg='';undoOp=null;
  if(listState){closeListbox();return;}
  if(dialogEl.open){handleDialogCancel();return;}
  if(isRootScreen()){await exitToStudies();return;}
  await persistActiveDraftBeforeLeaving();
  if(disposed)return;
  backInternal();
}
function isRootScreen(){return screen.v==='write'&&!trail.some(screenValid);}
async function exitToStudies(){
  await persistActiveDraftBeforeLeaving();
  if(disposed)return;
  currentOpts.onExit?.();
}
function backInternal(){
  if(disposed)return;
  let prev:Screen|undefined;
  do{prev=trail.pop();}while(prev&&!screenValid(prev));
  if(prev){
    if(prev.v==='write'&&!draftEvent)draftEvent=emptyEventDraft();
    screen=prev;render();
  }else{
    if(screen.v==='event')screen={v:'list',tab:'eventos'};
    else if(screen.v==='ref')screen={v:'list',tab:'fichas'};
    else if(screen.v==='relato'||screen.v==='redacao')screen={v:'list',tab:'relatos'};
    else if(screen.v==='map')screen={v:'list',tab:'eventos'};
    else screen={v:'write'};
    if(screen.v==='write'&&!draftEvent)draftEvent=emptyEventDraft();
    render();
  }
}
function goBack(){backInternal();}
function jump(next:Screen,push=true){
  if(next.v==='event'&&draftEvent?.id&&draftEvent.id===next.id)next={v:'write'};
  if(next.v==='write'&&draftEvent?.id&&!draftEvent.changed)next={v:'write'};
  if(push&&!(screen.v==='write'&&next.v==='write'))trail.push(screen);
  if(trail.length>50)trail=trail.slice(-50);
  screen=next;render();
}
function scrollTop(){try{const shell=rootEl.closest('.shell') as HTMLElement|null;if(shell)shell.scrollTo({top:0});else window.scrollTo(0,0);}catch{}}
function render(){
  if(disposed)return;
  if(screen.v!=='map')teardownMap();
  closeSheet();
  if(profileBlocked){
    toolbarEl.innerHTML='';flashEl.innerHTML='';
    wrapEl.dataset.screen='blocked';
    wrapEl.classList.remove('records-root--map');
    viewEl.innerHTML='<div class="titulo14"><h1 tabindex="-1">Perfil indisponível</h1></div><p class="rec-alert" role="alert">'+esc(profileBlockedMessage)+'</p><p class="rec-muted">Este perfil não está mais disponível para esta conta. Volte e escolha outro perfil ou entre novamente.</p><div class="actions">'+btn('exit-profile','Voltar')+'</div>';
    updateBack();return;
  }
  renderToolbar();
  renderFlash();
  wrapEl.dataset.screen=screen.v==='list'?('list-'+screen.tab):screen.v;
  wrapEl.classList.toggle('records-root--map',screen.v==='map');
  if(screen.v==='map'){
    viewEl.innerHTML='<div id="rec-map-host" class="rec-map-host"></div><div id="rec-page-alert" class="rec-alert" role="alert"></div>';
    void startMap();
  }else if(screen.v==='write'){
    viewEl.innerHTML=writeScreenHtml();
    setupMirror();
    updateWriteDynamic();
  }else if(screen.v==='event'){
    const key='event:'+screen.id,has=!!repo.get(screen.id);
    const kinds:Kind[]=['evento','marca','nota','ligacao','ficha'];
    const ready=ensureForRender(kinds,key);
    if(ready||has){
      viewEl.innerHTML=eventScreenHtml(screen.id);
      if(kinds.some(k=>repo.unavailable.has(k))||failedKeys.has(key))pageAlert(pendingNotice?'Sem conexão. Mostrando o que já está neste aparelho; a alteração aguarda confirmação.':(lastLoadError||'Sem conexão. Mostrando o que já está neste aparelho.'));
    }else viewEl.innerHTML=loadingHtml();
  }else if(screen.v==='ref'){
    const key='ref:'+screen.id,has=!!repo.get(screen.id);
    const kinds:Kind[]=['ficha','marca','ligacao','evento','nota'];
    const ready=ensureForRender(kinds,key);
    if(ready||has){
      viewEl.innerHTML=refScreenHtml(screen.id);
      if(kinds.some(k=>repo.unavailable.has(k))||failedKeys.has(key))pageAlert(lastLoadError||'Sem conexão. Mostrando o que já está neste aparelho.');
    }else viewEl.innerHTML=loadingHtml();
  }else if(screen.v==='list'){
    viewEl.innerHTML=listScreenHtml();
    const filtersBox=viewEl.querySelector<HTMLDetailsElement>('.rec-filters');
    if(filtersBox&&!repo.loaded.has('ficha')){
      const owner=repo;
      const load=async()=>{
        if(!filtersBox.open||owner.loaded.has('ficha'))return;
        try{
          await owner.ensureKind('ficha');
          if(!filtersBox.isConnected||owner!==repo)return;
          const frame=document.createElement('template');frame.innerHTML=filtersPanelHtml();
          for(const id of ['rec-f-ficha','rec-f-obra']){
            const picker=frame.content.querySelector('#'+id);
            if(picker)filtersBox.querySelector('#'+id)?.replaceWith(picker);
          }
        }catch(error){if(filtersBox.isConnected)pageAlert(conflictMessage(error));}
      };
      filtersBox.addEventListener('toggle',load);
      if(filtersBox.open)void load();
    }
    fillList();
  }else if(screen.v==='relato'){
    const key='relato:'+screen.id,has=!!repo.get(screen.id);
    const kinds:Kind[]=['relato','evento','nota'];
    const ready=ensureForRender(kinds,key);
    if(ready||has){
      viewEl.innerHTML=relatoScreenHtml(screen.id);
      if(kinds.some(k=>repo.unavailable.has(k))||failedKeys.has(key))pageAlert(lastLoadError||'Sem conexão. Mostrando o que já está neste aparelho.');
    }else viewEl.innerHTML=loadingHtml();
  }else if(screen.v==='redacao'){
    viewEl.innerHTML=redacaoScreenHtml();
  }
  scrollTop();
  updateBack();
  const h=viewEl.querySelector('h1') as HTMLElement|null;
  h?.focus({preventScroll:true});
}
async function startMap(){
  const host=elId('rec-map-host');
  if(!host||screen.v!=='map')return;
  if(mapDispose){try{mapDispose();}catch{}mapDispose=null;}
  try{
    const dispose=await mountConnections(host,{
      profileId:currentOpts.profileId,
      api:(name:string,args:any)=>currentOpts.api(name,args),
      onBack:()=>{if(screen.v==='map')goBack();else{trail.push({v:'map'});goBack();}},
      open:(entry:Entry)=>{
        if(!entry?.id)return;
        repo.put(entry);

        const current=screen;
        if(current.v==='map')trail.push({v:'map'});
        if(entry.kind==='evento'){screen={v:'event',id:entry.id};render();}
        else if(entry.kind==='ficha'){screen={v:'ref',id:entry.id};render();}
        else if(entry.kind==='relato'){screen={v:'relato',id:entry.id};render();}
        else if(entry.kind==='rascunho'){void resumeRascunhoEntry(entry);}
        else if(entry.kind==='marca'&&entry.body?.evento){screen={v:'event',id:entry.body.evento};render();}
        else if(entry.kind==='nota'&&entry.body?.em){void openEntryId(entry.body.em);}
        else{render();}
      }
    });
    if(disposed||screen.v!=='map'){try{dispose?.();}catch{}}
    else mapDispose=dispose;
  }catch(e){
    if(disposed||screen.v!=='map')return;
    host.innerHTML='<p class="rec-alert" role="alert">'+esc((e as Error).message||'Não foi possível abrir as conexões.')+'</p>';
  }
}
function teardownMap(){
  if(mapDispose){try{mapDispose();}catch{}mapDispose=null;}

}

function listScreenHtml(){
  const tab=(screen as any).tab as 'eventos'|'fichas'|'relatos';
  const titleRow=tab==='relatos'?'<div class="titulo14"><h1 tabindex="-1">Meus registros</h1>'+actionBtn('new-relato','Novo relato','plus')+'</div>':'<h1 tabindex="-1">Meus registros</h1>';
  const tabs='<div class="tabs" role="group" aria-label="Tipo de registro">'+['Eventos','Fichas','Relatos'].map((t,i)=>'<button type="button" data-rec="tab:'+i+'" aria-pressed="'+((tab==='relatos'?2:tab==='fichas'?1:0)===i)+'">'+t+'</button>').join('')+'</div>';
  const mapLine=tab==='eventos'?'<div class="between rec-list-tools"><button type="button" class="ghost" data-rec="open-map">'+svg('map')+'Conexões</button></div>':'';
  const search='<input type="search" id="find8" value="'+esc(listQuery)+'" aria-label="Buscar nos registros" placeholder="Buscar por nome ou palavras">';
  const filterPanel=tab==='eventos'?filtersPanelHtml():'';
  return titleRow+tabs+mapLine+search+filterPanel+'<div id="results" aria-live="polite"></div><div id="rec-page-alert" class="rec-alert" role="alert"></div>';
}
function fichaOptionsHtml(includeEmpty='Todos',onlyType?:boolean){
  const list=repo.byKind('ficha').filter(e=>!onlyType||e.body?.tipo).slice().sort((a,b)=>String(a.body?.nome||'').localeCompare(String(b.body?.nome||''),'pt-BR'));
  const items:Record<string,string>={};
  if(includeEmpty!=null)items['']=includeEmpty;
  for(const f of list)items[f.id]=(f.body?.nome||'Ficha')+(f.body?.tipo?' · Tipo':'');
  return items;
}
function filtersPanelHtml(){
  const fichas=fichaOptionsHtml('Qualquer ficha');
  const obras:Record<string,string>={};obras['']='Qualquer obra';
  for(const f of repo.byKind('ficha'))if(f.body?.eixo==='oque'&&sameText(f.body?.classe,'obra'))obras[f.id]=f.body?.nome||'Obra';
  const roles:Record<string,string>={'':'Qualquer papel','participou':'Participou','mencionada':'Mencionada','lugar':'Lugar','na cena':'Na cena','obra':'Obra','periodo':'Período','presenca sentida':'Presença sentida','personagem':'Personagem','assunto':'Assunto'};
  const persp:Record<string,string>={'':'Qualquer perspectiva',...PERSPECTIVAS};
  const incertas:Record<string,string>={'':'Tanto faz','true':'Incluir dúvidas','false':'Só confirmados'};
  const eixos:Record<string,string>={'':'Qualquer eixo','quem':'Quem','onde':'Onde','quando':'Quando','oque':'O quê'};
  return '<details class="rec-filters" '+(searchQuery?'open':'')+'><summary>Filtros de consulta</summary>'+
    '<div class="qgrid12">'+
    '<div>'+comboboxHtml('rec-f-ficha','Ficha',fichas,filters.ficha)+'</div>'+
    '<div>'+comboboxHtml('rec-f-eixo','Eixo',eixos,filters.eixo)+'</div>'+
    '<div>'+comboboxHtml('rec-f-obra','Obra',obras,filters.obra)+'</div>'+
    '<div>'+comboboxHtml('rec-f-papel','Papel',roles,filters.papel)+'</div>'+
    '<div>'+inputHtml('rec-f-nome','Nome ou apelido',filters.nome,'Ex. meu tio')+'</div>'+
    '<div>'+inputHtml('rec-f-texto','Texto',filters.texto,'Palavra ou expressão')+'</div>'+
    '<div>'+comboboxHtml('rec-f-perspectiva','Perspectiva',persp,filters.perspectiva)+'</div>'+
    '<div>'+comboboxHtml('rec-f-incertas','Marcações em dúvida',incertas,filters.incertas)+'</div>'+
    '<div>'+inputHtml('rec-f-pdv','Ponto de vista',filters.pontoDeVista,'Ex. Narrador')+'</div>'+
    '<div>'+inputHtml('rec-f-rel','Relação',filters.rel,'Ex. parte, antes, evoca')+'</div>'+
    '<div>'+inputHtml('rec-f-estado','Estado da relação',filters.estado,'Ex. afirmado')+'</div>'+
    '</div>'+
    '<div class="chips rec-checks">'+
    '<label class="check9"><input type="checkbox" id="rec-f-desc" '+(filters.descendentes?'checked':'')+'>Incluir descendentes</label>'+
    '<label class="check9"><input type="checkbox" id="rec-f-cont" '+(filters.contidos?'checked':'')+'>Incluir contidos</label>'+
    '<label class="check9"><input type="checkbox" id="rec-f-herd" '+(filters.herdar?'checked':'')+'>Herdar época</label>'+
    '</div>'+
    '<div class="between"><button type="button" class="ghost" data-rec="clear-filters">Limpar filtros</button>'+primaryBtn('run-search','Buscar','search')+'</div>'+
    '</details>';
}
function resultTitle(e:Entry):string{
  const b=e.body||{};
  if(e.kind==='ficha')return b.nome||'Ficha';
  if(e.kind==='relato'||e.kind==='evento'||e.kind==='rascunho')return b.titulo||shortText(b.texto||b.nome||'',52);
  if(e.kind==='marca')return 'Marcação · '+(repo.get(b.evento)?.body?.titulo||'evento');
  if(e.kind==='nota')return shortText(b.texto,52);
  if(e.kind==='ligacao')return (b.rel||'Relação')+' · '+resultTitle(repo.get(b.de)||({kind:'ficha',body:{nome:'?'}} as any));
  return KIND_LABEL[e.kind]||'Registro';
}
function fillList(){
  const target=elId('results');if(!target||screen.v!=='list')return;
  const tab=(screen as any).tab as 'eventos'|'fichas'|'relatos';
  if(searchQuery){renderSearchResults(target);return;}
  if(tab==='eventos'){void showEventPage(target);return;}
  const needed:Kind[]=tab==='relatos'?['relato','rascunho']:['ficha'];
  const missing=needed.filter(k=>!repo.loaded.has(k)&&!repo.unavailable.has(k));
  const listKey='list:'+tab+':'+needed.join(',');
  if(missing.length){
    if(!failedKeys.has(listKey)){
      if(!listLoading){
        listLoading=true;
        target.innerHTML='<p class="rec-muted" role="status">Carregando registros…</p>';
        const r=repo;
        r.ensureKinds(missing).then(()=>{failedKeys.delete(listKey);}).catch(e=>{if(repo===r){failedKeys.add(listKey);lastLoadError=conflictMessage(e);}}).finally(()=>{listLoading=false;if(!disposed&&repo===r&&screen.v==='list')fillList();});
      }
      return;
    }
  }
  const q=norm(listQuery);
  const finish=()=>{if(failedKeys.has(listKey)||needed.some(k=>repo.unavailable.has(k)))pageAlert(pendingNotice?'Sem conexão. Mostrando o que já está neste aparelho; a alteração aguarda confirmação.':(lastLoadError||'Sem conexão. Mostrando o que já está neste aparelho.'));};
  if(tab==='relatos'){target.innerHTML=relatosListHtml(q);finish();return;}
  if(tab==='fichas'){
    const found=repo.byKind('ficha').filter(e=>!q||fichaSearchText(e).includes(q));
    target.innerHTML=stackHtml(found.map(e=>itemFichaHtml('ref:'+e.id,e)).join(''))||'<p class="rec-muted">'+(q?'Nenhum registro encontrado.':'As fichas que você criar aparecem aqui.')+'</p>';
    finish();
    return;
  }

}
function eventDraftsHtml(q:string){
  const rascunhos=repo.byKind('rascunho').filter(e=>e.body?.classe==='evento');
  let html='';
  const draftAsRow=draftEvent&&draftEvent.changed&&(!draftEvent.rascunhoId||!repo.get(draftEvent.rascunhoId))?eventDraftRowHtml():'';
  html+=draftAsRow;
  for(const r of rascunhos){
    const t=r.body?.titulo||shortText(r.body?.texto||'',52)||'Rascunho';
    if(!q||norm(t+' '+(r.body?.texto||'')).includes(q))
      html+='<div class="linha16"><button type="button" class="listrow" data-rec="resume-rasc:rascunho:'+r.id+'"><span class="text">'+esc(t)+'<small>Rascunho de evento</small></span></button>'+icoBtn('delete-rasc:'+r.id,'trash','Descartar rascunho de '+t)+'</div>';
  }
  return html;
}
async function showEventPage(target:HTMLElement,cursor?:string){
  const intention=++pageIntent,owner=repo,text=listQuery.trim();
  const current=()=>intention===pageIntent&&owner===repo&&target.isConnected&&
    !disposed&&screen.v==='list'&&screen.tab==='eventos'&&!searchQuery&&listQuery.trim()===text;
  if(!cursor)target.innerHTML='<p class="rec-muted" role="status">Carregando registros…</p>';
  const more=target.querySelector<HTMLButtonElement>('[data-rec^="more-events:"]');
  if(more)more.disabled=true;
  try{
    const [page]=await Promise.all([owner.events(text,cursor),owner.ensureKind('rascunho')]);
    if(!current())return;
    for(const e of page.items)owner.put(e);
    const rows=page.items.map(e=>rowHtml('event:'+e.id,e.body.titulo,norm(e.body.titulo)===norm(e.body.texto)?'':shortText(e.body.texto,95),'scene'));
    if(!cursor)target.innerHTML=eventDraftsHtml(norm(text));
    more?.remove();
    target.insertAdjacentHTML('beforeend',stackHtml(rows.join(''))+
      (page.nextCursor?btn('more-events:'+page.nextCursor,'Carregar mais eventos'):''));
    if(!target.childElementCount)target.innerHTML='<p class="rec-muted">'+(text?'Nenhum registro encontrado.':'Os eventos salvos aparecem aqui.')+'</p>';
    if(cursor&&page.items[0])target.querySelector<HTMLElement>('[data-rec="event:'+page.items[0].id+'"]')?.focus();
  }catch(error){
    if(!current())return;
    if(more)more.disabled=false;
    if(!cursor)target.innerHTML=eventDraftsHtml(norm(text));
    pageAlert(conflictMessage(error));
  }
}
function eventDraftRowHtml(){
  if(!draftEvent)return '';
  const t=draftEvent.title||shortText(draftEvent.text,52)||'Rascunho';
  return '<div class="linha16"><button type="button" class="listrow" data-rec="resume-draft"><span class="text">'+esc(t)+'<small>Rascunho de evento</small></span></button>'+icoBtn('discard-draft','trash','Descartar rascunho de '+t)+'</div>';
}
function itemFichaHtml(action:string,e:Entry,sub=''){
  const b=e.body||{},axis=(b.eixo||'oque') as Axis;
  const tipo=b.tipo?'<span class="seloTipo">Tipo</span>':'';
  const desc=sub||[sameText(b.pista,b.nome)?'':b.pista,b.classe?capitalize(b.classe):'',b.nomes?.length?'Também: '+b.nomes.slice(0,2).join(', '):''].filter(Boolean).join(' · ');
  return '<button type="button" class="listrow itemFicha" data-rec="'+esc(action)+'">'+(b.tipo?'<span class="pic camada">'+svg('group')+'</span>':picIcon(axis))+'<span class="text"><span>'+esc(b.nome||'Ficha')+'</span>'+tipo+(desc?'<small>'+esc(desc)+'</small>':'')+'</span>'+svg('go')+'</button>';
}
function fichaSearchText(e:Entry){
  const b=e.body||{};
  return norm([b.nome,b.pista,b.classe,...(b.nomes||[])].join(' '));
}
function relatosListHtml(q:string){
  const relatos=repo.byKind('relato');
  const rascunhos=repo.byKind('rascunho').filter(r=>r.body?.classe==='relato');
  const ativos=new Map<string,Entry>();
  const novos:Entry[]=[];
  for(const r of rascunhos){if(r.body?.destino)ativos.set(r.body.destino,r);else novos.push(r);}
  const hit=(...parts:any[])=>!q||norm(parts.filter(Boolean).join(' ')).includes(q);
  let html='';
  for(const r of novos){
    const nome=(r.body?.titulo||'').trim()||shortText((r.body?.texto||'').trim(),56)||'Rascunho';
    if(!hit(nome,r.body?.texto))continue;
    html+='<div class="linha16"><button type="button" class="listrow" data-rec="resume-rasc:relato:'+r.id+'"><span class="text">'+esc(nome)+'<small>Rascunho</small></span></button>'+icoBtn('delete-rasc:'+r.id,'trash','Descartar rascunho de '+nome)+'</div>';
  }
  for(const f of relatos){
    const ativo=ativos.get(f.id)||(relDraft?.destino===f.id?{id:relDraft.rascunhoId||'local',body:{titulo:relDraft.title,texto:relDraft.text}}:null);
    const texto=ativo?.body?.texto??f.body?.texto??'';
    if(!hit(f.body?.titulo,texto,ativo?.body?.titulo))continue;
    const detalhe=ativo?'Edição em andamento':norm(f.body?.titulo)===norm(texto)?'':shortText(String(texto).trim(),88);
    const editAction=ativo&&relDraft?.destino===f.id?'resume-rel-draft:':('edit-relato:'+f.id);
    html+='<div class="linha16"><button type="button" class="listrow" data-rec="relato:'+f.id+'"><span class="text">'+esc(f.body?.titulo||'Relato')+'<small>'+esc(detalhe)+'</small></span></button>'+icoBtn(editAction,'pen',(ativo?'Retomar edição de ':'Editar relato ')+(f.body?.titulo||''))+icoBtn('delete-relato:'+f.id,'trash','Excluir relato '+(f.body?.titulo||''))+'</div>';
  }
  const draftNovo=relDraft&&!relDraft.destino&&relDraft.rascunhoId&&!repo.get(relDraft.rascunhoId)?'<div class="linha16"><button type="button" class="listrow" data-rec="resume-rel-draft:"><span class="text">'+esc((relDraft.title||'').trim()||shortText(relDraft.text.trim(),56)||'Rascunho')+'<small>Rascunho</small></span></button></div>':'';
  return (draftNovo+html)||'<p class="rec-muted">'+(q?'Nenhum relato encontrado.':'Nenhum relato salvo.')+'</p>';
}
function renderSearchResults(target:HTMLElement){
  if(searchLoading&&!searchResults){target.innerHTML='<p class="rec-muted" role="status">Buscando…</p>';return;}
  if(!searchResults){target.innerHTML='';return;}
  let html=searchResults.map(e=>{
    if(e.kind==='evento')return rowHtml('event:'+e.id,e.body?.titulo||'Evento',shortText(e.body?.texto,95),'scene');
    if(e.kind==='ficha')return itemFichaHtml('ref:'+e.id,e);
    if(e.kind==='relato')return rowHtml('relato:'+e.id,e.body?.titulo||'Relato',shortText(e.body?.texto,88),'page');
    return rowHtml('entry:'+e.id,resultTitle(e),KIND_LABEL[e.kind],e.kind==='marca'?'tag':e.kind==='ligacao'?'link':e.kind==='rascunho'?'pen':'detail');
  }).join('');
  html=stackHtml(html)||'<p class="rec-muted">Nenhum resultado encontrado.</p>';
  if(searchError)html+='<p class="rec-alert" role="alert">'+esc(searchError)+'</p>';
  if(searchCursor)html+='<div class="between"><button type="button" class="ghost" data-rec="more-search"'+(searchLoading?' disabled':'')+'>'+(searchLoading?'Buscando…':'Carregar mais')+'</button></div>';
  target.innerHTML=html;
}
function buildSearchQuery(){
  const q:Record<string,any>={};
  if(filters.ficha)q.ficha=filters.ficha;
  if(filters.obra)q.obra=filters.obra;
  if(filters.papel)q.papel=filters.papel;
  if(filters.nome.trim())q.nome=filters.nome.trim();
  if(filters.pontoDeVista.trim())q.pontoDeVista=filters.pontoDeVista.trim();
  if(filters.perspectiva)q.perspectiva=filters.perspectiva;
  if(filters.texto.trim())q.texto=filters.texto.trim();
  if(filters.rel.trim())q.rel=filters.rel.trim();
  if(filters.estado.trim())q.estado=filters.estado.trim();
  if(filters.eixo)q.eixo=filters.eixo;
  if(filters.incertas==='true')q.incertas=true;
  else if(filters.incertas==='false')q.incertas=false;
  if(filters.descendentes)q.descendentes=true;
  if(filters.contidos)q.contidos=true;
  if(filters.herdar)q.herdar=true;
  return q;
}
async function runSearch(){
  searchQuery=buildSearchQuery();
  if(!Object.keys(searchQuery).length){searchResults=null;searchCursor=null;searchError='';render();return;}
  searchLoading=true;searchError='';searchResults=null;searchCursor=null;
  render();
  try{
    const r=await repo.search(searchQuery);
    if(disposed)return;
    searchResults=r.items||[];searchCursor=r.nextCursor||null;
    for(const e of searchResults)repo.put(e);
  }catch(e){searchError=(e as Error).message||'Não foi possível buscar.';}
  searchLoading=false;
  if(!disposed&&screen.v==='list')fillList();
}
async function moreSearch(){
  if(!searchQuery||!searchCursor||searchLoading)return;
  searchLoading=true;
  const target=elId('results');if(target)renderSearchResults(target);
  try{
    const r=await repo.search(searchQuery,searchCursor);
    if(disposed)return;
    searchResults=[...(searchResults||[]),...(r.items||[])];searchCursor=r.nextCursor||null;
    for(const e of searchResults)repo.put(e);
  }catch(e){searchError=(e as Error).message||'Não foi possível buscar.';}
  searchLoading=false;
  if(!disposed&&screen.v==='list')fillList();
}
function capitalize(t:string){return t?t.charAt(0).toUpperCase()+t.slice(1):'';}

let loadingKey='';
let editorDataRequested=false;
let failedKeys=new Set<string>();
let lastLoadError='';
function ensureForRender(kinds:Kind[],key:string):boolean{
  const missing=kinds.filter(k=>!repo.loaded.has(k)&&!repo.unavailable.has(k));
  if(!missing.length){failedKeys.delete(key);return true;}
  if(failedKeys.has(key))return true;
  if(loadingKey!==key){
    loadingKey=key;
    const r=repo;
    r.ensureKinds(missing).then(()=>{failedKeys.delete(key);}).catch(e=>{if(!disposed&&repo===r){failedKeys.add(key);lastLoadError=conflictMessage(e);}}).finally(()=>{loadingKey='';if(!disposed&&repo===r&&!dialogEl.open)render();});
  }
  return false;
}
function loadingHtml(){return '<p class="rec-muted" role="status">Carregando registros…</p><div id="rec-page-alert" class="rec-alert" role="alert"></div>';}
function ensureEditorDataSoon(){
  if(editorDataRequested)return;editorDataRequested=true;
  const r=repo;
  window.setTimeout(()=>{
    if(disposed||!r||repo!==r)return;
    r.ensureKinds(['evento','ficha','marca','ligacao']).then(()=>{
      if(disposed||repo!==r)return;
      if(screen.v==='write')updateWriteDynamic();
      else if(screen.v==='event'&&!dialogEl.open)render();
    }).catch(()=>{});
  },350);
}
function escapeRx(s:string){let out='';for(const c of s)out+=('.*+?^$()|[]{}\\'.includes(c)?'\\'+c:c);return out;}

function emptyEventDraft():EventDraft{
  return {newId:uuid(),title:'',text:'',meaning:'',perspective:'',marks:[],newFichas:[],fichaEdits:new Map(),fichaOriginals:new Map(),notes:[],originalNotes:new Map(),links:[],changed:false};
}
function fichaBodyById(id:string):FichaBody|null{
  const n=draftEvent?.newFichas.find(f=>f.id===id);
  if(n)return n.body;
  const ed=draftEvent?.fichaEdits.get(id);
  if(ed)return ed;
  const e=repo.get(id);
  return e?.kind==='ficha'?e.body:null;
}
function fichaEntryById(id:string):{id:string;body:FichaBody}|null{
  const b=fichaBodyById(id);return b?{id,body:b}:null;
}
function allFichasForUi():{id:string;body:FichaBody}[]{
  const out:{id:string;body:FichaBody}[]=repo.byKind('ficha').map(e=>({id:e.id,body:e.body as FichaBody}));
  if(draftEvent){
    for(const f of draftEvent.newFichas)if(!out.some(x=>x.id===f.id))out.push({id:f.id,body:f.body});
    for(const [id,b] of draftEvent.fichaEdits){const i=out.findIndex(x=>x.id===id);if(i>=0)out[i]={id,body:b};else out.push({id,body:b});}
  }
  return out;
}
function axisOfFicha(id:string):Axis{return (fichaBodyById(id)?.eixo||'oque') as Axis;}
function markAxisOf(m:{alvos:Alvo[]}):Axis{return m.alvos.length?axisOfFicha(m.alvos[0].id):'oque';}
function marksOfEvent(id:string){return repo.byKind('marca').filter(m=>m.body?.evento===id);}
function notesOn(id:string){return repo.byKind('nota').filter(n=>n.body?.em===id);}
function linksInvolving(id:string){return repo.byKind('ligacao').filter(l=>l.body?.de===id||l.body?.para===id);}
function linksFrom(id:string){return repo.byKind('ligacao').filter(l=>l.body?.de===id);}
function isEventId(id:string){return repo.get(id)?.kind==='evento';}
function cleanAlvo(a:Alvo):Alvo{
  const out:Alvo={alvoId:a.alvoId||uuid(),id:a.id,papel:(a.papel||'').trim()||'em aberto'};
  const obra=trimOpt(a.obra);if(obra)out.obra=obra;
  const pdv=trimOpt(a.pontoDeVista);if(pdv)out.pontoDeVista=pdv;
  const forma=trimOpt(a.forma);if(forma)out.forma=forma;
  if(a.preferencia&&['gosto','interesse','evito'].includes(a.preferencia.tipo)){
    const pref:Preferencia={tipo:a.preferencia.tipo};const nota=trimOpt(a.preferencia.nota);if(nota)pref.nota=nota;out.preferencia=pref;
  }
  return out;
}
function cleanFichaBody(b:FichaBody):FichaBody{
  const out:FichaBody={eixo:b.eixo,classe:(b.classe||'objeto').trim()||'objeto',nome:(b.nome||'').trim(),tipo:!!b.tipo};
  const pista=trimOpt(b.pista);if(pista)out.pista=pista;
  if(b.nomes){const nomes=unique(b.nomes.map(x=>String(x||'').trim()).filter(x=>x&&!sameText(x,b.nome))).slice(0,250);if(nomes.length)out.nomes=nomes;}
  if(b.eu!==undefined)out.eu=b.eu;
  if(Number.isInteger(b.de))out.de=b.de as number;
  if(Number.isInteger(b.ate))out.ate=b.ate as number;
  if(b.pessoa)out.pessoa=b.pessoa;
  if(b.estimativa!==undefined)out.estimativa=b.estimativa;
  if(Number.isInteger(b.ano))out.ano=b.ano as number;
  if(b.semestre===1||b.semestre===2)out.semestre=b.semestre;
  if(isIso(b.inicio))out.inicio=b.inicio as string;
  if(isIso(b.fim))out.fim=b.fim as string;
  return out;
}
function cleanEventoBody(b:EventoBody):EventoBody{
  const out:EventoBody={titulo:(b.titulo||'').trim(),texto:b.texto};
  const sign=trimOpt(b.significado);if(sign)out.significado=sign;
  const persp=trimOpt(b.perspectiva);if(persp)out.perspectiva=persp;
  if(b.fontes?.length)out.fontes=b.fontes.map(f=>{const x:any={relato:f.relato,revision:f.revision,de:f.de,ate:f.ate,trecho:f.trecho};const mot=trimOpt(f.motivo);if(mot)x.motivo=mot;return x;});
  return out;
}
function cleanLigacaoBody(b:LigacaoBody):LigacaoBody{
  const out:LigacaoBody={de:b.de,para:b.para,rel:(b.rel||'').trim()||'relacionado'};
  if(b.escopo)out.escopo=b.escopo;
  const est=trimOpt(b.estado);if(est)out.estado=est;
  const qual=trimOpt(b.qualificador);if(qual)out.qualificador=qual;
  const aut=trimOpt(b.autor);if(aut)out.autor=aut;
  const fonte=trimOpt(b.fonte);if(fonte)out.fonte=fonte;
  return out;
}
function cleanMarcaBody(b:MarcaBody):MarcaBody{
  return {evento:b.evento,recorte:b.recorte?{de:b.recorte.de,ate:b.recorte.ate,trecho:b.recorte.trecho}:null,modo:b.modo==='duvida'?'duvida':'conjunto',alvos:b.alvos.map(cleanAlvo)};
}
function cleanRascunhoBody(b:RascunhoBody):RascunhoBody{
  const out:RascunhoBody={titulo:b.titulo||'',texto:b.texto||'',classe:b.classe};
  if(b.destino)out.destino=b.destino;
  const sign=trimOpt(b.significado);if(sign)out.significado=sign;
  if(typeof b.base==='number')out.base=b.base;
  return out;
}
function cleanRelatoBody(b:RelatoBody):RelatoBody{return {titulo:(b.titulo||'').trim(),texto:b.texto};}
function cleanNotaBody(b:NotaBody):NotaBody{return {em:b.em,texto:b.texto||'',classe:(b.classe||'observacao').trim()||'observacao'};}

function marcaBodyFromDraft(m:MarkDraft,eventId:string,text:string):MarcaBody{
  let recorte:Recorte|null=null;
  if(m.l>=0&&m.r>m.l)recorte=recorteDeSpan(text,m.l,m.r);
  return cleanMarcaBody({evento:eventId,recorte,modo:m.modo,alvos:m.alvos});
}
function markChangedFromOriginal(m:MarkDraft,eventId:string,text:string):boolean{
  if(!m.original||!m.originalBody)return true;
  const body=marcaBodyFromDraft(m,eventId,text);
  return JSON.stringify(body)!==JSON.stringify(cleanMarcaBody(m.originalBody));
}
function buildEventChanges(d:EventDraft):Change[]{
  const changes:Change[]=[];
  const eventId=d.id||d.newId;
  for(const nf of d.newFichas){
    if(nf.body.nome.trim()&&!repo.get(nf.id))changes.push({id:nf.id,kind:'ficha',expectedRevision:0,body:cleanFichaBody(nf.body)});
  }
  for(const [id,body] of d.fichaEdits){
    const orig=d.fichaOriginals.get(id);
    const clean=cleanFichaBody(body);
    if(orig&&JSON.stringify(cleanFichaBody(orig))!==JSON.stringify(clean)){
      const entry=repo.get(id);
      changes.push({id,kind:'ficha',expectedRevision:entry?.revision??1,body:clean});
    }
  }
  const evBody=cleanEventoBody({titulo:d.title,texto:d.text,significado:d.meaning,perspectiva:d.perspective,fontes:d.fontes});
  if(!d.id){
    changes.push({id:eventId,kind:'evento',expectedRevision:0,body:evBody});
  }else{
    const orig=d.originalBody?cleanEventoBody(d.originalBody):null;
    if(!orig||JSON.stringify(orig)!==JSON.stringify(evBody)){
      changes.push({id:eventId,kind:'evento',expectedRevision:d.expectedRevision??repo.get(eventId)?.revision??1,body:evBody});
    }
  }
  for(const m of d.marks){
    if(m.deleted){
      if(m.original)changes.push({id:m.id,kind:'marca',expectedRevision:m.expectedRevision,body:null});
      continue;
    }
    if(m.review&&m.l<0)continue;
    const body=marcaBodyFromDraft(m,eventId,d.text);
    if(!body.alvos.length)continue;
    if(m.original){
      if(markChangedFromOriginal(m,eventId,d.text))changes.push({id:m.id,kind:'marca',expectedRevision:m.expectedRevision,body});
    }else{
      changes.push({id:m.id,kind:'marca',expectedRevision:0,body});
    }
  }
  const seenNotes=new Set<string>();
  for(const n of d.notes){
    if(n.deleted||!n.texto.trim())continue;
    seenNotes.add(n.id);
    const body=cleanNotaBody({em:eventId,texto:n.texto,classe:n.classe});
    if(n.original){
      const orig=d.originalNotes.get(n.id);
      if(orig&&n.dirty&&JSON.stringify(cleanNotaBody(orig.body))!==JSON.stringify(body))changes.push({id:n.id,kind:'nota',expectedRevision:n.expectedRevision,body});
    }else changes.push({id:n.id,kind:'nota',expectedRevision:0,body});
  }
  for(const [id,orig] of d.originalNotes){
    if(!seenNotes.has(id))changes.push({id,kind:'nota',expectedRevision:orig.revision,body:null});
  }
  for(const l of d.links){
    changes.push({id:l.id,kind:'ligacao',expectedRevision:0,body:cleanLigacaoBody({de:eventId,para:l.para,rel:l.rel,escopo:l.escopo,estado:l.estado,qualificador:l.qualificador,autor:l.autor,fonte:l.fonte})});
  }
  if(d.rascunhoId){
    changes.push({id:d.rascunhoId,kind:'rascunho',expectedRevision:d.rascunhoRevision??repo.get(d.rascunhoId)?.revision??1,body:null});
  }
  return changes;
}

function loadMarksIntoDraft(eventEntry:Entry,d:EventDraft){
  const text=String(eventEntry.body?.texto||'');
  for(const me of marksOfEvent(eventEntry.id)){
    const body=me.body as MarcaBody;
    const span=spanDeRecorte(text,body.recorte);
    d.marks.push({
      id:me.id,expectedRevision:me.revision,original:true,originalBody:clone(body),
      l:span?span.l:-1,r:span?span.r:-1,review:false,modo:body.modo||'conjunto',
      alvos:(body.alvos||[]).map(a=>clone(a)),dirty:false
    });
  }
  for(const ne of notesOn(eventEntry.id)){
    d.originalNotes.set(ne.id,ne);
    d.notes.push({id:ne.id,expectedRevision:ne.revision,original:true,texto:ne.body?.texto||'',classe:ne.body?.classe||'observacao',dirty:false});
  }
  d.originalBody=clone(eventEntry.body as EventoBody);
}
async function startEditEvent(id:string){
  try{await repo.ensureKinds(['evento','marca','nota','ligacao','ficha']);}catch{}
  if(disposed)return;
  const e=repo.get(id);
  if(!e||e.kind!=='evento'){void openEntryId(id);return;}
  if(draftEvent?.changed)await persistEventDraft();
  const d=emptyEventDraft();
  d.id=e.id;d.expectedRevision=e.revision;d.newId=e.id;
  d.title=e.body?.titulo||'';d.text=e.body?.texto||'';d.meaning=e.body?.significado||'';d.perspective=e.body?.perspectiva||'';d.fontes=e.body?.fontes?clone(e.body.fontes):undefined;
  loadMarksIntoDraft(e,d);
  draftEvent=d;
  if(screen.v!=='write')trail.push(screen);
  screen={v:'write'};render();
}
async function resumeRascunhoEntry(r:Entry){
  if(!r||r.kind!=='rascunho')return;
  const b=r.body as RascunhoBody;
  if(b.classe==='relato'){
    relDraft={rascunhoId:r.id,rascunhoRevision:r.revision,destino:b.destino||undefined,base:b.base,title:b.titulo||'',text:b.texto||'',dirty:false};
    if(screen.v!=='redacao')trail.push(screen);
    screen={v:'redacao'};render();return;
  }
  if(b.destino||b.detalhes){
    await repo.ensureKinds(['evento','marca','nota','ligacao','ficha']);
    if(disposed)return;
  }
  if(draftEvent?.changed&&draftEvent.rascunhoId!==r.id)await persistEventDraft();
  const d=emptyEventDraft();
  d.rascunhoId=r.id;d.rascunhoRevision=r.revision;d.newId=b.destino||uuid();
  d.title=b.titulo||'';d.text=b.texto||'';d.meaning=b.significado||'';d.changed=false;
  if(b.destino){
    const ev=repo.get(b.destino);
    if(ev&&ev.kind==='evento'){
      if(b.base!==undefined&&b.base!==ev.revision){pageAlert('O evento mudou desde o início do rascunho. O texto permanece guardado.');return;}
      d.id=ev.id;d.expectedRevision=b.base??ev.revision;d.base=b.base;
      d.perspective=ev.body?.perspectiva||'';d.fontes=ev.body?.fontes?clone(ev.body.fontes):undefined;
      const tmp=emptyEventDraft();loadMarksIntoDraft(ev,tmp);
      d.marks=tmp.marks;d.notes=tmp.notes;d.originalNotes=tmp.originalNotes;d.originalBody=tmp.originalBody;
    }else{
      d.id=undefined;d.newId=uuid();
    }
  }
  if(b.detalhes)restoreDetails(d,b.detalhes,id=>repo.get(id)??undefined,spanDeRecorte);
  draftEvent=d;
  if(screen.v!=='write')trail.push(screen);
  screen={v:'write'};render();
}

async function storeDraft(d:RelatoDraft|EventDraft,body:RascunhoBody){
  const owner=repo;
  const id=d.rascunhoId||uuid();
  const expectedRevision=d.rascunhoRevision??owner.get(id)?.revision??0;
  const change:Change={id,kind:'rascunho',expectedRevision,body};
  const saved=await currentOpts.api('repertoire_apply',{profileId:currentOpts.profileId,operationId:uuid(),changes:[change]});
  if(disposed||owner!==repo)return;
  if(saved?.status&&saved.status!=='confirmed'&&saved.status!=='pending')throw Error('O rascunho não foi salvo. Confira as alterações.');
  d.rascunhoId=id;d.rascunhoRevision=expectedRevision+1;
  pendingNotice=saved?.status==='pending'?'Rascunho guardado neste aparelho. Aguardando confirmação.':'';
  owner.updateCache([change]);
}
async function persistEventDraft(){
  const d=draftEvent;if(!d||!d.changed)return;
  const detalhes=eventDetails(d,buildEventChanges(d));
  if(!d.rascunhoId&&!d.title&&!d.text&&!d.meaning&&!detalhes)return;
  const body=cleanRascunhoBody({titulo:d.title,texto:d.text,classe:'evento',significado:d.meaning,destino:d.id,base:d.id?d.expectedRevision:undefined});
  if(detalhes)body.detalhes=detalhes;
  await storeDraft(d,body);
  d.changed=false;
}
async function discardEventDraft(){
  const d=draftEvent;if(!d)return;
  if(d.rascunhoId&&repo.get(d.rascunhoId)){
    await confirmDeleteEntry(repo.get(d.rascunhoId)!,'Descartar rascunho de evento?','O texto ainda não salvo como evento será perdido. Os eventos salvos permanecem.',()=>{draftEvent=null;});
    return;
  }
  if(!d.changed&&!d.id){draftEvent=null;return;}
  const ok=await askSheet('Descartar rascunho de evento?','<p>As alterações deste rascunho serão perdidas. Os eventos salvos permanecem.</p>','Descartar',true);
  if(ok){draftEvent=null;screen={v:'list',tab:'eventos'};render();}
}

function toolsHtml(){
  return '<div class="tools">'+AXES.map(k=>'<button type="button" class="'+AXIS_ICON[k]+'" data-rec="tool:'+k+'">'+svg(AXIS_ICON[k])+esc(AXIS_NAME[k])+'</button>').join('')+'</div>';
}
function draftDateHint(){
  const d=draftEvent;if(!d||!d.text.trim())return null;
  const marksWhen=d.marks.filter(m=>!m.deleted&&!m.review&&m.l>=0&&markAxisOf(m)==='quando');
  for(const p of extrairDatas(d.text)){
    if(dismissedDates.has(p.l+'_'+p.r+'_'+d.text.slice(p.l,p.r)))continue;
    if(marksWhen.some(m=>m.l<p.r&&m.r>p.l))continue;
    return {l:p.l,r:p.r,parsed:p};
  }
  return null;
}
function dicaHtml(){
  const h=draftDateHint();if(!h)return '';
  return '<div class="dica12">'+btn('date-hint:'+h.l+':'+h.r,'Marcar “'+shortText(h.parsed.texto,38)+'”','ghost','when')+icoBtn('dismiss-date:'+h.l+':'+h.r,'close','Dispensar sugestão')+'</div>';
}
function draftRefsMap(d:EventDraft){
  const map=new Map<string,Set<string>>();
  const add=(id:string,role:string)=>{if(!id)return;if(!map.has(id))map.set(id,new Set());if(role)map.get(id)!.add(role);};
  for(const m of d.marks){
    if(m.deleted||m.review||m.modo==='duvida')continue;
    for(const a of m.alvos){
      if(fichaBodyById(a.id)?.eu)continue;
      add(a.id,a.papel);if(a.obra)add(a.obra,'Obra');
    }
  }
  return map;
}
function eventRefsMap(ev:Entry){
  const map=new Map<string,Set<string>>();
  const add=(id:string,role:string)=>{if(!id)return;if(!map.has(id))map.set(id,new Set());if(role)map.get(id)!.add(role);};
  for(const m of marksOfEvent(ev.id)){
    const b=m.body as MarcaBody;if(b.modo==='duvida')continue;
    for(const a of b.alvos){
      if(fichaBodyById(a.id)?.eu)continue;
      add(a.id,a.papel);if(a.obra)add(a.obra,'Obra');
    }
  }
  for(const l of linksInvolving(ev.id)){
    const b=l.body as LigacaoBody;
    if(isEventId(b.de)&&isEventId(b.para))continue;
    const other=b.de===ev.id?b.para:b.de;
    if(other)add(other,b.rel);
  }
  return map;
}
function contextOptions(axis:Axis,anchors:Map<string,Set<string>>,excludeEventId:string){
  if(!anchors.size)return [];
  const options=new Map<string,{id:string;body:FichaBody;score:number;freq:number;ev:Entry}>();
  for(const ev of repo.byKind('evento')){
    if(ev.id===excludeEventId)continue;
    const refs=eventRefsMap(ev);
    const shared=[...anchors.keys()].filter(id=>refs.has(id));
    if(!shared.length)continue;
    for(const id of refs.keys()){
      if(anchors.has(id))continue;
      const f=fichaEntryById(id);if(!f||f.body.eixo!==axis)continue;
      const best=options.get(id);
      if(!best||best.score<shared.length)options.set(id,{id,body:f.body,score:shared.length,freq:1,ev});
      else if(best.score===shared.length)best.freq++;
    }
  }
  const list=[...options.values()].sort((a,b)=>b.score-a.score||b.freq-a.freq);
  return list.filter(o=>o.score===list[0].score);
}
function contextHintsHtmlFor(anchors:Map<string,Set<string>>,excludeEventId:string){
  if(!anchors.size)return '';
  const used=new Set([...anchors.keys()].map(id=>axisOfFicha(id)));
  let rows='';
  for(const axis of AXES){
    if(used.has(axis)||skippedHints.has(axis))continue;
    const opts=contextOptions(axis,anchors,excludeEventId);if(!opts.length)continue;
    const nomes=unique(opts.map(o=>o.body.nome));
    rows+='<div class="facetRow" role="group" aria-label="Sugestões · '+esc(AXIS_NAME[axis])+'"><b>'+esc(AXIS_NAME[axis])+'</b><div>'+nomes.slice(0,2).map(nome=>{
      const igual=opts.filter(o=>o.body.nome===nome),o=igual[0];
      return '<button type="button" class="'+AXIS_ICON[axis]+'" data-rec="suggest:'+axis+':'+o.id+'" title="'+esc(nome)+'">'+svg(o.body.tipo?'group':AXIS_ICON[axis])+'<span>'+esc(nome)+'</span></button>';
    }).join('')+'</div><button type="button" class="ghost" data-rec="hints:'+axis+'">Mais</button></div>';
  }
  return rows?'<div class="hintGroup"><small>Sugestões</small>'+rows+'</div>':'';
}
function updateWriteDynamic(){
  const d=draftEvent;if(!d||screen.v!=='write')return;
  const ink=elId('rec-ink');if(ink)ink.innerHTML=tintaHtml(d);
  const idx=elId('rec-mark-index');if(idx)idx.innerHTML=markIndexHtml(d);
  const hint=elId('rec-date-hint');if(hint)hint.innerHTML=dicaHtml();
  const hints=elId('rec-hints');if(hints)hints.innerHTML=contextHintsHtmlFor(draftRefsMap(d),d.id||d.newId);
  const rel=elId('rec-related');if(rel)rel.innerHTML=relatedIndexHtml(d);
  const split=elId('rec-split');if(split)split.innerHTML=splitChoiceHtml(d);
  const more=elId('rec-more');if(more)more.innerHTML=moreWriteHtml(d);
  const self=elId('eu10') as HTMLInputElement|null;if(self)self.checked=euTargetsInDraft(d).length>0;
  const meaning=elId('meaning');if(meaning)meaning.classList.toggle('filled',!!d.meaning);
}
function tintaHtml(d:EventDraft){
  const ms=d.marks.filter(m=>!m.deleted&&!m.review&&m.l>=0&&m.r>m.l);
  const cuts=unique([0,d.text.length,...ms.flatMap(m=>[m.l,m.r])]).sort((a,b)=>a-b);
  let html='';
  for(let i=0;i<cuts.length-1;i++){
    const a=cuts[i],b=cuts[i+1],t=esc(d.text.slice(a,b));
    const hits=ms.filter(m=>m.l<=a&&m.r>=b).sort((u,v)=>(u.r-u.l)-(v.r-v.l));
    if(!hits.length){html+=t;continue;}
    const m=hits[0];
    html+='<span class="ink '+AXIS_ICON[markAxisOf(m)]+(m.modo==='duvida'?' warning':'')+(hits.length>1?' inside':'')+'">'+t+'</span>';
  }
  return html+(d.text.endsWith('\n')?' ':'');
}
function markIndexHtml(d:EventDraft){
  const fs=new Set<string>(),pend=d.marks.filter(m=>!m.deleted&&m.review);
  for(const m of d.marks){if(m.deleted||m.review)continue;for(const a of m.alvos)fs.add(a.id);}
  const total=[...fs].filter(id=>fichaBodyById(id)).length;
  if(!total&&!pend.length)return '';
  const extra=pend.length?'<span class="duvida14">'+pend.length+' a conferir</span>':'';
  return '<button type="button" class="linha14" data-rec="draft-refs">'+svg('tag')+'<span>Marcações</span><span class="conta14">'+total+'</span>'+extra+svg('go')+'</button>';
}
function relatedIndexHtml(d:EventDraft){
  const n=draftNeighbors(d).length;
  return n?'<div class="indice14"><button type="button" class="linha14" data-rec="draft-related">'+svg('link')+'<span>Eventos relacionados</span><span class="conta14">'+n+'</span>'+svg('go')+'</button></div>':'';
}
function splitChoiceHtml(d:EventDraft){
  return corteFrase(d.text)>0&&d.title.trim()?'<div class="split10">'+actionBtn('split-event','Separar em duas cenas','scene')+'</div>':'';
}
function moreWriteHtml(d:EventDraft){
  if(!d.text.trim()&&!d.title.trim()&&!d.changed)return '';
  return d.notes.length?'<div class="indice14"><button type="button" class="linha14" data-rec="draft-notes">'+svg('detail')+'<span>Anotações</span><span class="conta14">'+d.notes.length+'</span>'+svg('go')+'</button></div>':'';
}
function euTargetsInDraft(d:EventDraft){
  const out:{m:MarkDraft;a:Alvo;i:number}[]=[];
  for(const m of d.marks){if(m.deleted)continue;m.alvos.forEach((a,i)=>{if(fichaBodyById(a.id)?.eu&&norm(a.papel)==='participou')out.push({m,a,i});});}
  return out;
}
function findUniqueWordSpan(text:string,name:string,axis:Axis,excludeMarks:MarkDraft[]){
  if(!name.trim())return null;
  const re=new RegExp('(?<![\\p{L}\\p{N}])'+escapeRx(name)+'(?![\\p{L}\\p{N}])','giu');
  const hits:[number,number][]=[];
  for(const m of text.matchAll(re)){
    const l=m.index??0,r=l+m[0].length;
    if(excludeMarks.some(x=>!x.deleted&&!x.review&&x.l<r&&x.r>l&&markAxisOf(x)===axis))continue;
    hits.push([l,r]);
  }
  return hits.length===1?{l:hits[0][0],r:hits[0][1]}:null;
}
function writeScreenHtml(){
  if(!draftEvent)draftEvent=emptyEventDraft();
  const d=draftEvent,editing=!!d.id,parent=d.originId?repo.get(d.originId):null;
  return (editing?'<div class="titulo14"><h1 tabindex="-1">Editar evento</h1></div>':'<div class="titulo14"><h1 tabindex="-1">Novo evento</h1>'+actionBtn('open-new-relato','Relato livre','page')+'</div>')+
    (parent?noticeHtml('A partir de “'+(parent.body?.titulo||parent.body?.nome||'registro')+'”'):'')+
    inputHtml('evName','Título',d.title,'Um título curto')+
    '<label for="body">O que aconteceu?</label>'+
    '<div class="write escrita14"><div class="editor10"><div id="rec-ink" aria-hidden="true">'+tintaHtml(d)+'</div><textarea id="body" rows="3" placeholder="Uma frase ou um parágrafo.">'+esc(d.text)+'</textarea></div>'+
    toolsHtml()+'<div id="rec-date-hint">'+dicaHtml()+'</div><div id="rec-hints">'+contextHintsHtmlFor(draftRefsMap(d),d.id||d.newId)+'</div></div>'+
    '<div id="extras10"><label class="check9 self10"><input type="checkbox" id="eu10" '+(euTargetsInDraft(d).length?'checked':'')+'>Eu participei</label>'+
    (repo.byKind('evento').length?'<button type="button" class="ghost" data-rec="draft-link">'+svg('link')+'Ligar evento</button>':'')+'</div>'+
    '<div id="rec-mark-index">'+markIndexHtml(d)+'</div>'+
    '<label class="sign14" for="meaning">'+svg('heart')+'Por que guardar esta lembrança?</label>'+
    '<textarea rows="1" id="meaning" class="'+(d.meaning?'filled':'')+'" placeholder="Opcional">'+esc(d.meaning)+'</textarea>'+
    primaryBtn('save-event',editing?'Salvar alterações':'Salvar evento','yes')+
    '<div id="whereNext"></div><div id="rec-related">'+relatedIndexHtml(d)+'</div>'+
    '<div id="rec-split">'+splitChoiceHtml(d)+'</div><div id="rec-more">'+moreWriteHtml(d)+'</div>'+
    '<div id="rec-page-alert" class="rec-alert" role="alert"></div>';
}
let mirrorObserver:any=null;
function syncMirrorSize(){
  const ta=elId('body') as HTMLTextAreaElement|null,ink=elId('rec-ink');if(!ta||!ink)return;
  ink.style.width=ta.clientWidth+'px';
  ink.style.height=Math.max(ta.clientHeight,ta.scrollHeight)+'px';
  ink.scrollTop=ta.scrollTop;ink.scrollLeft=ta.scrollLeft;
}
function setupMirror(){
  const ta=elId('body') as HTMLTextAreaElement|null,ink=elId('rec-ink');if(!ta||!ink)return;
  try{if(mirrorObserver)mirrorObserver.disconnect();}catch{}
  if(typeof ResizeObserver==='function'){
    try{mirrorObserver=new ResizeObserver(()=>{if(elId('body')===ta)syncMirrorSize();});mirrorObserver.observe(ta);}catch{}
  }
  syncMirrorSize();
}
function refreshMirror(){
  const ta=elId('body') as HTMLTextAreaElement|null,ink=elId('rec-ink');if(!ta||!ink||!draftEvent)return;
  ink.innerHTML=tintaHtml(draftEvent);
  const h=Math.max(ta.clientHeight,ta.scrollHeight);
  ink.style.width=ta.clientWidth+'px';ink.style.height=h+'px';
  ink.scrollTop=ta.scrollTop;ink.scrollLeft=ta.scrollLeft;
  try{(ta.parentElement as HTMLElement).style.height=h+'px';}catch{}
}
function readEventInputsFromDom(){
  const d=draftEvent;if(!d)return;
  const name=elId('evName') as HTMLInputElement|null,body=elId('body') as HTMLTextAreaElement|null,meaning=elId('meaning') as HTMLTextAreaElement|null;
  if(name)d.title=name.value;
  if(body&&body.value!==d.text){const old=d.text,nu=body.value;rewritePositions(d.marks,old,nu);d.text=nu;}
  if(meaning)d.meaning=meaning.value;
  d.changed=true;
}
async function saveEventDraft(){
  const d=draftEvent;if(!d)return;
  readEventInputsFromDom();
  if(!d.title.trim()){pageAlert('Dê um título a este evento.');(elId('evName') as HTMLInputElement|null)?.focus();return;}
  if(!d.text.trim()){pageAlert('Conte o que aconteceu, mesmo que em poucas palavras.');(elId('body') as HTMLTextAreaElement|null)?.focus();return;}
  const pendente=d.marks.find(m=>!m.deleted&&m.review&&!m.original);
  if(pendente){pageAlert('Confira a marcação “'+shortText(pendente.was||'trecho alterado',50)+'” antes de salvar.');return;}
  let changes:Change[]=[];
  try{changes=buildEventChanges(d);}catch(e){pageAlert((e as Error).message);return;}
  if(!changes.length){setFlash('Nada mudou.');render();return;}
  const savedId=d.id||d.newId;
  const res=await performChanges(changes,{where:'page'});
  if(!res||res.canceled)return;
  const pending=!!res.pending;
  setFlash(pending?'Evento guardado neste aparelho; aguardando confirmação.':'Evento salvo.',pending?null:res.receipt?.operationId||null);
  draftEvent=null;
  trail=trail.filter(sc=>sc.v!=='write'&&!((sc.v==='event')&&(sc as any).id===savedId));
  screen={v:'event',id:savedId};render();
}

function passageHtml(text:string,marks:Entry[],live=true){
  if(!text)return '<div class="passage"></div>';
  const valid=marks.map(m=>{const b=m.body as MarcaBody;const span=spanDeRecorte(text,b.recorte);return {m,b,span};}).filter(x=>x.span);
  const cuts=unique([0,text.length,...valid.flatMap(x=>[x.span!.l,x.span!.r])]).sort((a,b)=>a-b);
  let html='';
  for(let i=0;i<cuts.length-1;i++){
    const l=cuts[i],r=cuts[i+1],t=text.slice(l,r);
    const hits=valid.filter(x=>x.span!.l<=l&&x.span!.r>=r).sort((a,b)=>(a.span!.r-a.span!.l)-(b.span!.r-b.span!.l));
    if(!hits.length){html+=esc(t);continue;}
    const h=hits[0];
    const cls='mark '+(AXIS_ICON[h.b.alvos.length?axisOfFicha(h.b.alvos[0].id):'oque'])+(h.b.modo==='duvida'?' warning':'')+(hits.length>1?' nested':'');
    html+=live?'<button type="button" class="'+cls+'" data-rec="mark:'+h.m.id+'">'+esc(t)+'</button>':'<span class="'+cls+'">'+esc(t)+'</span>';
  }
  return '<div class="passage">'+html+'</div>';
}

function eventMarksSummary(evId:string,marks:Entry[]){
  const fs=new Set<string>();let duvidas=0;
  for(const m of marks){const b=m.body as MarcaBody;if(b.modo==='duvida')duvidas++;for(const a of b.alvos)if(fichaEntryById(a.id))fs.add(a.id);}
  if(!marks.length)return {html:'',fichas:fs.size,duvidas};
  const extra=duvidas?'<span class="duvida14">'+duvidas+' em dúvida</span>':'';
  const html='<button type="button" class="linha14" data-rec="event-refs:'+evId+'">'+svg('tag')+'<span>Marcações</span><span class="conta14">'+fs.size+'</span>'+extra+svg('go')+'</button>';
  return {html,fichas:fs.size,duvidas};
}
function eventScreenHtml(id:string){
  const e=repo.get(id);if(!e||e.kind!=='evento')return '<h1 tabindex="-1">Evento</h1><p class="rec-muted">Este evento não está mais disponível ou não foi carregado.</p><div id="rec-page-alert" class="rec-alert" role="alert"></div>';
  const b=e.body as EventoBody,eventText=String(b.texto||''),marks=marksOfEvent(id),notes=notesOn(id);
  const sum=eventMarksSummary(id,marks);
  const relN=neighborsOfEvent(id).length;
  const ownWhen=marks.filter(m=>(m.body as MarcaBody).modo!=='duvida'&&(m.body as MarcaBody).alvos.some(a=>axisOfFicha(a.id)==='quando'));
  const epoca=ownWhen.length?'':inheritedEpochHtml(e);
  const datas=ownWhen.map(m=>{
    const bdy=m.body as MarcaBody;const span=spanDeRecorte(eventText,bdy.recorte);
    const labels=unique(bdy.alvos.map(a=>fichaBodyById(a.id)?.nome||'Ocasião')).join(' / ');
    return '<button type="button" class="timeTag12" data-rec="mark:'+m.id+'">'+svg('when')+esc(span?shortText(eventText.slice(span.l,span.r),40):labels)+'</button>';
  }).join('');
  const fontes=b.fontes?.length?'<button type="button" class="linha14" data-rec="event-fontes:'+id+'">'+svg('page')+'<span>Trecho original</span><span class="conta14">'+b.fontes.length+'</span>'+svg('go')+'</button>':'';
  const notesRow='<button type="button" class="linha14" data-rec="event-notes:'+id+'">'+svg('detail')+'<span>'+(notes.length?'Anotações':'Adicionar nota')+'</span>'+(notes.length?'<span class="conta14">'+notes.length+'</span>':'')+svg(notes.length?'go':'plus')+'</button>';
  const persp=b.perspectiva?'<button type="button" class="ghost rec-persp" data-rec="event-perspective:'+id+'">'+svg('book')+esc(PERSPECTIVAS[b.perspectiva]||b.perspectiva)+'</button>':'';
  const meaning=b.significado?.trim()?'<button type="button" class="sentido14" data-rec="event-meaning:'+id+'">'+svg('heart')+'<span>'+esc(b.significado)+'</span></button>':'';
  const hasOther=repo.byKind('evento').some(x=>x.id!==id);
  return '<div class="titulo14"><h1 tabindex="-1">'+esc(b.titulo||'Evento')+'</h1>'+icoBtn('edit-event:'+id,'pen','Editar evento')+'</div>'+
    persp+
    '<div class="escrita14">'+passageHtml(eventText,marks,true)+toolsHtml()+'<div id="rec-hints">'+contextHintsHtmlFor(eventRefsMap(e),id)+'</div></div>'+
    (epoca||'')+
    (datas?'<div class="tempos12">'+datas+'</div>':'')+
    meaning+
    '<section class="indice14">'+(sum.html||'')+
      (relN?'<button type="button" class="linha14" data-rec="event-related:'+id+'">'+svg('link')+'<span>Eventos relacionados</span><span class="conta14">'+relN+'</span>'+svg('go')+'</button>':'')+
      fontes+notesRow+'</section>'+
    timeRelationHtml(e)+
    '<div class="fila14">'+(hasOther?'<button type="button" class="ghost" data-rec="event-link-menu:'+id+'">'+svg('link')+'Ligar evento</button>':'<span></span>')+
      '<div>'+icoBtn('open-map','map','Ver conexões')+icoBtn('event-related:'+id,'clock','Ver no tempo')+'</div></div>'+
    primaryBtn('new-event','Novo evento','plus')+
    '<div id="rec-page-alert" class="rec-alert" role="alert"></div>';
}
function inverseRel(rel:string){
  const k=norm(rel);
  if(ORDER_INV[rel])return ORDER_INV[rel];
  if(ORDER_INV[k])return ORDER_INV[k];
  if(k==='faz parte de')return 'Inclui';
  if(k==='lembrei a partir de')return 'Lembrança derivada';
  if(k==='inspirou')return 'Inspirado por';
  return rel;
}

function tempoLabel(rel:string,outgoing:boolean){
  if(outgoing)return TEMPO_LABEL[rel]||TEMPO_LABEL[norm(rel)]||capitalize(rel);
  return inverseRel(rel);
}
function timeRelationHtml(e:Entry){
  const id=e.id;
  const rels=linksInvolving(id).filter(l=>{const b=l.body as LigacaoBody;const other=b.de===id?b.para:b.de;return isEventId(other);});
  const itens=rels.map(l=>{
    const b=l.body as LigacaoBody,out=b.de===id,otherId=out?b.para:b.de,other=repo.get(otherId);
    if(!other||other.kind!=='evento')return '';
    return '<div class="pair">'+rowHtml('event:'+other.id,other.body?.titulo||'Evento',tempoLabel(b.rel,out),'scene')+icoBtn('edit-link:'+l.id,'pen','Editar ligação com '+(other.body?.titulo||'evento'))+'</div>';
  }).join('');
  const children=repo.byKind('ligacao').filter(l=>{const b=l.body as LigacaoBody;return b.para===id&&norm(b.rel)==='parte'&&isEventId(b.de);}).map(l=>{
    const other=repo.get(l.body.de);return other&&other.kind==='evento'?rowHtml('event:'+other.id,other.body?.titulo||'Evento',shortText(other.body?.texto,66),'scene'):'';
  }).join('');
  if(!itens&&!children)return '';
  const showLinks=itens?'<div class="stack">'+itens+'</div>':'';
  const kids=children?'<details class="tp-inside"><summary>Cenas que fazem parte deste evento</summary><div class="stack">'+children+'</div></details>':'';
  return '<section class="tp-line">'+lineHtml(actionBtn('event-link-menu:'+id,'Ligar evento','link'),'')+showLinks+kids+'</section>';
}
function inheritedEpochHtml(e:Entry){
  const visit=new Set<string>();
  const find=(id:string,depth=0):{label:string;parent:Entry}|null=>{
    if(depth>4||visit.has(id))return null;visit.add(id);
    const own=marksOfEvent(id).filter(m=>(m.body as MarcaBody).modo!=='duvida'&&(m.body as MarcaBody).alvos.some(a=>axisOfFicha(a.id)==='quando'));
    if(own.length)return {label:unique(own.flatMap(m=>(m.body as MarcaBody).alvos.map(a=>fichaBodyById(a.id)?.nome||'Ocasião'))).join(' · '),parent:repo.get(id)||e};
    for(const l of linksFrom(id)){
      const b=l.body as LigacaoBody;if(norm(b.rel)!=='parte')continue;
      const r=find(b.para,depth+1);if(r)return {label:r.label,parent:repo.get(b.para)||r.parent};
    }
    return null;
  };
  const r=find(e.id);if(!r)return '';
  return '<button type="button" class="ghost heranca14" data-rec="event-related:'+e.id+'">'+svg('when')+esc('Quando · '+r.label+(r.parent&&r.parent.id!==e.id?' · '+r.parent.body?.titulo:''))+'</button>';
}
function neighborsOfEvent(id:string):{event:Entry;direct:{link:Entry;label:string;incoming:boolean}[];common:string[]}[]{
  const ev=repo.get(id);if(!ev||ev.kind!=='evento')return [];
  const mine=eventRefsMap(ev);
  const directMap=new Map<string,{link:Entry;label:string;incoming:boolean}[]>();
  for(const l of linksInvolving(id)){
    const b=l.body as LigacaoBody;const otherId=b.de===id?b.para:b.de;
    if(otherId===id||!isEventId(otherId))continue;
    const out=b.de===id,label=out?(TEMPO_LABEL[b.rel]||capitalize(b.rel)):inverseRel(b.rel);
    if(!directMap.has(otherId))directMap.set(otherId,[]);
    directMap.get(otherId)!.push({link:l,label,incoming:!out});
  }
  const res:{event:Entry;direct:{link:Entry;label:string;incoming:boolean}[];common:string[]}[]=[];
  for(const other of repo.byKind('evento')){
    if(other.id===id)continue;
    const refs=eventRefsMap(other);
    const common=[...mine.keys()].filter(k=>refs.has(k)).map(k=>fichaBodyById(k)?.nome||k);
    const direct=directMap.get(other.id)||[];
    if(common.length||direct.length)res.push({event:other,direct,common:unique(common)});
  }
  return res.sort((a,b)=>(b.direct.length-a.direct.length)||(b.common.length-a.common.length)||String(a.event.body?.titulo).localeCompare(String(b.event.body?.titulo),'pt-BR'));
}
function draftNeighbors(d:EventDraft){
  const mine=draftRefsMap(d);const id=d.id||d.newId;
  const res:{event:Entry;common:string[];direct:{label:string}[]}[]=[];
  for(const other of repo.byKind('evento')){
    if(other.id===id)continue;
    const refs=eventRefsMap(other);
    const common=[...mine.keys()].filter(k=>refs.has(k)).map(k=>fichaBodyById(k)?.nome||k);
    const direct=d.links.filter(l=>l.para===other.id).map(l=>({label:l.rel}));
    if(common.length||direct.length)res.push({event:other,common:unique(common),direct});
  }
  return res.sort((a,b)=>(b.direct.length-a.direct.length)||(b.common.length-a.common.length));
}
function eventFontesHtml(id:string){
  const e=repo.get(id);if(!e)return '';
  const body=e.body as EventoBody;const fontes=body.fontes||[];
  const rows=fontes.map(f=>{
    const rel=repo.get(f.relato);
    const title=rel?.body?.titulo||'Relato';
    return '<article class="rec-fonte"><div class="between"><b>'+esc(title)+'</b><small>Versão '+f.revision+(f.motivo?' · '+esc(f.motivo):'')+'</small></div>'+
      '<p class="rec-trecho">'+esc(f.trecho)+'</p>'+
      (rel?'<div class="between"><span></span><button type="button" class="ghost" data-rec="relato:'+rel.id+'">Abrir relato</button></div>':'')+'</article>';
  }).join('');
  return '<p class="rec-muted">Citações preservadas da revisão usada ao criar esta cena.</p>'+(rows?stackHtml(rows):'<p class="rec-muted">Nenhum trecho citado.</p>')+actionBtn('sheet-cancel','Voltar','back');
}
async function openFontesSheet(id:string){
  try{await repo.ensureKind('relato');}catch{}
  openSheet('Trecho original',eventFontesHtml(id));
}

function conflictMessage(e:unknown){
  const err=e as any;
  if(err?.status===409||['CONFLICT','DATA_EPOCH_CHANGED'].includes(err?.code))return 'O registro mudou em outro aparelho ou sessão. Recarregue e confira antes de salvar de novo.';
  if(err?.code==='OFFLINE'||err?.status===503)return 'Sem confirmação do serviço. A alteração não foi gravada; tente novamente quando a conexão voltar.';
  return err?.message?String(err.message):'Não foi possível concluir a operação.';
}
function presentError(e:unknown,where:'sheet'|'page'='page'){
  const msg=conflictMessage(e);
  if(where==='sheet')sheetAlert(msg);else pageAlert(msg);
  const err=e as any;
  if(err?.status===409)void refreshLoadedAfterConflict();
}
async function refreshLoadedAfterConflict(){
  try{await repo.refreshLoaded();}catch{}
}
function changeActionLabel(ch:Change){return ch.body===null?'Excluir':ch.expectedRevision===0?'Criar':'Atualizar';}
function changeDescription(ch:Change,before:Entry|undefined){
  const b=ch.body||before?.body||{};
  let name='';
  if(ch.kind==='relato'||ch.kind==='evento')name=b.titulo||'';
  else if(ch.kind==='ficha')name=b.nome||'';
  else if(ch.kind==='marca')name='Marcação em '+(repo.get(b.evento)?.body?.titulo||'evento');
  else if(ch.kind==='ligacao')name=(b.rel||'Relação')+' · '+(repo.get(b.de)?.body?.nome||repo.get(b.de)?.body?.titulo||'registro');
  else if(ch.kind==='nota')name=shortText(b.texto||before?.body?.texto||'',60);
  else if(ch.kind==='rascunho')name=b.titulo||shortText(b.texto||'',50)||'Rascunho';
  return name||KIND_LABEL[ch.kind];
}
function changesSummaryHtml(changes:Change[],before:Entry[]){
  const beforeMap=new Map(before.map(e=>[e.id,e]));
  const counts={create:0,update:0,remove:0};
  for(const ch of changes){if(ch.body===null)counts.remove++;else if(ch.expectedRevision===0)counts.create++;else counts.update++;}
  const rows=changes.map(ch=>{
    const act=changeActionLabel(ch),old=beforeMap.get(ch.id);
    const name=changeDescription(ch,old);
    let detail='';
    if(ch.kind==='relato'||ch.kind==='evento'){
      const oldText=old?.body?.texto;
      if(oldText&&ch.body!==null&&oldText!==ch.body.texto)detail='Texto anterior · '+shortText(oldText,120);
    }
    return '<div class="rec-preview-row"><span class="rec-badge '+(ch.body===null?'remove':ch.expectedRevision===0?'create':'update')+'">'+act+'</span><span class="rec-preview-text"><b>'+esc(name)+'</b>'+(detail?'<small>'+esc(detail)+'</small>':'')+'<small>'+KIND_LABEL[ch.kind]+'</small></span></div>';
  }).join('');
  return '<div class="rec-counts"><span>Criar '+counts.create+'</span><span>Atualizar '+counts.update+'</span><span>Excluir '+counts.remove+'</span></div>'+stackHtml(rows);
}
let pendingSheetResolve:((v:any)=>void)|null=null;
function resolvePendingSheet(v:any){const r=pendingSheetResolve;pendingSheetResolve=null;if(r)r(v);}
function askSheet(title:string,bodyHtml:string,yesLabel='Confirmar',danger=false):Promise<boolean>{
  return new Promise(resolve=>{
    if(pendingSheetResolve){const old=pendingSheetResolve;pendingSheetResolve=null;old(false);}
    pendingSheetResolve=(v:any)=>{resolve(!!v);};
    openSheet(title,bodyHtml+'<div class="actions">'+btn('sheet-cancel','Cancelar')+btn('sheet-confirm',yesLabel,danger?'danger solid':'primary')+'</div>');
  });
}
function receiptState(receipt:any):'confirmed'|'pending'|'error'{
  const status=receipt?.status;
  if(['pending','local','uncertain','queued'].includes(status))return 'pending';
  if(status&&!['confirmed'].includes(status))return 'error';
  if(status==='confirmed')return 'confirmed';
  if(receipt?.error)return 'error';
  if(receipt?.result&&(receipt.result.ids||receipt.result.profileId))return 'confirmed';
  if(receipt?.operationId)return 'confirmed';
  return navigator.onLine===false?'pending':'error';
}
async function performChanges(changes:Change[],opts:{where?:'sheet'|'page';preview?:boolean;confirmTitle?:string;confirmIntro?:string;confirmLabel?:string;danger?:boolean}={}):Promise<{canceled?:boolean;receipt?:any;applied?:Change[];pending?:boolean}|null>{
  if(!changes.length)return {canceled:true};
  const hasDelete=changes.some(c=>c.body===null);
  const hasTextRisk=changes.some(c=>{
    if(c.kind!=='evento'||c.expectedRevision<=0)return false;
    const old=repo.get(c.id)?.body;
    return marksOfEvent(c.id).length>0||!!(old?.fontes?.length)||!!(c.body?.fontes?.length);
  });
  const needsPreview=opts.preview||hasDelete||changes.length>1||hasTextRisk;
  let current=changes,submitted=changes,seal:string|undefined,before:Entry[]=[];
  if(needsPreview){
    let okPreview=false;
    for(let attempt=0;attempt<12;attempt++){
      const preview=await currentOpts.api('repertoire_preview',{profileId:currentOpts.profileId,changes:current});
      if(preview?.status==='esclarecer'){
        const next=await resolvePendencies(preview.pendencias||[],current);
        if(!next)return {canceled:true};
        current=next;continue;
      }
      if(preview?.status!=='ok')throw new Error(preview?.message||'Não foi possível preparar a alteração.');
      // The server recomputes derived changes from the original intent when checking the seal.
      submitted=current;
      current=preview.changes||current;seal=preview.seal;before=preview.before||[];okPreview=true;break;
    }
    if(!okPreview)throw new Error('Não foi possível esclarecer as pendências.');
  }
  if(opts.confirmTitle){
    const ok=await askSheet(opts.confirmTitle,(opts.confirmIntro?'<p>'+esc(opts.confirmIntro)+'</p>':'')+changesSummaryHtml(current,before),opts.confirmLabel||'Confirmar',!!opts.danger);
    if(!ok){resolvePendingSheet(false);closeSheet();return {canceled:true};}
  }
  const operationId=uuid();
  const args:Record<string,any>={profileId:currentOpts.profileId,operationId,changes:submitted};
  if(seal)args.seal=seal;
  let receipt:any;
  try{receipt=await currentOpts.api('repertoire_apply',args);}
  catch(e){
    const msg=conflictMessage(e);
    if(dialogEl.open)sheetAlert(msg);else pageAlert(msg);
    const err=e as any;if(err?.status===409)void refreshLoadedAfterConflict();
    return null;
  }
  const st=receiptState(receipt);
  if(st==='error'){
    const msg=conflictMessage(receipt?.error||new Error(receipt?.message||'O serviço não confirmou a gravação.'));
    if(dialogEl.open)sheetAlert(msg);else pageAlert(msg);
    return null;
  }
  repo.updateCache(current);
  if(st==='pending')pendingNotice='Alteração guardada neste aparelho; aguardando confirmação.';
  else{pendingNotice='';failedKeys.clear();lastLoadError='';repo.clearUnavailable();}
  return {receipt,applied:current,pending:st==='pending'};
}
async function confirmDeleteEntry(entry:Entry,title:string,intro:string,onDone?:()=>void){
  const changes:Change[]=[{id:entry.id,kind:entry.kind,expectedRevision:entry.revision,body:null}];
  const result=await performChanges(changes,{confirmTitle:title,confirmIntro:intro,confirmLabel:'Excluir',danger:true});
  if(!result||result.canceled)return;
  closeSheet();
  setFlash(result.pending?'Exclusão pendente de confirmação.':'Exclusão concluída.');
  if(onDone)onDone();else render();
}

async function undoLast(){
  if(!undoOp)return;
  const target=undoOp;undoOp=null;
  try{
    const receipt=await currentOpts.api('repertoire_undo',{profileId:currentOpts.profileId,operationId:uuid(),targetOperationId:target});
    const st=receiptState(receipt);
    if(st==='error')throw new Error(receipt?.error?.message||receipt?.message||'Não foi possível desfazer.');
    repo.invalidateKinds(['evento','marca','ligacao','nota','ficha','relato','rascunho']);
    repo.clearUnavailable();
    pendingNotice=st==='pending'?'Alteração guardada neste aparelho; aguardando confirmação.':'';
    setFlash(st==='pending'?'Desfazer guardado neste aparelho; aguardando confirmação.':'Desfeito.',st==='pending'?null:(receipt?.operationId||null));
    render();
  }catch(e){setFlash(conflictMessage(e));render();}
}

const ROLE_OPTIONS:Record<Axis,[string,string][]>={
  quem:[['participou','Participou'],['mencionada','Foi mencionado'],['presenca sentida','Presença sentida'],['personagem','Personagem de uma obra'],['autoria','Autoria'],['dedicatoria','Dedicatória'],['na obra','Na obra'],['em aberto','Em aberto']],
  onde:[['lugar','Lugar'],['meio','Meio de comunicação'],['mencionada','Só foi citado'],['cenario','Cenário da obra'],['em aberto','Em aberto']],
  quando:[['periodo','Período'],['data','Data precisa'],['recorrencia','Recorrência'],['epoca aproximada','Época aproximada'],['mencionada','Época mencionada'],['data relativa','Data relativa'],['em aberto','Em aberto']],
  oque:[['na cena','Na cena'],['obra','Obra'],['assunto','Assunto'],['instrumento','Instrumento'],['ideia','Ideia'],['conceito na obra','Conceito na obra'],['na obra','Na obra'],['em aberto','Em aberto']]
};
const OBRA_ROLES=new Set(['personagem','presenca sentida','autoria','dedicatoria','na obra','conceito na obra','cenario']);
const PRONOME_RX=/^(ele|ela|eles|elas|ali|lá|aqui|naquela época|aquilo|isto|isso|dela|dele|nós|nos|conosco|a gente|vocês|ambos|ambas|todos|todas)$/iu;
const PLURAL_RX=/^(?:nós|nos|conosco|a gente|vocês|eles|elas|deles|delas|nelas|neles|com elas|com eles|ambos|ambas|os dois|as duas|todos|todas)$/iu;
function isPronoun(t:string){const s=String(t||'').trim();return PRONOME_RX.test(s)||PLURAL_RX.test(s)||/^(nós|eles|elas|vocês)\s+(dois|duas|três|quatro|cinco|seis|sete|oito|nove|dez|\d+)$/iu.test(s);}
function roleLabel(papel:string){
  for(const axis of AXES){const hit=ROLE_OPTIONS[axis].find(([k])=>k===papel);if(hit)return hit[1];}
  return capitalize(papel||'');
}
function defaultClasse(axis:Axis,_tipo=false){
  if(axis==='quem')return 'pessoa';
  if(axis==='onde')return 'lugar';
  if(axis==='quando')return 'periodo';
  return 'objeto';
}
type MarkSession={
  mode:'draft'|'event';
  eventId:string;
  text:string;
  axis:Axis;
  pos:{l:number;r:number}|null;
  alvos:Alvo[];
  newFichas:FichaNova[];
  fichaEdits:Map<string,FichaBody>;
  fichaOriginals:Map<string,FichaBody>;
  original?:{id:string;revision:number;body:MarcaBody};
  modo:'conjunto'|'duvida';
  adding:boolean;
  search:string;
  wordsOpen:boolean;
  firstWord:{l:number;r:number}|null;
  prefOpen:Set<number>;
  scroll:number;
};
function markPosSpan():{l:number;r:number}|null{
  const ta=elId('body') as HTMLTextAreaElement|null;
  if(ta&&ta.selectionStart!==ta.selectionEnd){
    let l=ta.selectionStart,r=ta.selectionEnd;
    while(l<r&&/\s/.test(ta.value[l]))l++;
    while(r>l&&/\s/.test(ta.value[r-1]))r--;
    if(r>l)return {l,r};
  }
  return null;
}
function openMarkForDraft(axis:Axis,pos?:{l:number;r:number}|null){
  const d=draftEvent;if(!d)return;
  const p=pos===undefined?markPosSpan():pos;
  const selected=p&&p.r>p.l?d.text.slice(p.l,p.r):'';
  const s:MarkSession={mode:'draft',eventId:d.id||d.newId,text:d.text,axis,pos:p?{l:p.l,r:p.r}:null,alvos:[],newFichas:[],fichaEdits:new Map(),fichaOriginals:new Map(),modo:'conjunto',adding:true,search:selected&&!isPronoun(selected)?selected:'',wordsOpen:!p||!p.l&&!p.r,firstWord:null,prefOpen:new Set(),scroll:0};
  openMarkSheet(s);
}
function sessionFromMarkEntry(me:Entry,text:string):MarkSession{
  const b=me.body as MarcaBody;
  const span=spanDeRecorte(text,b.recorte);
  const axis=b.alvos.length?axisOfFicha(b.alvos[0].id):'oque';
  return {mode:'event',eventId:b.evento,text,axis,pos:span?{l:span.l,r:span.r}:null,alvos:(b.alvos||[]).map(a=>clone(a)),newFichas:[],fichaEdits:new Map(),fichaOriginals:new Map(),original:{id:me.id,revision:me.revision,body:clone(b)},modo:b.modo||'conjunto',adding:false,search:'',wordsOpen:!span,firstWord:null,prefOpen:new Set(),scroll:0,posWasNull:!b.recorte} as any;
}
function sessionFromDraftMark(m:MarkDraft,text:string):MarkSession{
  return {mode:'draft',eventId:draftEvent?.id||draftEvent?.newId||'',text,axis:markAxisOf(m),pos:m.l>=0&&m.r>m.l?{l:m.l,r:m.r}:null,alvos:m.alvos.map(a=>clone(a)),newFichas:[],fichaEdits:new Map(),fichaOriginals:new Map(),original:m.original?{id:m.id,revision:m.expectedRevision,body:clone(m.originalBody||{evento:draftEvent?.id||'',recorte:null,modo:m.modo,alvos:m.alvos})}:undefined,modo:m.modo,adding:false,search:'',wordsOpen:m.l<0,firstWord:null,prefOpen:new Set(),scroll:0};
}
function openMarkForEvent(eventId:string,axis?:Axis,pos?:{l:number;r:number}|null,editMarkId?:string){
  const e=repo.get(eventId);if(!e||e.kind!=='evento')return;
  const text=String(e.body?.texto||'');
  if(editMarkId){
    const me=repo.get(editMarkId);if(!me||me.kind!=='marca')return;
    openMarkSheet(sessionFromMarkEntry(me,text));return;
  }
  if(!axis)return;
  const p=pos===undefined?markPosSpan():pos;
  const selected=p&&p.r>p.l?text.slice(p.l,p.r):'';
  const s:MarkSession={mode:'event',eventId,text,axis,pos:p?{l:p.l,r:p.r}:null,alvos:[],newFichas:[],fichaEdits:new Map(),fichaOriginals:new Map(),modo:'conjunto',adding:true,search:selected&&!isPronoun(selected)?selected:'',wordsOpen:!p,firstWord:null,prefOpen:new Set(),scroll:0};
  openMarkSheet(s);
}
function openMarkSheet(s:MarkSession){
  sheetState={type:'mark',session:s};
  renderMarkSheet();
}
function markTitle(s:MarkSession){
  if(s.original)return 'Editar marcação';
  if(s.adding&&s.alvos.length)return s.axis==='quem'?'Quem mais?':'Outra referência';
  if(s.axis==='quem'&&PLURAL_RX.test(markSpanText(s)))return 'Quem faz parte do grupo?';
  const texto=s.text||'';
  const chat=/whats(app)?|telefone|e-mail|mensage[mn]|videochamada|telegram|zoom/i.test(texto);
  const trilha=/\btrilhas?\b/i.test(texto);
  const arte=/poema|livro|letra|m[úu]sica|filme|s[ée]rie|personagem/i.test(texto);
  if(s.axis==='quem')return chat?'Quem participou ou foi mencionado?':trilha?'Quem fez a trilha com você?':'De quem se trata?';
  if(s.axis==='onde')return chat?'Por qual meio ou em que lugar?':trilha?'Onde vocês faziam as trilhas?':'Onde aconteceu?';
  if(s.axis==='quando')return trilha?'Em que época eram as trilhas?':'Quando foi?';
  return arte?'Qual é a obra ou o assunto?':'Do que se trata?';
}
function markSpanText(s:MarkSession){return s.pos?s.text.slice(s.pos.l,s.pos.r):'';}
function prefSummary(a:Alvo){return a.preferencia?[PREF_LABEL[a.preferencia.tipo],a.preferencia.nota].filter(Boolean).join(' · '):'';}
function fichaServiceBody(id:string,s:MarkSession):FichaBody|null{
  const nf=s.newFichas.find(f=>f.id===id);if(nf)return nf.body;
  if(s.fichaEdits.has(id))return s.fichaEdits.get(id)!;
  const b=fichaBodyById(id);return b?clone(b):null;
}
function setFichaNomesInSession(s:MarkSession,id:string,nomes:string[]){
  const clean=unique(nomes.map(x=>x.trim()).filter(Boolean)).slice(0,250);
  const nf=s.newFichas.find(f=>f.id===id);
  if(nf){
    if(clean.length)nf.body.nomes=clean.filter(n=>!sameText(n,nf.body.nome));else delete nf.body.nomes;
    return;
  }
  const repoEntry=repo.get(id);
  if(!repoEntry||repoEntry.kind!=='ficha')return;
  if(!s.fichaOriginals.has(id))s.fichaOriginals.set(id,clone(repoEntry.body));
  const body=clone(s.fichaEdits.get(id)||repoEntry.body) as FichaBody;
  const semNome=clean.filter(n=>!sameText(n,body.nome));
  if(semNome.length)body.nomes=semNome;else delete body.nomes;
  const orig=s.fichaOriginals.get(id)!;
  if(JSON.stringify(cleanFichaBody(orig))===JSON.stringify(cleanFichaBody(body)))s.fichaEdits.delete(id);
  else s.fichaEdits.set(id,body);
}
function ensureSelfIdInSession(s:MarkSession):string{
  const existing=allFichasForUi().find(f=>f.body.eu===true);
  if(existing)return existing.id;
  const id=uuid();
  s.newFichas.push({id,body:{eixo:'quem',classe:'pessoa',nome:'Eu',tipo:false,eu:true}});
  return id;
}
function ensureSelfIdInDraft(d:EventDraft):string{
  const existing=allFichasForUi().find(f=>f.body.eu===true);
  if(existing)return existing.id;
  const id=uuid();
  d.newFichas.push({id,body:{eixo:'quem',classe:'pessoa',nome:'Eu',tipo:false,eu:true}});
  return id;
}
function roleDefaultFor(axis:Axis,ficha:FichaBody|null,text:string,pos:{l:number;r:number}|null){
  const before=pos?text.slice(Math.max(0,pos.l-34),pos.l):'';
  const span=pos?text.slice(pos.l,pos.r):'';
  if(axis==='quem'){
    if(/(?:falei|falamos|mencionei|citei|contei|falou)\s+(?:(?:sobre|de|do|da|o|a)\s+){0,2}$/i.test(before))return 'mencionada';
    return 'participou';
  }
  if(axis==='onde'){
    if(/whats|e-?mail|telefone|telegram|zoom/i.test(span+before))return 'meio';
    return 'lugar';
  }
  if(axis==='quando')return ficha?.classe&&norm(ficha.classe)==='recorrencia'?'recorrencia':'periodo';
  if(norm(ficha?.classe||'')==='obra'&&/poema|livro|letra|m[úu]sica|filme|s[ée]rie|conto|personagem/i.test(before+span))return 'obra';
  return 'na cena';
}
function ensureUniqueAlvoId(a:Alvo,s:MarkSession){
  if(!a.alvoId||s.original?.body.alvos.some(x=>x.alvoId===a.alvoId))a.alvoId=uuid();
  return a;
}
function takeMarkFields(){
  if(sheetState?.type!=='mark')return;
  const s=sheetState.session as MarkSession;
  const searchEl=elId('searchMark') as HTMLInputElement|null;
  if(searchEl)s.search=searchEl.value;
  const multi=elId('multiModo') as HTMLButtonElement|null;
  if(multi&&s.alvos.length>1)s.modo=multi.value==='duvida'?'duvida':'conjunto';
  const words=elId('words') as HTMLDetailsElement|null;
  if(words)s.wordsOpen=words.open;
  s.alvos.forEach((a,i)=>{
    const role=elId('role'+i) as HTMLButtonElement|null;
    if(role&&role.value)a.papel=role.value;
    const frame=elId('frame'+i) as HTMLInputElement|null;
    if(frame){const v=frame.value.trim();if(v)a.pontoDeVista=v;else delete a.pontoDeVista;}
    const work=elId('work'+i) as HTMLButtonElement|null;
    if(work){
      if(work.value==='__new__'){if(!a.obra||!a.obra.startsWith('__new__:'))a.obra='__new__:';}
      else if(work.value)a.obra=work.value;
      else delete a.obra;
    }
    const nomesEl=elId('nomes'+i) as HTMLTextAreaElement|null;
    if(nomesEl){
      let nomes=nomesEl.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
      const keep=elId('keepAlias'+i) as HTMLInputElement|null;
      const spanText=markSpanText(s);
      if(keep?.checked&&spanText&&!isPronoun(spanText)){
        if(!nomes.some(n=>sameText(n,spanText)))nomes.push(spanText);
        a.forma=spanText;
      }
      setFichaNomesInSession(s,a.id,nomes);
    }
    const nota=elId('prefNote'+i) as HTMLInputElement|null;
    if(a.preferencia&&nota){const v=nota.value.trim();if(v)a.preferencia.nota=v;else delete a.preferencia.nota;}
    if(!a.preferencia)delete a.preferencia;
  });
}
function workSelectOptionsHtml(_s:MarkSession,current:string){
  const works=allFichasForUi().filter(f=>f.body.eixo==='oque'&&norm(f.body.classe)==='obra');
  const list=works.slice().sort((a,b)=>String(a.body.nome).localeCompare(String(b.body.nome),'pt-BR'));
  const items:Record<string,string>={'':'Não informada'};
  for(const w of list)items[w.id]=w.body.nome+(w.body.tipo?' · Tipo':'');
  items['__new__']='Registrar outra obra…';
  if(current&&!current.startsWith('__new__:')&&!items[current])items[current]=fichaBodyById(current)?.nome||'Obra atual';
  return items;
}
function prefDetailsHtml(s:MarkSession,a:Alvo,i:number){
  takeMarkFieldsIfNeeded(i);
  const atual=a.preferencia?.tipo||'';
  const open=s.prefOpen.has(i);
  return '<details class="pref16" id="pref16-'+i+'"'+(open?' open':'')+'><summary>'+(atual?'Preferência · '+PREF_LABEL[atual]:'Preferência')+'</summary>'+
    '<div role="group" aria-label="Minha preferência nesta cena">'+Object.entries(PREF_LABEL).map(([k,v])=>'<button type="button" class="tiny" data-rec="mark-pref:'+i+':'+k+'" aria-pressed="'+(atual===k)+'">'+v+'</button>').join('')+'</div>'+
    '<div class="nota16"'+(atual?'':' hidden')+'>'+inputHtml('prefNote'+i,'Nota (opcional)',a.preferencia?.nota||'')+
    '<button type="button" class="tiny" data-rec="mark-pref:'+i+':remove">Retirar preferência</button></div></details>';
}
function takeMarkFieldsIfNeeded(_i:number){
  // Before redrawing one target, preserve values of the others and of the note being edited.
  if(sheetState?.type!=='mark')return;
  const s=sheetState.session as MarkSession;
  const searchEl=elId('searchMark') as HTMLInputElement|null;if(searchEl)s.search=searchEl.value;
  s.alvos.forEach((a,idx)=>{
    const role=elId('role'+idx) as HTMLButtonElement|null;if(role&&role.value)a.papel=role.value;
    const frame=elId('frame'+idx) as HTMLInputElement|null;if(frame){const v=frame.value.trim();if(v)a.pontoDeVista=v;else delete a.pontoDeVista;}
    const work=elId('work'+idx) as HTMLButtonElement|null;
    if(work){if(work.value==='__new__'){if(!a.obra||!a.obra.startsWith('__new__:'))a.obra='__new__:';}else if(work.value)a.obra=work.value;else delete a.obra;}
    const nota=elId('prefNote'+idx) as HTMLInputElement|null;if(a.preferencia&&nota){const v=nota.value.trim();if(v)a.preferencia.nota=v;else delete a.preferencia.nota;}
  });
}
function alvoHtml(s:MarkSession,a:Alvo,i:number){
  const f=fichaServiceBody(a.id,s);const axis=s.axis;
  const multi=s.alvos.length>1;
  const ficha=fichaEntryById(a.id)||{id:a.id,body:{nome:'Ficha',eixo:axis,classe:'objeto',tipo:false} as FichaBody};
  const sub=[ficha.body.classe?capitalize(ficha.body.classe):'',ficha.body.pista||'',ficha.body.tipo?'Tipo':''].filter(Boolean).join(' · ');
  const titulo=(ficha.body.tipo?'<span class="pic camada">'+svg('group')+'</span>':picIcon(ficha.body.eixo))+'<span class="resumoFicha"><b>'+esc(ficha.body.nome)+'</b>'+(ficha.body.tipo?'<span class="seloTipo">Tipo</span>':'')+(sub?'<small>'+esc(sub)+'</small>':'')+(multi?'<small>'+esc(roleLabel(a.papel))+'</small>':'')+'</span>';
  const retirar=icoBtn('mark-rm-ref:'+i,'close','Retirar '+ficha.body.nome);
  const forceRole=OBRA_ROLES.has(norm(a.papel))||a.papel==='outro papel'||!!a.obra;
  const roleItems:Record<string,string>={};
  for(const [k,v] of ROLE_OPTIONS[axis])roleItems[k]=v;
  roleItems['outro papel']='Outro papel…';
  if(a.papel&&!roleItems[a.papel])roleItems[a.papel]=capitalize(a.papel);
  const currentRole=a.papel||ROLE_OPTIONS[axis][0][0];
  const obraBlock=(OBRA_ROLES.has(norm(currentRole))||a.obra)?'<div class="papel13 semFicha">'+comboboxHtml('work'+i,'Obra',workSelectOptionsHtml(s,a.obra||''),a.obra&&a.obra.startsWith('__new__:')?'__new__':a.obra||'')+'</div>'+(a.obra?.startsWith('__new__:')?'<label for="workNew'+i+'">Título ou descrição</label><input id="workNew'+i+'" value="'+esc(a.obra.slice(8))+'" autocomplete="off">':'<label class="rec-sr" for="workNew'+i+'">Nova obra</label><input id="workNew'+i+'" class="rec-new-work" value="" placeholder="Nova obra, se escolher acima" autocomplete="off">'):'';
  const nomesBody=(f?.nomes||[]).join('\n');
  const spanText=markSpanText(s);
  const aliasBox=!multi&&spanText&&!isPronoun(spanText)&&!sameText(spanText,ficha.body.nome)?
    '<label class="check9"><input type="checkbox" id="keepAlias'+i+'" '+(a.forma===spanText&&(f?.nomes||[]).some(n=>sameText(n,spanText))?'checked':'')+'>Guardar “'+esc(shortText(spanText,47))+'” como outro nome</label>':'';
  const detalhes='<details class="rec-alvo-details"><summary>Nomes e detalhes</summary>'+
    aliasBox+
    '<label for="nomes'+i+'">Outros nomes da ficha (um por linha)</label><textarea id="nomes'+i+'" rows="2" placeholder="Ex. meu colega de escola">'+esc(nomesBody)+'</textarea>'+
    '<label for="frame'+i+'">Ponto de vista</label><input id="frame'+i+'" value="'+esc(a.pontoDeVista||'')+'" placeholder="'+(axis==='onde'?'Ex. Na história':'Ex. Na minha leitura')+'" autocomplete="off">'+
    '</details>';
  if(multi){
    return '<div class="pessoa13 grupo13"><details data-group="'+a.id+'"'+(s.prefOpen.has(i)||forceRole?' open':'')+'><summary>'+titulo+svg('go')+'</summary>'+
      '<div class="papel13">'+comboboxHtml('role'+i,'Papel aqui',roleItems,currentRole)+'</div>'+obraBlock+detalhes+prefDetailsHtml(s,a,i)+'</details>'+retirar+'</div>';
  }
  return '<div class="pessoa13"><div class="nome13">'+titulo+retirar+'</div>'+
    '<div class="papel13">'+comboboxHtml('role'+i,'Papel aqui',roleItems,currentRole)+'</div>'+obraBlock+detalhes+prefDetailsHtml(s,a,i)+'</div>';
}
function finderFichas(s:MarkSession){
  const used=new Set(s.alvos.map(a=>a.id));
  const pool=allFichasForUi().filter(f=>f.body.eixo===s.axis&&!used.has(f.id));
  const q=norm(s.search);
  const anchors=s.mode==='draft'&&draftEvent?draftRefsMap(draftEvent):(repo.get(s.eventId)?eventRefsMap(repo.get(s.eventId)!):new Map());
  const ctx=contextOptions(s.axis,anchors,s.eventId).map(o=>o.id);
  const text=(f:{id:string;body:FichaBody})=>norm([f.body.nome,f.body.pista,f.body.classe,...(f.body.nomes||[])].join(' '));
  const matched=q?pool.filter(f=>text(f).includes(q)):pool.slice();
  const rank=(f:{id:string})=>ctx.indexOf(f.id)>=0?0:1;
  matched.sort((a,b)=>rank(a)-rank(b)||String(a.body.nome).localeCompare(String(b.body.nome),'pt-BR'));
  return {matched:matched.slice(0,30),total:matched.length,ctx};
}
function matchListHtml(s:MarkSession){
  const {matched,total}=finderFichas(s);
  const q=s.search.trim();
  const span=markSpanText(s);
  const exact=q?allFichasForUi().filter(f=>f.body.eixo===s.axis&&(sameText(f.body.nome,q)||(f.body.nomes||[]).some(n=>sameText(n,q))||sameText(f.body.pista,q))):[];
  const rows=matched.map(f=>'<button type="button" class="listrow" data-rec="mark-pick:'+f.id+'">'+(f.body.tipo?'<span class="pic camada">'+svg('group')+'</span>':picIcon(f.body.eixo))+'<span class="text">'+esc(f.body.nome)+(f.body.tipo?'<span class="seloTipo">Tipo</span>':'')+'<small>'+esc([f.body.classe?capitalize(f.body.classe):'',f.body.pista||'',...(f.body.nomes||[]).slice(0,2)].filter(Boolean).join(' · '))+'</small></span>'+svg('go')+'</button>').join('');
  let html='';
  const selfAxis=s.axis==='quem'&&!allFichasForUi().some(f=>f.body.eu===true)&&(!q||sameText(q,'Eu'));
  if(selfAxis)html+='<button type="button" class="tiny who" data-rec="mark-self">'+svg('plus')+'Eu</button>';
  const plural=PLURAL_RX.test(span||q);
  if(plural&&s.mode==='draft'&&draftEvent){
    const prev=groupCandidatesFor(draftEvent,span,s.alvos.map(a=>a.id));
    if(prev.ids.length)html+='<button type="button" class="tiny" data-rec="mark-group">'+svg('who')+esc('Conferir grupo sugerido: '+prev.names.join(' + '))+'</button>';
  }
  const typeAllowed=q&&!isPronoun(q)&&(s.axis==='quem'||s.axis==='onde'||s.axis==='oque');
  const mesmoTipo=exact.some(f=>f.body.tipo);
  const createHtml=typeAllowed?'<div class="novos12" role="group" aria-label="Criar ficha">'+
    '<button type="button" class="nova12 '+AXIS_ICON[s.axis]+'" data-rec="mark-create:item">'+svg(AXIS_ICON[s.axis])+'<span>'+(exact.length?'Outro caso':'Em particular')+'</span></button>'+
    '<button type="button" class="nova12 '+AXIS_ICON[s.axis]+'" data-rec="mark-create:type">'+svg('group')+'<span>'+(mesmoTipo?'Outro tipo':'Só o tipo')+'</span></button>'+
    '</div>'+((exact.length||mesmoTipo)?'<details class="rec-homonym"><summary>Descrever para diferenciar</summary>'+inputHtml('distinctNew','Descrição para diferenciar (opcional)','','Ex. '+defaultPista(s.axis))+
      '<div class="between">'+actionBtn('mark-create-hom:item','Outra ficha','plus')+actionBtn('mark-create-hom:type','Outro tipo','group')+'</div></details>':''):'';
  if(q){
    if(rows&&!selfAxis)html+='<div class="results"><div class="stack">'+rows+'</div>'+(total>matched.length?'<small>Digite mais letras para restringir a busca.</small>':'')+'</div>'+createHtml;
    else html+=createHtml+(rows?'<div class="results"><div class="stack">'+rows+'</div></div>':'');
  }else{
    if(rows)html+='<div class="results"><div class="stack">'+rows+'</div>'+(total>matched.length?'<small>Digite mais letras para restringir a busca.</small>':'')+'</div>';
    else if(!selfAxis)html+='<small>Nenhuma ficha deste eixo ainda. Escreva um nome para criar.</small>';
  }
  return html||'<small>Digite para buscar ou criar uma ficha.</small>';
}
function defaultPista(axis:Axis){return axis==='quem'?'Pai do meu amigo':axis==='onde'?'O lugar que você visitou':axis==='quando'?'Durante as férias':'O que eu usei';}
function groupCandidatesFor(d:EventDraft,span:string,excludeIds:string[]){
  const ids:string[]=[];const names:string[]=[];
  for(const m of d.marks){
    if(m.deleted||m.review||m.modo==='duvida')continue;
    if(m.l>=0&&!sameText(d.text.slice(m.l,m.r),span)&&d.text.indexOf(d.text.slice(m.l,m.r))>d.text.indexOf(span))continue;
    for(const a of m.alvos){
      const f=fichaBodyById(a.id);if(!f||f.eu||excludeIds.includes(a.id)||ids.includes(a.id))continue;
      ids.push(a.id);names.push(f.nome);
    }
  }
  const self=allFichasForUi().find(f=>f.body.eu===true);
  if(self&&/^(?:n[óo]s|nos|conosco|a gente)/iu.test(span)){if(!ids.includes(self.id)&&!excludeIds.includes(self.id)){ids.unshift(self.id);names.unshift('Eu');}}
  return {ids:ids.slice(0,24),names:names.slice(0,24)};
}
function wordsHtml(s:MarkSession){
  let i=0;
  return s.text.split(/([\p{L}\p{N}]+(?:[’'\/-][\p{L}\p{N}]+)*)/gu).map((w,j)=>{
    const l=i;i+=w.length;
    if(j%2===0)return esc(w);
    const r=i,picked=s.pos&&s.pos.l<=l&&s.pos.r>=r;
    return '<button type="button" class="word'+(picked?' picked':'')+'" data-rec="mark-word:'+l+':'+r+'">'+esc(w)+'</button>';
  }).join('');
}
function markSheetHtml(s:MarkSession){
  takeNoop();
  const span=markSpanText(s);
  const lookup=s.adding||!s.alvos.length;
  const searchLabel=s.axis==='quem'?'Nome ou descrição':s.axis==='onde'?'Lugar ou meio':s.axis==='quando'?'Idade, data ou fase':'Obra, objeto ou ideia';
  const wordsBlock=s.text.trim()?'<details id="words"'+(s.wordsOpen?' open':'')+'><summary>'+(span?'“'+esc(shortText(span,74))+'”':s.original?'Rever trecho':s.alvos.length?'Vincular a um trecho':'Escolher trecho')+(span?svg('pen'):'')+'</summary><div class="words">'+wordsHtml(s)+'</div>'+(span?actionBtn('mark-no-span','Sem trecho'):'')+'</details>':'';
  const controls=lookup?'<label class="rec-sr" for="searchMark">'+esc(searchLabel)+'</label><input type="search" id="searchMark" enterkeyhint="search" value="'+esc(s.search)+'" placeholder="'+esc(searchLabel)+'" autocomplete="off"><div id="matchList">'+matchListHtml(s)+'</div>':'';
  const modeBlock=s.alvos.length>1?'<div class="modo13">'+comboboxHtml('multiModo','Este trecho indica',{conjunto:s.axis==='quem'?'Todos juntos':'Todas as referências',duvida:'Uma das opções, em dúvida'},s.modo)+'</div>':'';
  const lista=s.alvos.map((a,i)=>alvoHtml(s,a,i)).join('');
  const addBtn=!lookup?lineHtml(actionBtn('mark-more',s.axis==='quem'?'Mais alguém':s.axis==='onde'?'Outro lugar':s.axis==='quando'?'Outra época':'Outra coisa','plus'),s.original?dangerBtn('mark-delete','Excluir marcação'):''):'';
  const confirm=s.alvos.length&&!lookup?primaryBtn('mark-confirm',s.original?'Salvar marcação':'Marcar no evento','yes'):'';
  return '<div class="marcar13">'+wordsBlock+controls+'<div'+(lookup?' hidden':'')+'>'+modeBlock+lista+(s.axis==='quando'&&s.alvos.length?actionBtn('mark-edit-quando','Editar ocasião','when'):'')+addBtn+'</div><div class="confirm9"><div id="rec-err" role="alert" class="rec-alert"></div>'+confirm+'</div></div>';
}
function takeNoop(){}
function renderMarkSheet(focusId?:string,keepScroll=true){
  const s=sheetState?.type==='mark'?sheetState.session as MarkSession:null;if(!s)return;
  const scroll=dialogEl.scrollTop;
  dialogEl.innerHTML='<div class="sheettop"><h2 id="rec-sheet-title" tabindex="-1">'+esc(markTitle(s))+'</h2>'+icoBtn('sheet-close','close','Fechar')+'</div><div class="sheetbody">'+markSheetHtml(s)+'</div>';
  if(!dialogEl.open)dialogEl.showModal();
  if(keepScroll)dialogEl.scrollTop=scroll;
  const f=focusId?elId(focusId):null;if(f)f.focus({preventScroll:true});
  else if(sheetState?.focusInput){const inp=elId(sheetState.focusInput) as HTMLInputElement|null;inp?.focus({preventScroll:true});sheetState.focusInput='';}
}
function suggestCreation(s:MarkSession,tipo:boolean,homonym=false){
  takeMarkFields();
  const q=rawVal('searchMark').trim()||s.search.trim();
  if(!q||isPronoun(q))return;
  const desc=homonym?rawVal('distinctNew').trim():'';
  const id=uuid();
  const body:FichaBody={eixo:s.axis,classe:defaultClasse(s.axis,tipo),nome:q,tipo:!!tipo};
  if(desc)body.pista=desc;
  s.newFichas.push({id,body});s.search='';s.adding=false;
  s.alvos.push({alvoId:uuid(),id,papel:roleDefaultFor(s.axis,body,s.text,s.pos)});sheetState.session=s;
  renderMarkSheet();
}
function pickMarkTarget(id:string){
  takeMarkFields();
  const s=sheetState?.type==='mark'?sheetState.session as MarkSession:null;if(!s)return;
  if(s.alvos.some(a=>a.id===id))return;
  const body=fichaServiceBody(id,s);if(!body)return;
  const alvo:Alvo={alvoId:uuid(),id,papel:roleDefaultFor(s.axis,body,s.text,s.pos)};
  const span=markSpanText(s);
  if(span&&!isPronoun(span)&&(body.nomes||[]).some(n=>sameText(n,span)))alvo.forma=span;
  s.alvos.push(alvo);s.search='';s.adding=false;sheetState.session=s;
  renderMarkSheet();
}
function addSelfToSession(){
  takeMarkFields();
  const s=sheetState?.type==='mark'?sheetState.session as MarkSession:null;if(!s)return;
  const id=ensureSelfIdInSession(s);
  if(!s.alvos.some(a=>a.id===id)){
    const alvo:Alvo={alvoId:uuid(),id,papel:'participou'};
    const span=markSpanText(s);
    if(span&&sameText(span,'Eu'))alvo.forma='Eu';
    s.alvos.push(alvo);
  }
  s.search='';s.adding=false;renderMarkSheet();
}
function addGroupToSession(){
  takeMarkFields();
  const s=sheetState?.type==='mark'?sheetState.session as MarkSession:null;
  if(!s||s.mode!=='draft'||!draftEvent)return;
  const span=markSpanText(s);
  const cands=groupCandidatesFor(draftEvent,span,s.alvos.map(a=>a.id));
  for(const id of cands.ids){
    const body=fichaServiceBody(id,s);if(!body)continue;
    s.alvos.push({alvoId:uuid(),id,papel:id===allFichasForUi().find(f=>f.body.eu)?.id?'participou':roleDefaultFor(s.axis,body,s.text,s.pos)});
  }
  renderMarkSheet();
}
function markSessionToChanges(s:MarkSession,markId:string,previousRevision:number|null):Change[]{
  const changes:Change[]=[];
  for(const nf of s.newFichas)changes.push({id:nf.id,kind:'ficha',expectedRevision:0,body:cleanFichaBody(nf.body)});
  for(const [id,body] of s.fichaEdits){
    const orig=s.fichaOriginals.get(id);
    if(!orig||JSON.stringify(cleanFichaBody(orig))===JSON.stringify(cleanFichaBody(body)))continue;
    const e=repo.get(id);
    changes.push({id,kind:'ficha',expectedRevision:e?.revision??1,body:cleanFichaBody(body)});
  }
  const alvos=s.alvos.map(a=>ensureUniqueAlvoId(cleanAlvo(a),s));
  const recorte=s.pos?recorteDeSpan(s.text,s.pos.l,s.pos.r):null;
  const body=cleanMarcaBody({evento:s.eventId,recorte,modo:alvos.length>1?s.modo:'conjunto',alvos});
  changes.push({id:markId,kind:'marca',expectedRevision:previousRevision??0,body});
  return changes;
}
async function finishMarkSheet(){
  takeMarkFields();
  const s=sheetState?.type==='mark'?sheetState.session as MarkSession:null;if(!s)return;
  if(!s.alvos.length){sheetAlert('Escolha ou crie uma ficha.');return;}
  if(s.modo==='duvida'&&s.alvos.some(a=>a.preferencia)){sheetAlert('Confirme a referência ou retire a preferência antes de salvar a dúvida.');return;}
  for(const a of s.alvos){
    if(a.obra&&a.obra.startsWith('__new__:')){
      const nome=a.obra.slice(8).trim();if(!nome){sheetAlert('Informe o título da nova obra.');return;}
      const nid=uuid();const body:FichaBody={eixo:'oque',classe:'obra',nome,tipo:false};
      s.newFichas.push({id:nid,body});a.obra=nid;
    }else if(a.obra==='__new__')delete a.obra;
  }
  if(s.mode==='draft'&&draftEvent){
    const d=draftEvent,recorte=s.pos?{l:s.pos.l,r:s.pos.r}:null;
    for(const nf of s.newFichas)if(!d.newFichas.some(x=>x.id===nf.id))d.newFichas.push({id:nf.id,body:clone(nf.body)});
    for(const [id,body] of s.fichaEdits){if(!d.fichaOriginals.has(id))d.fichaOriginals.set(id,clone(s.fichaOriginals.get(id)!));d.fichaEdits.set(id,clone(body));}
    if(s.original){
      const m=d.marks.find(x=>x.id===s.original!.id);
      if(m){m.alvos=s.alvos.map(a=>cleanAlvo(a));m.modo=s.modo;m.l=recorte?recorte.l:-1;m.r=recorte?recorte.r:-1;m.review=false;m.dirty=true;m.deleted=false;}
    }else{
      d.marks.push({id:uuid(),expectedRevision:0,original:false,l:recorte?recorte.l:-1,r:recorte?recorte.r:-1,review:false,modo:s.modo,alvos:s.alvos.map(a=>cleanAlvo(a)),dirty:true});
    }
    d.changed=true;
    closeSheet();
    setFlash(s.modo==='duvida'?'Dúvida guardada no rascunho. Nenhuma identidade confirmada.':'Marcação salva no rascunho.');
    updateWriteDynamic();
    const idx=elId('rec-mark-index');if(idx)idx.innerHTML=markIndexHtml(d);
    return;
  }
  const markId=s.original?.id||uuid();
  const changes=s.original?markSessionToChanges(s,markId,s.original.revision):markSessionToChanges(s,markId,null);
  try{
    const res=await performChanges(changes,{where:'sheet'});
    if(!res||res.canceled)return;
    const st=res.pending?'pending':'confirmed';
    closeSheet();
    if(st==='pending')setFlash('Marcação guardada neste aparelho; aguardando confirmação.');
    else setFlash(res.receipt?.result?.ids?'Marcação salva.':'Marcação salva.',res.receipt?.operationId||null);
    render();
  }catch(e){presentError(e,'sheet');}
}
async function deleteMarkSession(){
  takeMarkFields();
  const s=sheetState?.type==='mark'?sheetState.session as MarkSession:null;if(!s)return;
  if(s.mode==='draft'&&draftEvent){
    if(s.original){const m=draftEvent.marks.find(x=>x.id===s.original!.id);if(m)m.deleted=true;}
    draftEvent.changed=true;closeSheet();setFlash('Marcação retirada.');updateWriteDynamic();return;
  }
  if(!s.original)return;
  const me=repo.get(s.original.id);if(!me){closeSheet();return;}
  await confirmDeleteEntry(me,'Excluir esta marcação?','Apenas a marcação e seus papéis saem deste evento. As fichas e o texto permanecem.',()=>{setFlash('Marcação excluída.');render();});
}
function preferencesSession(s:MarkSession,i:number,kind:string){
  takeMarkFields();
  const a=s.alvos[i];if(!a)return;
  if(kind==='remove')delete a.preferencia;
  else if(['gosto','interesse','evito'].includes(kind))a.preferencia={tipo:kind as any,nota:a.preferencia?.nota||''};
  if(kind!=='remove')s.prefOpen.add(i);
  sheetState.session=s;
  renderMarkSheet();
  if(kind==='remove'){const sum=dialogEl.querySelector('#pref16-'+i+' summary') as HTMLElement|null;sum?.focus({preventScroll:true});}
}
function handleWordPick(s:MarkSession,l:number,r:number){
  takeMarkFields();
  const scroll=(elId('words') as HTMLElement|null)?.scrollTop||dialogEl.scrollTop;
  if(s.firstWord&&s.firstWord.l!==l){
    s.pos={l:Math.min(l,s.firstWord.l),r:Math.max(r,s.firstWord.r)};s.firstWord=null;
  }else{
    s.firstWord={l,r};s.pos={l,r};
  }
  if(!s.alvos.length){const t=markSpanText(s);s.search=t&&!isPronoun(t)?t:'';}
  s.wordsOpen=true;
  sheetState.session=s;
  renderMarkSheet(undefined,false);
  dialogEl.scrollTop=scroll;
}

type QuandoState={
  mode:'draft'|'event';
  eventId:string;
  text:string;
  markId?:string;
  step:'menu'|'form'|'saved'|'events';
  kind?:'periodo'|'idade'|'semestre'|'habito'|'evento';
  pos:{l:number;r:number}|null;
  prefill?:DataMencao|null;
  editingFicha?:string;
  editingNewFicha?:string;
  firstWord?:{l:number;r:number}|null;
  search:string;
};
function openQuandoNew(mode:'draft'|'event',pos?:{l:number;r:number}|null){
  const text=mode==='draft'?(draftEvent?.text||''):(String(repo.get((screen as any).id)?.body?.texto||''));
  const eventId=mode==='draft'?(draftEvent?.id||draftEvent?.newId||''):(screen as any).id;
  const p=pos===undefined?null:pos;
  sheetState={type:'quando',state:{mode,eventId,text,step:'menu',pos:p?{l:p.l,r:p.r}:null,search:''} as QuandoState};
  void repo.ensureKind('ficha').then(()=>{if(sheetState?.type==='quando')renderQuando();}).catch(()=>{});
  renderQuando();
}
function openQuandoFromHint(l:number,r:number){
  const d=draftEvent;if(!d)return;
  const parsed=parseDataMencionada(d.text.slice(l,r))||extrairDatas(d.text.slice(l,r))[0];
  if(!parsed)return;
  const kind:QuandoState['kind']=parsed.kind==='idade'?'idade':parsed.kind==='semestre'?'semestre':'periodo';
  sheetState={type:'quando',state:{mode:'draft',eventId:d.id||d.newId,text:d.text,step:'form',kind,pos:{l,r},prefill:parsed as DataMencao,search:''} as QuandoState};
  void repo.ensureKind('ficha').then(()=>{if(sheetState?.type==='quando')renderQuando();}).catch(()=>{});
  renderQuando();
}
function openQuandoForMark(markId:string,mode:'draft'|'event',eventId:string,text:string){
  let alvoId='';
  if(mode==='draft'){
    const m=draftEvent?.marks.find(x=>x.id===markId);alvoId=m?.alvos[0]?.id||'';
  }else{
    const me=repo.get(markId);alvoId=(me?.body as MarcaBody)?.alvos?.[0]?.id||'';
  }
  const state:QuandoState={mode,eventId,text,markId,step:'menu',pos:null,search:''};
  const inNew=draftEvent?.newFichas.find(f=>f.id===alvoId);
  const body=inNew?.body||fichaBodyById(alvoId);
  if(body){
    if(inNew)state.editingNewFicha=alvoId;else state.editingFicha=alvoId;
    state.kind=body.classe&&norm(body.classe)==='recorrencia'?'habito':body.classe&&norm(body.classe)==='idade'?'idade':body.classe&&norm(body.classe)==='semestre'?'semestre':'periodo';
    state.step='form';
    if(body.inicio){
      const single=body.inicio&&body.fim===nextDay(body.inicio);
      state.prefill={l:0,r:0,texto:'',kind:single?'data':'periodo',inicio:body.inicio,fim:body.fim,estimativa:body.estimativa};
    }
  }
  if(state.mode==='draft'){
    const m=draftEvent?.marks.find(x=>x.id===markId);
    const sp=m&&m.l>=0&&m.r>m.l?{l:m.l,r:m.r}:null;state.pos=sp;
  }else{
    const me=repo.get(markId);const sp=me?spanDeRecorte(text,(me.body as MarcaBody).recorte):null;state.pos=sp?{l:sp.l,r:sp.r}:null;
  }
  sheetState={type:'quando',state};
  void repo.ensureKind('ficha').then(()=>{if(sheetState?.type==='quando')renderQuando();}).catch(()=>{});
  renderQuando();
}
function renderQuando(){
  if(sheetState?.type!=='quando')return;
  const q=sheetState.state as QuandoState;
  const title=q.step==='form'?(q.kind==='evento'?'Outro evento':q.kind==='idade'?'Com que idade?':q.kind==='semestre'?'Qual semestre?':q.kind==='habito'?'Época ou hábito':'Quando foi?'):q.step==='saved'?'Épocas salvas':'Quando foi?';
  const body=q.step==='saved'?quandoSavedHtml(q):q.step==='form'?quandoFormHtml(q):quandoMenuHtml(q);
  dialogEl.innerHTML='<div class="sheettop"><h2 id="rec-sheet-title" tabindex="-1">'+esc(title)+'</h2>'+icoBtn('sheet-close','close','Fechar')+'</div><div class="sheetbody">'+body+'</div>';
  if(!dialogEl.open)dialogEl.showModal();
  dialogEl.scrollTop=0;
}
function quandoWordsBlock(q:QuandoState){
  if(!q.text.trim())return '';
  let i=0;
  const words=q.text.split(/([\p{L}\p{N}]+(?:[’'\/-][\p{L}\p{N}]+)*)/gu).map((w,j)=>{
    const l=i;i+=w.length;
    if(j%2===0)return esc(w);
    const r=i,picked=q.pos&&q.pos.l<=l&&q.pos.r>=r;
    return '<button type="button" class="word'+(picked?' picked':'')+'" data-rec="when-word:'+l+':'+r+'">'+esc(w)+'</button>';
  }).join('');
  return '<details class="rec-when-words"'+(q.pos?'':' open')+'><summary>'+(q.pos?'“'+esc(shortText(q.text.slice(q.pos.l,q.pos.r),72))+'”':'Escolher trecho (opcional)')+'</summary>'+
    '<div class="words">'+words+'</div><div class="between">'+actionBtn('when-no-span','Cena inteira')+'</div></details>';
}
function quandoMenuHtml(q:QuandoState){
  const otherEvents=repo.byKind('evento').filter(e=>e.id!==q.eventId);
  const hints=q.pos?[]:extrairDatas(q.text).slice(0,3);
  const todasModos:{k:'periodo'|'idade'|'semestre'|'habito'|'evento';t:string;i:string}[]=[
    {k:'periodo',t:'Data ou período',i:'when'},{k:'idade',t:'Idade',i:'who'},{k:'semestre',t:'Semestre',i:'when'},{k:'habito',t:'Época ou hábito',i:'pen'},{k:'evento',t:'Outro evento',i:'link'}
  ];
  const modes=todasModos.filter(m=>m.k!=='evento'||otherEvents.length);
  const hasSaved=repo.byKind('ficha').some(f=>f.body?.eixo==='quando');
  return quandoWordsBlock(q)+
    (hints.length?'<div class="stack">'+hints.map(h=>rowHtml('when-sug:'+h.l+':'+h.r,shortText(h.texto,50),'Data reconhecida no texto','when')).join('')+'</div>':'')+
    '<div class="qgrid12">'+modes.map(m=>'<button type="button" class="qopc12" data-rec="when-mode:'+m.k+'">'+svg(m.i)+esc(m.t)+'</button>').join('')+'</div>'+
    (hasSaved?'<button type="button" class="listrow" data-rec="when-saved">'+svg('list')+'<span class="text">Usar uma ocasião salva<small>Escolher uma época, idade ou hábito</small></span>'+svg('go')+'</button>':'')+
    (q.markId?'<div class="between"><button type="button" class="ghost danger" data-rec="when-remove">'+svg('trash')+'Retirar marcação</button></div>':'')+
    '<div class="actions">'+btn('sheet-cancel','Cancelar')+'</div>';
}
function quandoFichaBase(q:QuandoState,body?:FichaBody|null){
  const base=(q.editingFicha?fichaBodyById(q.editingFicha):q.editingNewFicha?fichaBodyById(q.editingNewFicha):body)||null;
  return base;
}
function quandoFormHtml(q:QuandoState){
  const existing=quandoFichaBase(q);
  const kind=q.kind||'periodo';
  let fields='';
  const nameVal=existing?.nome||(q.prefill?quandoNomePara(q.prefill):'');
  if(kind==='evento'){
    const events=repo.byKind('evento').filter(e=>e.id!==q.eventId);
    const items:Record<string,string>={'':'Escolha o evento…'};
    for(const ev of events)items[ev.id]=ev.body?.titulo||'Evento';
    const rels:Record<string,string>={antes:'Aconteceu antes de',depois:'Aconteceu depois de',durante:'Aconteceu durante','mesma ocasiao':'Na mesma ocasião de'};
    fields=comboboxHtml('whenEvento','Outro evento',items,'')+comboboxHtml('whenRel','Relação',rels,'antes')+
      '<div class="previsao12">'+svg('link')+'<div><b>Ligação entre eventos</b><small>A relação liga este evento ao escolhido, sem criar uma ficha de ocasião.</small></div></div>';
  }else if(kind==='periodo'){
    const inicio=existing?.inicio||(q.prefill?.kind==='data'||q.prefill?.kind==='periodo'?q.prefill.inicio:'')||'';
    let fimInc='';
    if(existing?.fim&&existing.inicio&&existing.fim!==nextDay(existing.inicio))fimInc=prevDay(existing.fim);
    else if(q.prefill?.kind==='periodo'&&q.prefill.fim&&q.prefill.inicio&&q.prefill.fim!==nextDay(q.prefill.inicio))fimInc=prevDay(q.prefill.fim);
    const aprox=existing?.estimativa||q.prefill?.estimativa;
    fields='<label for="whenInicio">Data inicial</label><input type="date" id="whenInicio" value="'+esc(inicio)+'" min="0001-01-01" max="9999-12-31">'+
      '<label for="whenFim">Data final (opcional)</label><input type="date" id="whenFim" value="'+esc(fimInc)+'" min="0001-01-01" max="9999-12-31">'+
      '<small>Deixe o fim em branco para um único dia. O fim informado aqui é inclusivo.</small>'+
      '<label class="check9 estimada"><input type="checkbox" id="whenAprox" '+(aprox?'checked':'')+'>É uma estimativa</label>';
  }else if(kind==='idade'){
    const de=existing?.de??q.prefill?.de??'';const ate=existing?.ate??q.prefill?.ate??'';
    const pessoas:Record<string,string>={'':'Não informar'};
    for(const f of allFichasForUi().filter(f=>f.body.eixo==='quem'))pessoas[f.id]=f.body.nome;
    const farop=existing?.estimativa||q.prefill?.estimativa;
    fields='<div class="dupla12"><div>'+inputHtml('whenDe','Dos (anos)',de===''?'':String(de),'0')+'</div><div>'+inputHtml('whenAte','Aos (anos)',ate===''?'':String(ate),'Ex. 8')+'</div></div>'+
      '<small>Use 0 em “Dos” para “Até os … anos”.</small>'+
      '<label class="check9 estimada"><input type="checkbox" id="whenAprox" '+(farop?'checked':'')+'>É uma estimativa</label>'+
      comboboxHtml('whenPessoa','De quem é a idade?',pessoas,existing?.pessoa||'');
  }else if(kind==='semestre'){
    const ano=existing?.ano??q.prefill?.ano??'';
    const sem=existing?.semestre??q.prefill?.semestre??1;
    const farop=existing?.estimativa||q.prefill?.estimativa;
    fields='<div class="dupla12"><div>'+inputHtml('whenAno','Ano',ano===''?'':String(ano),'aaaa')+'</div><div>'+comboboxHtml('whenSem','Semestre',{'1':'1º semestre','2':'2º semestre'},String(sem))+'</div></div>'+
      '<label class="check9 estimada"><input type="checkbox" id="whenAprox" '+(farop?'checked':'')+'>É uma estimativa</label>';
  }else{
    fields=inputHtml('whenNome','Nome do hábito ou época',existing?.nome||q.prefill?.texto||'Ex. Aos domingos')+
      (existing?.estimativa||q.prefill?.estimativa?'<label class="check9 estimada"><input type="checkbox" id="whenAprox" checked>É uma estimativa</label>':'<label class="check9 estimada"><input type="checkbox" id="whenAprox">É uma estimativa</label>');
  }
  const nameField=kind==='evento'?'':inputHtml('whenName','Nome da ocasião',nameVal,nameVal?'':'Opcional: será gerado a partir da data');
  const intro=(q.editingFicha||q.editingNewFicha)?'<div class="scope">Editando “'+esc(existing?.nome||'ocasião')+'”. A mudança vale para todos os eventos que usam esta ocasião.</div>':'';
  const spanBox=q.pos?noticeHtml('“'+q.text.slice(q.pos.l,q.pos.r)+'”'):(q.markId?'':'');
  return intro+spanBox+fields+nameField+'<div id="rec-err" role="alert" class="rec-alert"></div>'+
    '<div class="actions">'+btn('when-back',q.markId?'Trocar ocasião':'Voltar','ghost','back')+btn('when-confirm',kind==='evento'?'Ligar evento':'Salvar ocasião','primary','yes')+'</div>'+
    (q.markId?'<div class="between"><button type="button" class="ghost danger" data-rec="when-remove">'+svg('trash')+'Retirar marcação</button></div>':'');
}
function quandoNomePara(p:DataMencao):string{
  if(p.kind==='idade'){
    const de=p.de??0,ate=p.ate??de;
    if(de===0&&ate>0)return 'Até os '+ate+' anos';
    if(de===ate)return 'Com '+de+(de===1?' ano':' anos');
    return 'Dos '+de+' aos '+ate+' anos';
  }
  if(p.kind==='semestre'&&p.ano&&p.semestre)return (p.semestre===2?'2º':'1º')+' semestre de '+p.ano;
  if(p.inicio&&p.fim){
    if(p.fim===nextDay(p.inicio))return brDate(p.inicio);
    return brDate(p.inicio)+' a '+brDate(prevDay(p.fim));
  }
  return p.texto||'';
}
function quandoSavedRowsHtml(q:QuandoState){
  const t=norm(q.search);
  const list=repo.byKind('ficha').filter(f=>f.body?.eixo==='quando').filter(f=>!t||fichaSearchText(f).includes(t)||norm(quandoDetalhe(f.body)).includes(t)).slice(0,40);
  return list.length?stackHtml(list.map(f=>rowHtml('when-pick:'+f.id,f.body.nome,[quandoDetalhe(f.body),f.body.tipo?'Tipo':''].filter(Boolean).join(' · '),'when')).join('')):'<small>Nenhuma ocasião encontrada.</small>';
}
function quandoSavedHtml(q:QuandoState){
  return inputHtml('whenBusca','Buscar ocasião',q.search,'Data, idade ou nome')+
    '<div id="whenSavedList">'+quandoSavedRowsHtml(q)+'</div>'+
    '<div class="actions">'+btn('when-back','Voltar','ghost','back')+'</div>';
}
function readQuandoForm(q:QuandoState):{body?:FichaBody;link?:{para:string;rel:string};error?:string}{
  if(q.kind==='evento'){
    const evento=valOf('whenEvento'),rel=valOf('whenRel')||'antes';
    if(!evento)return {error:'Escolha o outro evento.'};
    if(evento===q.eventId)return {error:'Escolha outro evento.'};
    return {link:{para:evento,rel}};
  }
  const existing=quandoFichaBase(q)||undefined;
  const nameInput=rawVal('whenName').trim();
  const aprox=!!(elId('whenAprox') as HTMLInputElement|null)?.checked;
  let body:FichaBody;
  if(q.kind==='periodo'){
    const inicio=rawVal('whenInicio');
    if(!isIso(inicio))return {error:'Informe a data inicial.'};
    const fimInc=rawVal('whenFim');
    if(fimInc&&!isIso(fimInc))return {error:'Confira a data final.'};
    if(fimInc&&fimInc<inicio)return {error:'A data final não pode ser anterior à inicial.'};
    const fim=nextDay(fimInc||inicio);
    const classe=(fimInc&&fimInc!==inicio)?'periodo':'data';
    body={eixo:'quando',classe,nome:nameInput||(fimInc&&fimInc!==inicio?brDate(inicio)+' a '+brDate(fimInc):brDate(inicio)),tipo:false,inicio,fim};
  }else if(q.kind==='idade'){
    const deRaw=rawVal('whenDe'),ateRaw=rawVal('whenAte');
    const de=deRaw===''?0:Number(deRaw),ate=ateRaw===''?NaN:Number(ateRaw);
    if(!Number.isInteger(de)||!Number.isInteger(ate)||de<0||ate<0||de>150||ate>150)return {error:'Informe idades inteiras em anos.'};
    if(de>ate)return {error:'A idade inicial precisa ser menor ou igual à final.'};
    const pessoa=valOf('whenPessoa');
    const nome=nameInput||(de===0&&ate>0?'Até os '+ate+(ate===1?' ano':' anos'):de===ate?'Com '+de+(de===1?' ano':' anos'):'Dos '+de+' aos '+ate+' anos');
    body={eixo:'quando',classe:'idade',nome,tipo:false,de,ate};
    if(pessoa)body.pessoa=pessoa;
  }else if(q.kind==='semestre'){
    const ano=Number(rawVal('whenAno'));
    if(!Number.isInteger(ano)||ano<1||ano>9999)return {error:'Informe o ano com até quatro algarismos.'};
    const sem=rawVal('whenSem')==='2'?2:1;
    const nome=nameInput||((sem===2?'2º':'1º')+' semestre de '+ano);
    body={eixo:'quando',classe:'semestre',nome,tipo:false,ano,semestre:sem as 1|2};
  }else{
    if(!nameInput)return {error:'Informe o nome do hábito ou da época.'};
    body={eixo:'quando',classe:'recorrencia',nome:nameInput,tipo:false};
  }
  if(aprox||existing?.estimativa!==undefined)body.estimativa=aprox;
  if(existing){
    body.tipo=existing.tipo;
    if(existing.nomes?.length)body.nomes=existing.nomes.slice();
    if(existing.pista)body.pista=existing.pista;
    if(existing.eu!==undefined)body.eu=existing.eu;
  }
  return {body:cleanFichaBody(body)};
}
async function submitQuando(){
  if(sheetState?.type!=='quando')return;
  const q=sheetState.state as QuandoState;
  const parsed=readQuandoForm(q);
  if(parsed.error){sheetAlert(parsed.error);return;}
  if(parsed.link){
    const body:any={de:q.eventId,para:parsed.link.para,rel:parsed.link.rel};
    if(q.mode==='draft'&&draftEvent){
      draftEvent.links.push({id:uuid(),para:parsed.link.para,rel:parsed.link.rel});draftEvent.changed=true;
      closeSheet();setFlash('Ligação no rascunho.');updateWriteDynamic();return;
    }
    try{
      const res=await performChanges([{id:uuid(),kind:'ligacao',expectedRevision:0,body:cleanLigacaoBody(body)}],{where:'sheet'});
      if(!res||res.canceled)return;
      closeSheet();setFlash(res.pending?'Ligação guardada neste aparelho; aguardando confirmação.':'Ligação salva.',res.pending?null:res.receipt?.operationId||null);render();
    }catch(e){presentError(e,'sheet');}
    return;
  }
  const body=parsed.body!;
  if(q.editingNewFicha&&draftEvent){
    const nf=draftEvent.newFichas.find(f=>f.id===q.editingNewFicha);
    if(nf)nf.body=clone(body);draftEvent.changed=true;
    closeSheet();setFlash('Ocasião atualizada.');updateWriteDynamic();return;
  }
  if(q.editingFicha){
    if(q.mode==='draft'&&draftEvent){
      const orig=repo.get(q.editingFicha)?.body;
      if(orig&&!draftEvent.fichaOriginals.has(q.editingFicha))draftEvent.fichaOriginals.set(q.editingFicha,clone(orig));
      draftEvent.fichaEdits.set(q.editingFicha,cleanFichaBody(body));draftEvent.changed=true;
      closeSheet();setFlash('Ocasião atualizada.');updateWriteDynamic();return;
    }
    const e=repo.get(q.editingFicha);
    if(!e){closeSheet();return;}
    try{
      const res=await performChanges([{id:e.id,kind:'ficha',expectedRevision:e.revision,body:cleanFichaBody(body)}],{where:'sheet'});
      if(!res||res.canceled)return;
      closeSheet();setFlash(res.pending?'Ocasião guardada neste aparelho; aguardando confirmação.':'Ocasião atualizada.',res.pending?null:res.receipt?.operationId||null);render();
    }catch(e2){presentError(e2,'sheet');}
    return;
  }
  await attachQuandoNew(q,body);
}
async function attachQuandoNew(q:QuandoState,body:FichaBody){
  const fichaId=uuid();
  const papel=norm(body.classe)==='recorrencia'?'recorrencia':'periodo';
  const alvo:Alvo={alvoId:uuid(),id:fichaId,papel};
  const recorte=q.pos?recorteDeSpan(q.text,q.pos.l,q.pos.r):null;
  if(q.mode==='draft'&&draftEvent){
    const d=draftEvent;
    d.newFichas.push({id:fichaId,body:clone(body)});
    if(q.markId){
      const m=d.marks.find(x=>x.id===q.markId);
      if(m){const prev=m.alvos[0];m.alvos=[{...alvo,alvoId:prev?.alvoId||alvo.alvoId}];m.modo='conjunto';m.dirty=true;}
    }else{
      d.marks.push({id:uuid(),expectedRevision:0,original:false,l:q.pos?q.pos.l:-1,r:q.pos?q.pos.r:-1,review:false,modo:'conjunto',alvos:[alvo],dirty:true});
    }
    d.changed=true;closeSheet();setFlash('Ocasião marcada no rascunho.');updateWriteDynamic();return;
  }
  const changes:Change[]=[];
  if(q.markId){
    const me=repo.get(q.markId);
    if(!me){closeSheet();return;}
    const old=me.body as MarcaBody;
    changes.push({id:fichaId,kind:'ficha',expectedRevision:0,body:cleanFichaBody(body)});
    changes.push({id:me.id,kind:'marca',expectedRevision:me.revision,body:cleanMarcaBody({evento:q.eventId,recorte:old.recorte,modo:'conjunto',alvos:[{...alvo,alvoId:old.alvos[0]?.alvoId||alvo.alvoId}]})});
  }else{
    changes.push({id:fichaId,kind:'ficha',expectedRevision:0,body:cleanFichaBody(body)});
    changes.push({id:uuid(),kind:'marca',expectedRevision:0,body:cleanMarcaBody({evento:q.eventId,recorte,modo:'conjunto',alvos:[alvo]})});
  }
  try{
    const res=await performChanges(changes,{where:'sheet'});
    if(!res||res.canceled)return;
    closeSheet();setFlash(res.pending?'Ocasião guardada neste aparelho; aguardando confirmação.':'Ocasião registrada.',res.pending?null:res.receipt?.operationId||null);render();
  }catch(e){presentError(e,'sheet');}
}
async function attachQuandoExisting(q:QuandoState,fichaId:string){
  const f=fichaBodyById(fichaId);if(!f)return;
  const papel=norm(f.classe)==='recorrencia'?'recorrencia':'periodo';
  const alvo:Alvo={alvoId:uuid(),id:fichaId,papel};
  const recorte=q.pos?recorteDeSpan(q.text,q.pos.l,q.pos.r):null;
  if(q.mode==='draft'&&draftEvent){
    const d=draftEvent;
    if(q.markId){
      const m=d.marks.find(x=>x.id===q.markId);
      if(m){m.alvos=[{...alvo,alvoId:m.alvos[0]?.alvoId||alvo.alvoId}];m.modo='conjunto';m.dirty=true;}
    }else{
      d.marks.push({id:uuid(),expectedRevision:0,original:false,l:q.pos?q.pos.l:-1,r:q.pos?q.pos.r:-1,review:false,modo:'conjunto',alvos:[alvo],dirty:true});
    }
    d.changed=true;closeSheet();setFlash('Ocasião marcada no rascunho.');updateWriteDynamic();return;
  }
  const changes:Change[]=[];
  if(q.markId){
    const me=repo.get(q.markId);if(!me){closeSheet();return;}
    const old=me.body as MarcaBody;
    changes.push({id:me.id,kind:'marca',expectedRevision:me.revision,body:cleanMarcaBody({evento:q.eventId,recorte:old.recorte,modo:'conjunto',alvos:[{...alvo,alvoId:old.alvos[0]?.alvoId||alvo.alvoId}]})});
  }else{
    changes.push({id:uuid(),kind:'marca',expectedRevision:0,body:cleanMarcaBody({evento:q.eventId,recorte,modo:'conjunto',alvos:[alvo]})});
  }
  try{
    const res=await performChanges(changes,{where:'sheet'});
    if(!res||res.canceled)return;
    closeSheet();setFlash(res.pending?'Ocasião guardada neste aparelho; aguardando confirmação.':'Ocasião registrada.',res.pending?null:res.receipt?.operationId||null);render();
  }catch(e){presentError(e,'sheet');}
}
async function removeQuandoMark(q:QuandoState){
  if(!q.markId)return;
  if(q.mode==='draft'&&draftEvent){
    const m=draftEvent.marks.find(x=>x.id===q.markId);if(m)m.deleted=true;
    draftEvent.changed=true;closeSheet();setFlash('Marcação retirada.');updateWriteDynamic();return;
  }
  const me=repo.get(q.markId);if(!me){closeSheet();return;}
  await confirmDeleteEntry(me,'Excluir esta marcação?','Apenas a marcação e seus papéis saem deste evento. As fichas e o texto permanecem.');
}

const CLASSE_OPTS:Record<Axis,string[]>={
  quem:['pessoa','animal','personagem','divindade','ser espiritual','grupo'],
  onde:['lugar','meio de comunicação','ambiente virtual'],
  quando:['data','periodo','idade','semestre','recorrencia','nascimento'],
  oque:['objeto','obra','conceito','proposição','alimento','símbolo','prática']
};
function typeRelFor(f:FichaBody){return f.tipo?'subtipo':'exemplar';}
function isTypeRel(rel:string){return TIPO_RELS.includes(norm(rel));}
function fichaOutgoingLinks(id:string){return linksFrom(id);}
function fichaIncomingLinks(id:string){return repo.byKind('ligacao').filter(l=>l.body?.para===id);}
function typeLinksOf(id:string){
  return {out:fichaOutgoingLinks(id).filter(l=>isTypeRel(l.body?.rel||'')),incoming:fichaIncomingLinks(id).filter(l=>isTypeRel(l.body?.rel||''))};
}
function hierarchyLinksOf(id:string){
  const isHier=(rel:string)=>['dentro','parte','fica em','faz parte de'].includes(norm(rel));
  return {out:fichaOutgoingLinks(id).filter(l=>isHier(l.body?.rel||'')),incoming:fichaIncomingLinks(id).filter(l=>isHier(l.body?.rel||''))};
}
function nonTypeLinks(id:string){
  return linksInvolving(id).filter(l=>!isTypeRel(l.body?.rel||'')&&!['dentro','parte','fica em','faz parte de'].includes(norm(l.body?.rel||'')));
}
function eventsForFicha(id:string){
  return repo.byKind('evento').filter(ev=>marksOfEvent(ev.id).some(m=>{
    const b=m.body as MarcaBody;return b.alvos.some(a=>a.id===id||a.obra===id);
  }));
}
function fichaMentionLabels(evId:string,fid:string){
  const labels:string[]=[];
  for(const m of marksOfEvent(evId)){
    const b=m.body as MarcaBody;
    for(const a of b.alvos){
      if(a.id!==fid&&a.obra!==fid)continue;
      const span=spanDeRecorte(String(repo.get(evId)?.body?.texto||''),b.recorte);
      const parts=[];
      if(b.modo==='duvida')parts.push('Uma das possibilidades');
      else parts.push(roleLabel(a.papel));
      const pref=prefSummary(a);if(pref)parts.push(pref);
      if(a.obra&&a.obra!==fid)parts.push(fichaBodyById(a.obra)?.nome||'Obra');
      if(a.id===fid&&span){const expr=String(repo.get(evId)?.body?.texto||'').slice(span.l,span.r);if(expr&&!sameText(expr,fichaBodyById(fid)?.nome||''))parts.push('“'+expr+'”');}
      labels.push(parts.filter(Boolean).join(' · '));
    }
  }
  return unique(labels);
}
function relatedObras(fid:string){
  const map=new Map<string,Set<string>>();
  const events=eventsForFicha(fid);
  for(const ev of events){
    for(const m of marksOfEvent(ev.id)){
      const b=m.body as MarcaBody;if(b.modo==='duvida')continue;
      for(const a of b.alvos){
        if(!a.obra||a.id===a.obra)continue;
        const other=a.id===fid?a.obra:a.obra===fid?a.id:'';
        if(!other)continue;
        if(!map.has(other))map.set(other,new Set());
        map.get(other)!.add([roleLabel(a.papel),a.pontoDeVista,ev.body?.titulo].filter(Boolean).join(' · '));
      }
    }
  }
  return [...map.entries()].map(([id,origens])=>({ficha:fichaEntryById(id),origens:[...origens]}));
}
function refScreenHtml(id:string){
  const e=repo.get(id);if(!e||e.kind!=='ficha')return '<h1 tabindex="-1">Ficha</h1><p class="rec-muted">Esta ficha não está disponível.</p><div id="rec-page-alert" class="rec-alert" role="alert"></div>';
  const b=e.body as FichaBody;
  const axis=b.eixo;
  const kicker=(b.tipo?'<span class="pic camada">'+svg('group')+'</span>':picIcon(axis))+'<span>'+esc((b.tipo?'Tipo · ':'')+AXIS_NAME[axis])+(b.classe?' · '+esc(capitalize(b.classe)):'')+'</span>';
  const nomes=b.nomes?.length?'<h3>Outras formas de dizer</h3>'+stackHtml(b.nomes.map((n,i)=>'<div class="pair">'+rowHtml('ficha-nome-row:'+id+':'+i,n,'','pen')+icoBtn('ficha-nome-rm:'+id+':'+i,'close','Retirar '+n)+'</div>').join('')):'';
  let dataHtml='';
  if(axis==='quando'){
    const det=quandoDetalhe(b);
    const pessoa=b.pessoa?fichaBodyById(b.pessoa)?.nome:'';
    if(det||pessoa)dataHtml='<section class="tp-line"><div class="scope"><b>'+esc(b.nome)+'</b>'+(det?'<br>'+esc(det):'')+(pessoa?'<br><small>De '+esc(pessoa)+'</small>':'')+'</div>'+actionBtn('edit-ficha:'+id,'Editar datas','when')+'</section>';
    else dataHtml='<section class="tp-line">'+actionBtn('edit-ficha:'+id,'Informar uma data ou período','when')+'</section>';
  }
  const hier=hierarchyLinksOf(id);
  let hierHtml='';
  if(axis==='onde'||axis==='quando'){
    const parentRows=hier.out.map(l=>{
      const t=repo.get(l.body.para);
      if(!t)return '';
      return '<div class="pair">'+rowHtml('ref:'+t.id,fichaBodyById(t.id)?.nome||'Ficha',axis==='onde'?'Fica em':'Faz parte de',axis==='onde'?'where':'when')+icoBtn('edit-link:'+l.id,'pen','Editar ligação')+'</div>';
    }).join('');
    const childRows=hier.incoming.map(l=>{
      const t=repo.get(l.body.de);
      if(!t)return '';
      const sub=quandoDetalhe(fichaBodyById(t.id)||{})||capitalize(l.body.rel);
      return rowHtml('ref:'+t.id,fichaBodyById(t.id)?.nome||'Ficha',sub,axis==='onde'?'where':'when');
    }).join('');
    hierHtml='<h3>'+(axis==='onde'?'Em que lugar fica':'Dentro de')+'</h3>'+
      stackHtml(parentRows)+
      (childRows?'<details class="tp-inside"><summary>'+(axis==='onde'?'Lugares dentro deste':'Épocas dentro desta')+' ('+hier.incoming.length+')</summary>'+stackHtml(childRows)+'</details>':'')+
      '<div class="between">'+actionBtn('ficha-parent-new:'+id,axis==='onde'?'Fica em…':'Dentro de…','link')+'</div>';
  }
  const otherLinks=nonTypeLinks(id);
  const linksHtml=otherLinks.length?'<h3>Relações</h3>'+stackHtml(otherLinks.map(l=>{
    const bd=l.body as LigacaoBody,out=bd.de===id,otherId=out?bd.para:bd.de,other=fichaBodyById(otherId);
    const title=other?.nome||repo.get(otherId)?.body?.titulo||'Registro';
    const sub=[out?bd.rel:inverseRel(bd.rel),bd.qualificador,bd.fonte].filter(Boolean).join(' · ');
    return '<div class="pair">'+rowHtml((isEventId(otherId)?'event:':'ref:')+otherId,title,sub,other?(other.tipo?'group':AXIS_ICON[other.eixo]):'link')+icoBtn('edit-link:'+l.id,'pen','Editar relação')+'</div>';
  }).join('')):'';
  const types=typeLinksOf(id);
  const typeRows=types.out.map(l=>{const t=fichaBodyById(l.body.para);return t?'<div class="pair">'+rowHtml('ref:'+l.body.para,t.nome,t.tipo?'Tipo':'Ficha','group')+icoBtn('cut-type:'+l.id,'close','Desligar '+t.nome)+'</div>':'';}).join('');
  const casesRows=types.incoming.map(l=>{
    const child=fichaBodyById(l.body.de);if(!child)return '';
    const rel=norm(l.body.rel);
    return rowHtml('ref:'+l.body.de,child.nome+((child.nomes||[]).length?' · '+(child.nomes||[]).join(', '):''),child.tipo?'Subtipo':'Caso ou exemplar',child.tipo?'group':AXIS_ICON[child.eixo]);
  }).join('');
  const mentions=eventsForFicha(id);
  const obras=relatedObras(id);
  return '<div class="kicker tipoEixo">'+kicker+'</div>'+
    '<div class="titulo14"><h1 tabindex="-1">'+esc(b.nome)+'</h1>'+icoBtn('edit-ficha:'+id,'pen','Editar ficha')+'</div>'+
    (b.pista?noticeHtml(b.pista):'')+
    nomes+
    '<div class="between">'+actionBtn('ficha-nome-add:'+id,'Outro nome','plus')+actionBtn('ficha-link-new:'+id,'Relacionar','link')+'</div>'+
    dataHtml+hierHtml+linksHtml+
    (types.out.length?'<h3>Tipos</h3>'+stackHtml(typeRows):'')+
    '<div class="between">'+actionBtn('ficha-type-add:'+id,b.tipo?'Tipo mais geral':'De que tipo?','group')+'</div>'+
    (types.incoming.length?'<h3>Casos e subtipos</h3>'+stackHtml(casesRows):'')+
    (mentions.length?'<h3>Eventos em que aparece</h3>'+stackHtml(mentions.map(ev=>rowHtml('event:'+ev.id,ev.body?.titulo||'Evento',fichaMentionLabels(ev.id,id).join(' / '),'scene')).join('')):'')+
    (obras.length?'<h3>'+((norm(b.classe)==='obra'||obras.some(o=>o.ficha&&norm(o.ficha.body.classe)==='obra'))?'Na obra':'Obras')+'</h3>'+stackHtml(obras.map(o=>o.ficha?rowHtml('ref:'+o.ficha.id,o.ficha.body.nome,o.origens.join(' / '),o.ficha.body.tipo?'group':AXIS_ICON[o.ficha.body.eixo]):'').join('')):'')+
    notesAction(id)+
    '<div class="between rec-ficha-actions">'+actionBtn('ficha-connect:'+id,'Ver conexões','map')+primaryBtn('new-event-from:'+id,'Novo evento','plus')+'</div>'+
    '<div id="rec-page-alert" class="rec-alert" role="alert"></div>';
}
type FichaEditState={id?:string;body:FichaBody;modoQ:'periodo'|'idade'|'semestre'|'habito'};
function openFichaEditor(id?:string,preset?:Partial<FichaBody>){
  const existing=id?repo.get(id):null;
  if(id&&(!existing||existing.kind!=='ficha')){pageAlert('Esta ficha não está disponível.');return;}
  const body:FichaBody=existing?clone(existing.body as FichaBody):cleanFichaBody({eixo:'quem',classe:'pessoa',nome:'',tipo:false,...preset});
  let modoQ:FichaEditState['modoQ']='periodo';
  if(body.eixo==='quando'){
    if(norm(body.classe)==='idade'||body.de!=null||body.ate!=null)modoQ='idade';
    else if(norm(body.classe)==='semestre'||body.ano!=null)modoQ='semestre';
    else if(norm(body.classe)==='recorrencia')modoQ='habito';
  }
  sheetState={type:'ficha-edit',state:{id,body,modoQ} as FichaEditState};
  renderFichaEditor();
}
function renderFichaEditor(){
  const st=sheetState?.type==='ficha-edit'?sheetState.state as FichaEditState:null;if(!st)return;
  const prevScroll=dialogEl.scrollTop;
  const b=st.body,axis=b.eixo;
  const classeOpts:Record<string,string>={};
  for(const c of unique([...(CLASSE_OPTS[axis]||[]),b.classe||'']))if(c)classeOpts[c]=capitalize(c);
  const scopeOpts={item:b.tipo?'Tipo':'Em particular',type:'Só o tipo'};
  let qfields='';
  if(axis==='quando'){
    qfields='<div class="qgrid12">'+['periodo:Data ou período','idade:Idade','semestre:Semestre','habito:Época ou hábito'].map(x=>{const [k,t]=x.split(':');return '<button type="button" class="qopc12" data-rec="ficha-qmodo:'+k+'" aria-pressed="'+(st.modoQ===k)+'">'+svg(k==='habito'?'pen':'when')+esc(t)+'</button>';}).join('')+'</div>';
    if(st.modoQ==='periodo'){
      const fimInc=b.fim&&b.inicio&&b.fim!==nextDay(b.inicio)?prevDay(b.fim):'';
      qfields+='<label for="refInicio">Data inicial</label><input type="date" id="refInicio" value="'+esc(b.inicio||'')+'">'+
        '<label for="refFim">Data final (opcional)</label><input type="date" id="refFim" value="'+esc(fimInc)+'"><small>O fim informado é inclusivo; em branco, um único dia.</small>';
    }else if(st.modoQ==='idade'){
      const pessoas:Record<string,string>={'':'Não informar'};
      for(const f of allFichasForUi().filter(f=>f.body.eixo==='quem'))pessoas[f.id]=f.body.nome;
      qfields+='<div class="dupla12"><div>'+inputHtml('refDe','Dos (anos)',b.de!=null?String(b.de):'','0')+'</div><div>'+inputHtml('refAte','Aos (anos)',b.ate!=null?String(b.ate):'','Ex. 8')+'</div></div>'+
        comboboxHtml('refPessoa','De quem é a idade?',pessoas,b.pessoa||'');
    }else if(st.modoQ==='semestre'){
      qfields+='<div class="dupla12"><div>'+inputHtml('refAno','Ano',b.ano!=null?String(b.ano):'','aaaa')+'</div><div>'+comboboxHtml('refSemestre','Semestre',{'1':'1º semestre','2':'2º semestre'},String(b.semestre||1))+'</div></div>';
    }else{
      qfields+='<label for="refQNome">Nome da época ou hábito</label><input id="refQNome" value="'+esc(b.classe&&norm(b.classe)==='recorrencia'?b.nome:'')+'" placeholder="Ex. Aos domingos" autocomplete="off">';
    }
    qfields+='<label class="check9 estimada"><input type="checkbox" id="refEstimativa" '+(b.estimativa?'checked':'')+'>É uma estimativa</label>';
  }
  const intro=st.id?'<div class="scope">Renomear a ficha preserva os textos e vínculos históricos. Os outros nomes continuam disponíveis nas marcações.</div>':'';
  const bodyHtml='<div class="rec-ficha-form">'+intro+
    (st.id?'<div class="scope">Eixo: '+esc(AXIS_NAME[axis])+'</div>':comboboxHtml('refEixo','Eixo',{quem:'Quem',onde:'Onde',quando:'Quando',oque:'O quê'},axis))+
    (st.id?'':'<div class="novosTipo" role="group" aria-label="Esta ficha identifica">'+comboboxHtml('refTipo','Esta ficha identifica',scopeOpts,b.tipo?'type':'item')+'</div>')+
    '<label for="refNome">Nome da ficha</label><input id="refNome" value="'+esc(b.nome)+'" autocomplete="off">'+
    (axis==='quando'?'':comboboxHtml('refClasse','Categoria',classeOpts,b.classe||''))+
    '<label for="refPista">Descrição (opcional)</label><textarea id="refPista" rows="2">'+esc(b.pista||'')+'</textarea>'+
    qfields+
    '<label for="refNomes">Outros nomes (um por linha)</label><textarea id="refNomes" rows="2" placeholder="Ex. meu tio">'+esc((b.nomes||[]).join('\n'))+'</textarea>'+
    '<div id="rec-err" role="alert" class="rec-alert"></div>'+
    '<div class="actions">'+btn('sheet-cancel','Cancelar')+btn('ficha-save',st.id?'Salvar alterações':'Criar ficha','primary','yes')+'</div></div>';
  dialogEl.innerHTML='<div class="sheettop"><h2 id="rec-sheet-title" tabindex="-1">'+esc(st.id?'Editar ficha':'Nova ficha')+'</h2>'+icoBtn('sheet-close','close','Fechar')+'</div><div class="sheetbody">'+bodyHtml+'</div>';
  if(!dialogEl.open)dialogEl.showModal();
  dialogEl.scrollTop=prevScroll;
}
function takeFichaEditorFields(){
  const st=sheetState?.type==='ficha-edit'?sheetState.state as FichaEditState:null;if(!st)return null;
  const b=st.body;
  if(!st.id){
    const eixo=valOf('refEixo') as Axis;if(AXES.includes(eixo))b.eixo=eixo;
    b.tipo=valOf('refTipo')==='type';
  }
  const nome=rawVal('refNome');if(nome!==undefined)b.nome=nome.trim();
  if(b.eixo!=='quando')b.classe=valOf('refClasse')||b.classe||'objeto';
  const pista=rawVal('refPista').trim();if(pista)b.pista=pista;else delete b.pista;
  const nomes=rawVal('refNomes').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(nomes.length)b.nomes=unique(nomes).slice(0,250);else delete b.nomes;
  const hadEstimate=b.estimativa!==undefined;
  // limpa campos temporais antes de ler o modo atual
  for(const k of ['inicio','fim','de','ate','pessoa','ano','semestre','estimativa'] as (keyof FichaBody)[])delete (b as any)[k];
  if(b.eixo==='quando'){
    const est=!!(elId('refEstimativa') as HTMLInputElement|null)?.checked;
    if(st.modoQ==='periodo'){
      const ini=rawVal('refInicio');const fimInc=rawVal('refFim');
      if(ini)b.inicio=ini;
      if(ini)b.fim=fimInc?nextDay(fimInc):nextDay(ini);
      b.classe=fimInc&&fimInc!==ini?'periodo':'data';
    }else if(st.modoQ==='idade'){
      const de=rawVal('refDe').trim(),ate=rawVal('refAte').trim();
      if(de!==''&&Number.isFinite(Number(de)))b.de=Number(de);
      if(ate!==''&&Number.isFinite(Number(ate)))b.ate=Number(ate);
      const pessoa=valOf('refPessoa');if(pessoa)b.pessoa=pessoa;
      b.classe='idade';
    }else if(st.modoQ==='semestre'){
      const ano=rawVal('refAno').trim();if(ano&&Number.isInteger(Number(ano)))b.ano=Number(ano);
      b.semestre=valOf('refSemestre')==='2'?2:1;
      b.classe='semestre';
    }else{
      b.classe='recorrencia';
      const qn=rawVal('refQNome').trim();if(qn&&!b.nome)b.nome=qn;
    }
    if(est||hadEstimate)b.estimativa=est;
  }
  return st;
}
async function saveFichaEditor(){
  const st=takeFichaEditorFields();if(!st)return;
  const b=st.body;
  if(!b.nome.trim()){sheetAlert('Informe o nome da ficha.');return;}
  if(b.eixo==='quando'&&st.modoQ==='habito'&&!b.nome.trim()){sheetAlert('Informe o nome da época ou hábito.');return;}
  if(b.inicio&&!isIso(b.inicio)){sheetAlert('Confira a data inicial.');return;}
  if(b.fim&&!isIso(b.fim)){sheetAlert('Confira a data final.');return;}
  const clean=cleanFichaBody(b);
  if(st.id){
    const e=repo.get(st.id);if(!e){sheetAlert('Esta ficha não está mais disponível.');return;}
    if(JSON.stringify(cleanFichaBody(e.body))===JSON.stringify(clean)){closeSheet();return;}
    try{
      const res=await performChanges([{id:st.id,kind:'ficha',expectedRevision:e.revision,body:clean}],{where:'sheet'});
      if(!res||res.canceled)return;
      closeSheet();setFlash(res.pending?'Ficha guardada neste aparelho; aguardando confirmação.':'Ficha corrigida.',res.pending?null:res.receipt?.operationId||null);render();
    }catch(e2){presentError(e2,'sheet');}
    return;
  }
  const dup=repo.byKind('ficha').find(f=>f.body?.eixo===clean.eixo&&sameText(f.body?.nome,clean.nome));
  const create=async()=>{
    const save=async()=>{
      const id=uuid();
      try{
        const res=await performChanges([{id,kind:'ficha',expectedRevision:0,body:clean}],{where:'sheet'});
        if(!res||res.canceled)return;
        closeSheet();setFlash(res.pending?'Ficha guardada neste aparelho; aguardando confirmação.':'Ficha salva.',res.pending?null:res.receipt?.operationId||null);
        if(screen.v!=='ref')trail.push(screen);
        screen={v:'ref',id};render();
      }catch(e2){presentError(e2,'sheet');}
    };
    if(dup){
      const ok=await askSheet('Manter fichas separadas?','<p>Já existe “'+esc(dup.body.nome)+'” neste eixo. As duas fichas continuarão distintas.</p>','Criar mesmo assim');
      if(!ok)return;
      sheetState={type:'ficha-edit',state:st};
    }
    await save();
  };
  await create();
}
async function addFichaNome(){
  const id=(sheetState as any)?.fichaId as string;if(!id)return;
  const e=repo.get(id);if(!e||e.kind!=='ficha')return;
  const nome=rawVal('newNome').trim();if(!nome){sheetAlert('Escreva o outro nome.');return;}
  const b=clone(e.body as FichaBody);
  const nomes=unique([...(b.nomes||[]),nome]).filter(n=>!sameText(n,b.nome)).slice(0,250);
  if(!nomes.length||nomes.length===(b.nomes||[]).length){sheetAlert('Esse nome já consta na ficha.');return;}
  if(nomes.length)b.nomes=nomes;else delete b.nomes;
  try{
    const res=await performChanges([{id,kind:'ficha',expectedRevision:e.revision,body:cleanFichaBody(b)}],{where:'sheet'});
    if(!res||res.canceled)return;
    closeSheet();setFlash('Nome salvo.');render();
  }catch(e2){presentError(e2,'sheet');}
}

function openFichaNomeSheet(id:string,index?:number){
  const e=repo.get(id);if(!e)return;
  const b=e.body as FichaBody;
  if(index!=null){
    const nome=(b.nomes||[])[index]||'';
    sheetState={fichaId:id,type:'ficha-nome',index};
    openSheet('Editar outro nome',inputHtml('newNome','Outro nome',nome)+'<div id="rec-err" role="alert" class="rec-alert"></div><div class="actions">'+dangerBtn('ficha-nome-del','Excluir')+btn('sheet-cancel','Cancelar')+primaryBtn('ficha-nome-save','Salvar')+'</div>');
  }else{
    sheetState={fichaId:id,type:'ficha-nome'};
    openSheet('Outro nome para a mesma ficha',noticeHtml(b.nome)+inputHtml('newNome','Como você também se refere a isso?','')+'<div id="rec-err" role="alert" class="rec-alert"></div><div class="actions">'+btn('sheet-cancel','Cancelar')+primaryBtn('ficha-nome-save','Salvar')+'</div>');
  }
}
async function saveFichaNomeEdit(index?:number){
  const id=(sheetState as any)?.fichaId as string;if(!id)return;
  const e=repo.get(id);if(!e||e.kind!=='ficha')return;
  const nome=rawVal('newNome').trim();if(!nome){sheetAlert('Escreva o outro nome.');return;}
  const b=clone(e.body as FichaBody);
  const nomes=[...(b.nomes||[])];
  nomes[index!=null?index:nomes.length]=nome;
  b.nomes=unique(nomes.map(x=>x.trim()).filter(Boolean)).filter(n=>!sameText(n,b.nome)).slice(0,250);
  if(!b.nomes.length)delete b.nomes;
  try{
    const res=await performChanges([{id,kind:'ficha',expectedRevision:e.revision,body:cleanFichaBody(b)}],{where:'sheet'});
    if(!res||res.canceled)return;
    closeSheet();setFlash('Nome salvo.');render();
  }catch(e2){presentError(e2,'sheet');}
}
async function deleteFichaNomeEdit(index:number){
  const id=(sheetState as any)?.fichaId as string;if(!id)return;
  const e=repo.get(id);if(!e||e.kind!=='ficha')return;
  const b=clone(e.body as FichaBody);const nomes=(b.nomes||[]).filter((_,i)=>i!==index);
  if(nomes.length)b.nomes=nomes;else delete b.nomes;
  try{
    const res=await performChanges([{id,kind:'ficha',expectedRevision:e.revision,body:cleanFichaBody(b)}],{where:'sheet'});
    if(!res||res.canceled)return;
    closeSheet();setFlash('Nome retirado.');render();
  }catch(e2){presentError(e2,'sheet');}
}
type ParentSheetState={id:string;axis:Axis;search:string};
function openParentSheet(id:string){
  const e=repo.get(id);if(!e||e.kind!=='ficha')return;
  const axis=(e.body as FichaBody).eixo;
  sheetState={type:'ficha-parent',state:{id,axis,search:''} as ParentSheetState};
  renderParentSheet();
}
function renderParentSheet(){
  const st=sheetState?.type==='ficha-parent'?sheetState.state as ParentSheetState:null;if(!st)return;
  const ficha=repo.get(st.id),b=ficha?.body as FichaBody;
  const q=norm(st.search);
  const existing=new Set(hierarchyLinksOf(st.id).out.map(l=>l.body.para));
  const pool=allFichasForUi().filter(f=>f.body.eixo===st.axis&&f.id!==st.id&&(st.axis!=='quando'||true));
  const hits=pool.filter(f=>!q||fichaSearchText({id:f.id,kind:'ficha',revision:1,body:f.body} as any).includes(q)||norm(quandoDetalhe(f.body)).includes(q)).slice(0,30);
  const rows=hits.map(f=>({...f})).map(f=>{
    const already=existing.has(f.id);
    return already?'':rowHtml('ficha-parent-use:'+f.id,f.body.nome,[quandoDetalhe(f.body),f.body.classe?capitalize(f.body.classe):'',f.body.tipo?'Tipo':''].filter(Boolean).join(' · '),f.body.tipo?'group':AXIS_ICON[f.body.eixo]);
  }).join('');
  const label=st.axis==='onde'?'Fica em':'Dentro de';
  const title=st.axis==='onde'?'Qual é o lugar maior?':'Qual é a época mais ampla?';
  const bodyHtml='<div class="scope">'+esc(b?.nome||'Ficha')+'</div>'+
    '<label for="parentBusca">'+esc(title)+'</label><input type="search" id="parentBusca" value="'+esc(st.search)+'" placeholder="Buscar ou criar" autocomplete="off">'+
    '<div id="parentLista">'+(rows?stackHtml(rows):'<small>Nenhuma ficha encontrada.</small>')+'</div>'+
    '<details class="rec-new-parent"'+(q&&!hits.some(f=>sameText(f.body.nome,st.search))?' open':'')+'><summary>Criar nova ficha</summary>'+
    inputHtml('parentNovo','Nome da nova ficha',st.search,'Ex. '+(st.axis==='onde'?'Cidade':'Período'))+
    '<button type="button" class="tiny" data-rec="ficha-parent-create">'+svg('plus')+'Criar e ligar</button></details>'+
    '<div id="rec-err" role="alert" class="rec-alert"></div>'+
    '<div class="actions">'+btn('sheet-cancel','Cancelar')+'</div>';
  dialogEl.innerHTML='<div class="sheettop"><h2 id="rec-sheet-title" tabindex="-1">'+esc(label)+'</h2>'+icoBtn('sheet-close','close','Fechar')+'</div><div class="sheetbody">'+bodyHtml+'</div>';
  if(!dialogEl.open)dialogEl.showModal();
}
async function useParentFicha(parentId:string){
  const st=sheetState?.type==='ficha-parent'?sheetState.state as ParentSheetState:null;if(!st)return;
  if(parentId===st.id)return;
  const existing=hierarchyLinksOf(st.id).out.some(l=>l.body.para===parentId);
  if(existing){closeSheet();return;}
  try{
    const res=await performChanges([{id:uuid(),kind:'ligacao',expectedRevision:0,body:cleanLigacaoBody({de:st.id,para:parentId,rel:'dentro'})}],{where:'sheet'});
    if(!res||res.canceled)return;
    closeSheet();setFlash('Ligação salva.',res.pending?null:res.receipt?.operationId||null);render();
  }catch(e){presentError(e,'sheet');}
}
async function createParentFicha(){
  const st=sheetState?.type==='ficha-parent'?sheetState.state as ParentSheetState:null;if(!st)return;
  const nome=rawVal('parentNovo').trim()||st.search.trim();if(!nome){sheetAlert('Escreva o nome da nova ficha.');return;}
  const id=uuid();
  const body=cleanFichaBody({eixo:st.axis,classe:st.axis==='onde'?'lugar':'periodo',nome,tipo:false});
  try{
    const res=await performChanges([
      {id,kind:'ficha',expectedRevision:0,body},
      {id:uuid(),kind:'ligacao',expectedRevision:0,body:cleanLigacaoBody({de:st.id,para:id,rel:'dentro'})}
    ],{where:'sheet'});
    if(!res||res.canceled)return;
    closeSheet();setFlash('Ficha e ligação salvas.',res.pending?null:res.receipt?.operationId||null);render();
  }catch(e){presentError(e,'sheet');}
}

function openTypeSheet(id:string){
  const e=repo.get(id);if(!e||e.kind!=='ficha')return;
  sheetState={type:'ficha-type',fichaId:id,search:''};
  openSheet(e.body.tipo?'Tipo mais geral':'De que tipo?',noticeHtml(e.body.nome)+inputHtml('typeBusca','Nome do tipo','','Buscar ou criar')+'<div id="typeLista"></div><div id="rec-err" role="alert" class="rec-alert"></div><div class="actions">'+btn('sheet-cancel','Cancelar')+'</div>');
  renderTypeList();
}
function renderTypeList(){
  const st=sheetState;if(st?.type!=='ficha-type')return;
  const f=repo.get(st.fichaId);if(!f)return;
  const b=f.body as FichaBody;
  const q=norm(st.search);
  const types=repo.byKind('ficha').filter(t=>t.body?.eixo===b.eixo&&t.id!==f.id);
  const wouldCycle=(candidateId:string)=>{
    const seen=new Set<string>(),fila=[candidateId];
    while(fila.length){
      const cur=fila.pop()!;if(cur===f.id)return true;if(seen.has(cur))continue;seen.add(cur);
      for(const l of fichaOutgoingLinks(cur))if(isTypeRel(l.body?.rel||''))fila.push(l.body.para);
    }
    return false;
  };
  const candidates=types.filter(t=>!typeLinksOf(f.id).out.some(l=>l.body.para===t.id)&&!wouldCycle(t.id));
  const hits=candidates.filter(t=>!q||fichaSearchText(t).includes(q)).sort((a,b)=>Number(b.body?.tipo)-Number(a.body?.tipo)||String(a.body?.nome).localeCompare(String(b.body?.nome),'pt-BR')).slice(0,30);
  const rows=hits.map(t=>rowHtml('ficha-type-use:'+t.id,t.body?.nome||'Tipo',[t.body?.tipo?'Tipo':'Ficha',t.body?.pista||'',capitalize(t.body?.classe||'')].filter(Boolean).join(' · '),t.body?.tipo?'group':AXIS_ICON[b.eixo])).join('');
  const list=elId('typeLista');
  if(list)list.innerHTML=(q&&!hits.some(t=>sameText(t.body?.nome,q))?primaryBtn('ficha-type-create','Criar tipo “'+shortText(rawVal('typeBusca')||st.search,40)+'”','plus'):'')+
    (rows?stackHtml(rows):'<small>Nenhum tipo disponível.</small>')+
    (q&&hits.some(t=>sameText(t.body?.nome,q))?actionBtn('ficha-type-create','Criar outro tipo com este nome','plus'):'');
}
async function useTypeLink(typeId:string){
  const st=sheetState;if(st?.type!=='ficha-type')return;
  const f=repo.get(st.fichaId);if(!f)return;
  const b=f.body as FichaBody;
  if(typeId===f.id)return;
  if(typeLinksOf(f.id).out.some(l=>l.body.para===typeId)){sheetAlert('Essa ligação já existe.');return;}
  try{
    const res=await performChanges([{id:uuid(),kind:'ligacao',expectedRevision:0,body:cleanLigacaoBody({de:f.id,para:typeId,rel:typeRelFor(b)})}],{where:'sheet'});
    if(!res||res.canceled)return;
    closeSheet();setFlash('Tipo ligado.',res.pending?null:res.receipt?.operationId||null);render();
  }catch(e){presentError(e,'sheet');}
}
async function createTypeLink(){
  const st=sheetState;if(st?.type!=='ficha-type')return;
  const f=repo.get(st.fichaId);if(!f)return;
  const b=f.body as FichaBody;
  const nome=rawVal('typeBusca').trim()||st.search.trim();if(!nome){sheetAlert('Escreva o nome do tipo.');return;}
  const typeId=uuid();
  const typeBody=cleanFichaBody({eixo:b.eixo,classe:b.classe||defaultClasse(b.eixo,true),nome,tipo:true});
  try{
    const res=await performChanges([
      {id:typeId,kind:'ficha',expectedRevision:0,body:typeBody},
      {id:uuid(),kind:'ligacao',expectedRevision:0,body:cleanLigacaoBody({de:f.id,para:typeId,rel:typeRelFor(b)})}
    ],{where:'sheet'});
    if(!res||res.canceled)return;
    closeSheet();setFlash('Tipo criado e ligado.',res.pending?null:res.receipt?.operationId||null);render();
  }catch(e){presentError(e,'sheet');}
}

const NOTE_CLASSES:Record<string,string>={observacao:'Observação',significado:'Significado',descricao:'Descrição',interpretacao:'Interpretação'};
function noteClassLabel(c:string){return NOTE_CLASSES[c]||capitalize(c);}
function notesAction(id:string){
  const n=notesOn(id).length;
  return actionBtn('event-notes:'+id,n?'Anotações · '+n:'Adicionar nota','detail');
}
function relatedNotes(id:string){
  const rows=[
    ...marksOfEvent(id).map(m=>{
      const b=m.body as MarcaBody;
      const what=b.alvos.map(a=>fichaBodyById(a.id)?.nome||a.papel).join(', ');
      const title=b.recorte?('“'+shortText(b.recorte.trecho,42)+'” · '+what):what;
      return rowHtml('event-notes:'+m.id,title,'Marcação · '+notesOn(m.id).length,'detail');
    }),
    ...linksInvolving(id).map(l=>rowHtml('event-notes:'+l.id,
      [linkSubjectName(l.body.de),l.body.rel,linkSubjectName(l.body.para)].join(' · '),
      'Ligação · '+notesOn(l.id).length,'link'))
  ];
  return rows.length?'<details><summary>Notas de marcações e ligações</summary>'+stackHtml(rows.join(''))+'</details>':'';
}
function openNotesSheet(mode:'draft'|'event',eventId:string){
  if(mode==='draft'){
    const notes=(draftEvent?.notes||[]).filter(n=>!n.deleted);
    if(!notes.length){openNoteEditor('draft',eventId);return;}
    sheetState={type:'notes',mode,eventId};
    openSheet('Anotações',stackHtml(notes.map(n=>rowHtml('note-open-draft:'+n.id,shortText(n.texto,50),noteClassLabel(n.classe),'detail','','pen')).join(''))+actionBtn('note-add-draft','Adicionar nota','plus')+'<div class="actions">'+btn('sheet-cancel','Voltar')+'</div>');
    return;
  }
  const notes=notesOn(eventId);
  if(!notes.length){openNoteEditor('event',eventId);return;}
  sheetState={type:'notes',mode,eventId};
  openSheet('Anotações',stackHtml(notes.map(n=>rowHtml('note-open:'+n.id,shortText(n.body?.texto||'',50),noteClassLabel(n.body?.classe||'observacao'),'detail','','pen')).join(''))+actionBtn('note-add:'+eventId,'Adicionar nota','plus')+'<div class="actions">'+btn('sheet-cancel','Voltar')+'</div>');
}
function openNoteEditor(mode:'draft'|'event',eventId:string,noteId?:string){
  let texto='',classe='observacao',existing=false;
  if(mode==='draft'){
    const n=noteId?draftEvent?.notes.find(x=>x.id===noteId):null;
    if(n){texto=n.texto;classe=n.classe;existing=true;}
  }else{
    const n=noteId?repo.get(noteId):null;
    if(n&&n.kind==='nota'){texto=n.body?.texto||'';classe=n.body?.classe||'observacao';existing=true;eventId=n.body?.em||eventId;}
  }
  const opts:Record<string,string>={...NOTE_CLASSES};
  if(!opts[classe])opts[classe]=capitalize(classe);
  sheetState={type:'note-edit',mode,eventId,noteId:existing?noteId:null,newId:uuid()};
  openSheet(existing?'Editar nota':'Adicionar nota',
    '<label for="noteTexto">Nota</label><textarea id="noteTexto" rows="4" placeholder="Escreva um detalhe da lembrança.">'+esc(texto)+'</textarea>'+
    comboboxHtml('noteClasse','Classe',opts,classe)+
    inputHtml('noteOutra','Outra classe (opcional)','','Se quiser usar outro nome')+
    '<div id="rec-err" role="alert" class="rec-alert"></div>'+
    '<div class="actions">'+(existing?dangerBtn('note-delete','Excluir'):'')+btn('sheet-cancel','Cancelar')+primaryBtn('note-save','Salvar')+'</div>');
}
async function saveNoteEditor(){
  if(sheetState?.type!=='note-edit')return;
  const st=sheetState,texto=rawVal('noteTexto');
  if(!texto.trim()){sheetAlert('Escreva a nota.');return;}
  const outra=rawVal('noteOutra').trim();
  const classe=(outra||valOf('noteClasse')||'observacao').trim()||'observacao';
  if(st.mode==='draft'&&draftEvent){
    const d=draftEvent;
    if(st.noteId){
      const n=d.notes.find(x=>x.id===st.noteId);
      if(n){n.texto=texto;n.classe=classe;n.dirty=true;}
    }else{
      d.notes.push({id:st.newId,expectedRevision:0,original:false,texto,classe,dirty:true});
    }
    d.changed=true;closeSheet();setFlash('Nota salva no rascunho.');updateWriteDynamic();return;
  }
  if(st.noteId){
    const e=repo.get(st.noteId);if(!e){sheetAlert('A nota não está mais disponível.');return;}
    try{
      const res=await performChanges([{id:e.id,kind:'nota',expectedRevision:e.revision,body:cleanNotaBody({em:st.eventId,texto,classe})}],{where:'sheet'});
      if(!res||res.canceled)return;
      closeSheet();setFlash(res.pending?'Nota guardada neste aparelho; aguardando confirmação.':'Nota salva.',res.pending?null:res.receipt?.operationId||null);render();
    }catch(e2){presentError(e2,'sheet');}
    return;
  }
  try{
    const res=await performChanges([{id:st.newId,kind:'nota',expectedRevision:0,body:cleanNotaBody({em:st.eventId,texto,classe})}],{where:'sheet'});
    if(!res||res.canceled)return;
    closeSheet();setFlash(res.pending?'Nota guardada neste aparelho; aguardando confirmação.':'Nota salva.',res.pending?null:res.receipt?.operationId||null);render();
  }catch(e2){presentError(e2,'sheet');}
}
async function deleteNoteEditor(){
  if(sheetState?.type!=='note-edit')return;
  const st=sheetState;
  if(st.mode==='draft'&&draftEvent){
    const d=draftEvent,n=d.notes.find(x=>x.id===st.noteId);
    if(n){if(n.original)n.deleted=true;else d.notes=d.notes.filter(x=>x.id!==n.id);}
    d.changed=true;closeSheet();setFlash('Nota excluída.');updateWriteDynamic();return;
  }
  const e=st.noteId?repo.get(st.noteId):null;if(!e)return;
  await confirmDeleteEntry(e,'Excluir esta nota?',shortText(e.body?.texto||'',90));
}
function openMeaningSheet(mode:'draft'|'event',eventId:string){
  const value=mode==='draft'?(draftEvent?.meaning||''):(repo.get(eventId)?.body?.significado||'');
  sheetState={type:'meaning',mode,eventId};
  openSheet('O que ficou com você?',noticeHtml(mode==='draft'?(draftEvent?.title||'Novo evento'):(repo.get(eventId)?.body?.titulo||'Evento'))+
    '<label for="meaningInput">Por que você quer guardar esta lembrança?</label><textarea id="meaningInput" rows="4">'+esc(value)+'</textarea>'+
    '<div id="rec-err" role="alert" class="rec-alert"></div><div class="actions">'+btn('sheet-cancel','Cancelar')+primaryBtn('meaning-save','Salvar')+'</div>');
}
async function saveMeaningSheet(){
  if(sheetState?.type!=='meaning')return;
  const st=sheetState,valor=rawVal('meaningInput').trim();
  if(st.mode==='draft'&&draftEvent){
    draftEvent.meaning=valor;draftEvent.changed=true;const ta=elId('meaning') as HTMLTextAreaElement|null;if(ta){ta.value=valor;ta.classList.toggle('filled',!!valor);}
    closeSheet();setFlash('Lembrança atualizada.');updateWriteDynamic();return;
  }
  const e=repo.get(st.eventId);if(!e){sheetAlert('O evento não está mais disponível.');return;}
  const body=cleanEventoBody({...e.body,titulo:e.body.titulo,texto:e.body.texto,significado:valor});
  try{
    const res=await performChanges([{id:e.id,kind:'evento',expectedRevision:e.revision,body}],{where:'sheet'});
    if(!res||res.canceled)return;
    closeSheet();setFlash(res.pending?'Significado guardado neste aparelho; aguardando confirmação.':'Lembrança atualizada.',res.pending?null:res.receipt?.operationId||null);render();
  }catch(e2){presentError(e2,'sheet');}
}
function openPerspectiveSheet(mode:'draft'|'event',eventId:string){
  const current=mode==='draft'?(draftEvent?.perspective||''):(repo.get(eventId)?.body?.perspectiva||'');
  const opts:Record<string,string>={'':'Sem classificação',...PERSPECTIVAS};
  if(current&&!opts[current])opts[current]=current;
  sheetState={type:'perspective',mode,eventId};
  openSheet('Como você conta esta cena?',comboboxHtml('perspectivaSel','Perspectiva',opts,current)+'<div id="rec-err" role="alert" class="rec-alert"></div><div class="actions">'+btn('sheet-cancel','Cancelar')+primaryBtn('perspective-save','Salvar','yes')+'</div>');
}
async function savePerspectiveSheet(){
  if(sheetState?.type!=='perspective')return;
  const st=sheetState,valor=valOf('perspectivaSel');
  if(st.mode==='draft'&&draftEvent){
    draftEvent.perspective=valor;draftEvent.changed=true;closeSheet();setFlash('Perspectiva salva.');updateWriteDynamic();return;
  }
  const e=repo.get(st.eventId);if(!e)return;
  const body=cleanEventoBody({titulo:e.body.titulo,texto:e.body.texto,significado:e.body.significado,perspectiva:valor,fontes:e.body.fontes});
  try{
    const res=await performChanges([{id:e.id,kind:'evento',expectedRevision:e.revision,body}],{where:'sheet'});
    if(!res||res.canceled)return;
    closeSheet();setFlash(res.pending?'Perspectiva guardada neste aparelho; aguardando confirmação.':'Perspectiva salva.',res.pending?null:res.receipt?.operationId||null);render();
  }catch(e2){presentError(e2,'sheet');}
}

function fichaGroupUsageHtml(groups:{ficha:{id:string;body:FichaBody};usos:{action:string;texto:string;detalhe:string}[]}[]){
  return groups.map(g=>'<article class="ref14">'+
    '<button type="button" class="listrow itemFicha" data-rec="ref:'+g.ficha.id+'">'+(g.ficha.body.tipo?'<span class="pic camada">'+svg('group')+'</span>':picIcon(g.ficha.body.eixo))+'<span class="text"><span>'+esc(g.ficha.body.nome)+'</span>'+(g.ficha.body.tipo?'<span class="seloTipo">Tipo</span>':'')+'<small>'+esc([g.ficha.body.classe?capitalize(g.ficha.body.classe):'',g.ficha.body.pista||''].filter(Boolean).join(' · '))+'</small></span>'+svg('go')+'</button>'+
    g.usos.map(u=>'<button type="button" class="uso14" data-rec="'+u.action+'"><span>'+esc(u.texto)+(u.detalhe?'<small>'+esc(u.detalhe)+'</small>':'')+'</span>'+svg('pen')+'</button>').join('')+
    '</article>').join('');
}
function draftUsageGroups(){
  const d=draftEvent;if(!d)return [];
  const map=new Map<string,{ficha:{id:string;body:FichaBody};usos:{action:string;texto:string;detalhe:string}[]}>();
  for(const m of d.marks){
    if(m.deleted||m.review||!m.alvos.length)continue;
    const span=m.l>=0&&m.r>m.l?d.text.slice(m.l,m.r):'';
    for(const a of m.alvos){
      const body=fichaBodyById(a.id);if(!body)continue;
      if(!map.has(a.id))map.set(a.id,{ficha:{id:a.id,body},usos:[]});
      const detalhe=[roleLabel(a.papel),prefSummary(a),a.obra?fichaBodyById(a.obra)?.nome:'',a.pontoDeVista].filter(Boolean).join(' · ');
      const action=markAxisOf(m)==='quando'?'draft-quando:'+m.id:'draft-mark:'+m.id;
      map.get(a.id)!.usos.push({action,texto:span?'“'+span+'”':'Cena inteira',detalhe});
    }
  }
  return [...map.values()];
}
function openDraftRefsSheet(){
  const d=draftEvent;if(!d)return;
  const groups=draftUsageGroups();
  const pend=d.marks.filter(m=>!m.deleted&&m.review);
  const pendHtml=pend.length?'<h3>A conferir</h3>'+stackHtml(pend.map(m=>rowHtml('draft-mark:'+m.id,m.was||shortText(d.text.slice(Math.max(0,0),0),20)||'Trecho alterado',markAxisOf(m)==='quando'?'Rever ocasião':'Rever trecho',AXIS_ICON[markAxisOf(m)],'warning','pen')).join('')):'';
  const duvidas=d.marks.filter(m=>!m.deleted&&!m.review&&m.modo==='duvida');
  const duvidasHtml=duvidas.length?'<h3>Em dúvida</h3>'+stackHtml(duvidas.map(m=>rowHtml('draft-mark:'+m.id,shortText(d.text.slice(m.l,m.r)||'Cena inteira',40),m.alvos.map(a=>fichaBodyById(a.id)?.nome||'').filter(Boolean).join(' ou '),AXIS_ICON[markAxisOf(m)],'','pen')).join('')):'';
  openSheet('Marcações e referências',(groups.length?fichaGroupUsageHtml(groups):'<p class="rec-muted">Nenhuma marcação neste rascunho.</p>')+pendHtml+duvidasHtml+'<div class="actions">'+btn('sheet-cancel','Voltar')+'</div>');
}
function eventUsageGroups(eventId:string){
  const text=String(repo.get(eventId)?.body?.texto||'');
  const map=new Map<string,{ficha:{id:string;body:FichaBody};usos:{action:string;texto:string;detalhe:string}[]}>();
  for(const me of marksOfEvent(eventId)){
    const b=me.body as MarcaBody;const sp=spanDeRecorte(text,b.recorte);
    for(const a of b.alvos){
      const body=fichaBodyById(a.id);if(!body)continue;
      if(!map.has(a.id))map.set(a.id,{ficha:{id:a.id,body},usos:[]});
      const detalhe=[roleLabel(a.papel),prefSummary(a),a.obra?fichaBodyById(a.obra)?.nome:'',a.pontoDeVista].filter(Boolean).join(' · ');
      map.get(a.id)!.usos.push({action:axisOfFicha(a.id)==='quando'?'mark:'+me.id:'mark:'+me.id,texto:sp?'“'+text.slice(sp.l,sp.r)+'”':'Cena inteira',detalhe});
    }
  }
  return [...map.values()];
}
function openEventRefsSheet(eventId:string){
  const marks=marksOfEvent(eventId);
  const groups=eventUsageGroups(eventId);
  const duvidas=marks.filter(m=>(m.body as MarcaBody).modo==='duvida');
  const duvHtml=duvidas.length?'<h3>A confirmar</h3>'+stackHtml(duvidas.map(m=>{const b=m.body as MarcaBody;const sp=spanDeRecorte(String(repo.get(eventId)?.body?.texto||''),b.recorte);return rowHtml('mark:'+m.id,sp?String(repo.get(eventId)?.body?.texto||'').slice(sp.l,sp.r):'Cena inteira',b.alvos.map(a=>fichaBodyById(a.id)?.nome||'?').join(' ou '),AXIS_ICON[axisOfFicha(b.alvos[0]?.id||'')],'warning','pen');}).join('')):'';
  openSheet('Marcações e referências',(groups.length?fichaGroupUsageHtml(groups):'<p class="rec-muted">Nenhuma marcação neste evento.</p>')+duvHtml+'<div class="actions">'+btn('sheet-cancel','Voltar')+'</div>');
}
function openPeekSheet(eventId:string){
  const e=repo.get(eventId);if(!e||e.kind!=='evento')return;
  const rel=neighborsOfEvent(eventId).find(n=>n.event.id===eventId);
  openSheet(e.body?.titulo||'Evento',passageHtml(e.body?.texto||'',marksOfEvent(eventId),false)+
    (rel?'<small>'+esc([...rel.direct.map(d=>d.label),...rel.common].join(' · '))+'</small>':'')+
    '<div class="actions">'+btn('sheet-cancel','Voltar','ghost','back')+btn('event:'+eventId,'Abrir evento','primary','go')+'</div>');
}
function relatedListHtml(items:{event:Entry;direct:{link:Entry;label:string;incoming:boolean}[];common:{text:string;link:Entry}[]}[],query=''){
  const q=norm(query);
  const ok=(n:any)=>!q||norm([n.event.body?.titulo,n.event.body?.texto,...n.direct.map((d:any)=>d.label),...n.common.map((c:any)=>c.text)].join(' ')).includes(q);
  const grupo=(t:string,arr:any[])=>arr.length?'<section class="bloco14"><h3>'+t+'</h3><div class="stack">'+arr.map(n=>{
    const motivos=[...n.direct.map((d:any)=>d.label),...n.common.map((c:any)=>c.text)].join('\n');
    const row=rowHtml((screen.v==='write'?'peek:':'event:')+n.event.id,n.event.body?.titulo||'Evento',motivos,'link','porQue');
    return n.direct.length===1&&n.direct[0].link?('<div class="pair">'+row+icoBtn('edit-link:'+n.direct[0].link.id,'pen','Editar ligação com '+(n.event.body?.titulo||'evento'))+'</div>'):row;
  }).join('')+'</div></section>':'';
  const diretos=items.filter(n=>n.direct.length).filter(ok),comum=items.filter(n=>!n.direct.length).filter(ok);
  const html=grupo('Ligações diretas',diretos)+grupo('Referências em comum',comum);
  return html||'<p class="rec-muted">'+(q?'Nenhum resultado.':'Nenhum evento relacionado.')+'</p>';
}
function openEventRelatedSheet(eventId:string){
  const base=neighborsOfEvent(eventId).map(n=>({event:n.event,direct:n.direct,common:n.common.map(c=>({text:c,link:null as any}))}));
  sheetState={type:'related',eventId,base};
  openSheet('Eventos relacionados',(base.length>10?inputHtml('relSearch','Buscar evento ou referência','','Digite para filtrar'):'')+'<div id="rec-related-list">'+relatedListHtml(base)+'</div><div class="actions">'+btn('sheet-cancel','Voltar')+'</div>');
}
function openDraftRelatedSheet(){
  if(!draftEvent)return;
  const base=draftNeighbors(draftEvent).map(n=>({event:n.event,direct:n.direct.map(d=>({link:null as any,label:d.label,incoming:false})),common:n.common.map(c=>({text:c,link:null as any}))}));
  sheetState={type:'related',base};
  openSheet('Eventos relacionados',(base.length>10?inputHtml('relSearch','Buscar evento ou referência','','Digite para filtrar'):'')+'<div id="rec-related-list">'+relatedListHtml(base)+'</div><div class="actions">'+btn('sheet-cancel','Voltar')+'</div>');
}
function openHintsSheet(axis:Axis){
  const isDraft=screen.v==='write'&&draftEvent;
  const eventId=isDraft?(draftEvent!.id||draftEvent!.newId):(screen.v==='event'?(screen as any).id:'');
  const anchors=isDraft?draftRefsMap(draftEvent!):(repo.get(eventId)?eventRefsMap(repo.get(eventId)!):new Map());
  const opts=contextOptions(axis,anchors,eventId);
  openSheet('Sugestões · '+AXIS_NAME[axis],(opts.length?stackHtml(opts.map(o=>rowHtml('suggest:'+axis+':'+o.id,o.body.nome,[capitalize(o.body.classe||''),o.body.pista||'',o.ev.body?.titulo||''].filter(Boolean).join(' · '),AXIS_ICON[axis])).join('')):'<p class="rec-muted">Nenhuma sugestão.</p>')+
    '<div class="actions">'+actionBtn('hint-skip:'+axis,'Ocultar sugestões de '+AXIS_NAME[axis])+btn('sheet-cancel','Voltar')+'</div>');
}
function suggestFichaPick(axis:Axis,id:string){
  const body=fichaBodyById(id);if(!body)return;
  if(screen.v==='write'&&draftEvent){
    const d=draftEvent;const span=findUniqueWordSpan(d.text,body.nome,axis,d.marks);
    const s:MarkSession={mode:'draft',eventId:d.id||d.newId,text:d.text,axis,pos:span,alvos:[{alvoId:uuid(),id,papel:roleDefaultFor(axis,body,d.text,span)}],newFichas:[],fichaEdits:new Map(),fichaOriginals:new Map(),modo:'conjunto',adding:false,search:'',wordsOpen:!span,firstWord:null,prefOpen:new Set(),scroll:0};
    openMarkSheet(s);return;
  }
  if(screen.v==='event'){
    const eventId=(screen as any).id,e=repo.get(eventId);if(!e)return;
    const text=String(e.body?.texto||'');
    const re=new RegExp('(?<![\\p{L}\\p{N}])'+escapeRx(body.nome)+'(?![\\p{L}\\p{N}])','giu');
    const hits:[number,number][]=[];
    for(const m of text.matchAll(re)){const l=m.index??0,r=l+m[0].length;if(marksOfEvent(eventId).some(me=>{const b=me.body as MarcaBody;const sp=spanDeRecorte(text,b.recorte);return sp&&sp.l<r&&sp.r>l;}))continue;hits.push([l,r]);}
    const pos=hits.length===1?{l:hits[0][0],r:hits[0][1]}:null;
    const s:MarkSession={mode:'event',eventId,text,axis,pos,alvos:[{alvoId:uuid(),id,papel:roleDefaultFor(axis,body,text,pos)}],newFichas:[],fichaEdits:new Map(),fichaOriginals:new Map(),modo:'conjunto',adding:false,search:'',wordsOpen:!pos,firstWord:null,prefOpen:new Set(),scroll:0};
    openMarkSheet(s);
  }
}

type LinkEditState={deId:string;linkId?:string;paraId:string;rel:string;escopo:string;estado:string;qualificador:string;autor:string;fonte:string;search:string;targetKind:'event'|'ref'|'any';draft:boolean;title:string};
const LINK_VERBS:Record<string,[string,string][]>={
  event:[['parte','Faz parte de'],['antes','Aconteceu antes de'],['depois','Aconteceu depois de'],['lembrei','Lembrei a partir de'],['evoca','Evoca'],['relacionado','Outra relação']],
  ref:[['subtipo','É um tipo de'],['exemplar','É um exemplar de'],['dentro','Fica em / Dentro de'],['parte','Faz parte de'],['evoca','Evoca'],['relacionado','Outra relação']]
};
function linkSubjectName(id:string){const f=fichaBodyById(id);return f?.nome||repo.get(id)?.body?.titulo||'Registro';}
function openLinkEditor(opts:{deId:string;linkId?:string;paraId?:string;rel?:string;title?:string;targetKind?:'event'|'ref'|'any';draft?:boolean}){
  let link:Entry|null=null,deId=opts.deId,paraId=opts.paraId||'',rel=opts.rel||'',escopo='',estado='',qualificador='',autor='',fonte='';
  if(opts.linkId){
    link=repo.get(opts.linkId);
    if(!link||link.kind!=='ligacao'){pageAlert('Esta ligação não está disponível.');return;}
    const b=link.body as LigacaoBody;
    deId=b.de;paraId=b.para;rel=b.rel;escopo=b.escopo||'';estado=b.estado||'';qualificador=b.qualificador||'';autor=b.autor||'';fonte=b.fonte||'';
  }
  const deAxis=fichaBodyById(deId)?.eixo;
  let targetKind=opts.targetKind||(link?'any':(isEventId(deId)?'event':deAxis?'ref':'any'));
  const draft=!!opts.draft&&!link;
  const title=opts.title||(link?'Editar ligação':targetKind==='event'?'Ligar a outro evento':deAxis?'Relacionar fichas':'Relacionar');
  const state:LinkEditState={deId,linkId:opts.linkId,paraId,rel,escopo,estado,qualificador,autor,fonte,search:'',targetKind,draft,title};
  sheetState={type:'link',state};
  const needed:Kind[]=targetKind==='event'?['evento']:targetKind==='ref'?['ficha']:['evento','ficha'];
  const missing=needed.filter(k=>!repo.loaded.has(k));
  renderLinkEditor();
  if(missing.length)void repo.ensureKinds(missing).then(()=>{if(sheetState?.type==='link'){takeLinkFields();renderLinkEditor();}}).catch(()=>{});
}
function takeLinkFields(){
  if(sheetState?.type!=='link')return;
  const st=sheetState.state as LinkEditState;
  const g=(id:string)=>{const e=elId(id) as HTMLInputElement|null;return e?e.value:'';};
  if(elId('linkRel'))st.rel=g('linkRel');
  if(elId('linkSearch'))st.search=g('linkSearch');
  if(elId('linkEscopo'))st.escopo=(elId('linkEscopo') as HTMLButtonElement).value;
  for(const k of ['estado','qualificador','autor','fonte'] as (keyof LinkEditState)[]){
    const e=elId('link-'+k) as HTMLInputElement|null;if(e)(st as any)[k]=e.value;
  }
}
function linkCandidates(st:LinkEditState){
  const pool:Entry[]=[];
  if(st.targetKind!=='ref')pool.push(...repo.byKind('evento'));
  if(st.targetKind!=='event')pool.push(...repo.byKind('ficha'));
  const q=norm(st.search);
  return pool.filter(e=>e.id!==st.deId).filter(e=>{
    if(!q)return true;
    const b=e.body||{};
    return norm([b.titulo,b.texto,b.nome,b.pista,b.classe,...(b.nomes||[])].join(' ')).includes(q);
  }).slice(0,40);
}
function linkTargetsHtml(st:LinkEditState){
  const list=linkCandidates(st);
  return list.length?stackHtml(list.map(e=>{
    const isEv=e.kind==='evento';
    const sub=isEv?shortText(e.body?.texto||'',55):[capitalize(e.body?.classe||''),...(e.body?.nomes||[]).slice(0,1)].filter(Boolean).join(' · ');
    return rowHtml('link-pick:'+e.id,isEv?(e.body?.titulo||'Evento'):(e.body?.nome||'Ficha'),sub,isEv?'scene':(e.body?.tipo?'group':AXIS_ICON[(e.body?.eixo as Axis)||'oque']));
  }).join('')):'<p class="rec-muted">Nenhum destino encontrado.</p>';
}
function renderLinkEditor(){
  if(sheetState?.type!=='link')return;
  const st=sheetState.state as LinkEditState;
  const subject=linkSubjectName(st.deId);
  const verbs=(st.targetKind==='event'?LINK_VERBS.event:st.deId&&fichaBodyById(st.deId)?LINK_VERBS.ref:LINK_VERBS.event);
  const verbButtons=verbs.map(([k,label])=>'<button type="button" class="tiny" data-rec="link-verb:'+k+'">'+esc(label)+'</button>').join('');
  const escopoOpts:Record<string,string>={'':'Sem escopo'};
  for(const ev of repo.byKind('evento'))if(ev.id!==st.deId)escopoOpts[ev.id]='Evento · '+(ev.body?.titulo||'');
  for(const f of repo.byKind('ficha'))if(f.id!==st.deId)escopoOpts[f.id]='Ficha · '+(f.body?.nome||'');
  if(st.escopo&&!escopoOpts[st.escopo])escopoOpts[st.escopo]=linkSubjectName(st.escopo);
  const chosen=st.paraId?repo.get(st.paraId)||fichaEntryById(st.paraId):null;
  const chosenName=chosen?linkSubjectName(st.paraId):'';
  const bodyHtml='<div class="scope">De: '+esc(subject)+'</div>'+
    (chosen?'<div class="scope">Para: '+esc(chosenName)+' <button type="button" class="ghost" data-rec="link-clear-target">Trocar</button></div>':'')+
    '<label for="linkRel">Relação</label><input id="linkRel" value="'+esc(st.rel)+'" placeholder="Use suas palavras" autocomplete="off">'+
    '<div class="chips rec-verbs">'+verbButtons+'</div>'+
    '<label for="linkSearch">Buscar '+(st.targetKind==='event'?'evento':'destino')+'</label><input type="search" id="linkSearch" value="'+esc(st.search)+'" placeholder="Nome ou trecho" autocomplete="off">'+
    '<div id="linkTargets" class="rec-targets">'+linkTargetsHtml(st)+'</div>'+
    '<details class="rec-link-extra"><summary>Mais detalhes</summary>'+
    comboboxHtml('linkEscopo','Escopo (opcional)',escopoOpts,st.escopo)+
    inputHtml('link-estado','Estado (opcional)',st.estado,'Ex. afirmado, hipótese')+
    inputHtml('link-qualificador','Qualificador (opcional)',st.qualificador,'Ex. na leitura')+
    inputHtml('link-autor','Autor da afirmação (opcional)',st.autor,'Ex. Narrador')+
    inputHtml('link-fonte','Fonte (opcional)',st.fonte,'Ex. Minha avó contou')+
    '</details>'+
    '<div id="rec-err" role="alert" class="rec-alert"></div>'+
    '<div class="actions">'+(st.linkId?dangerBtn('link-delete','Excluir'):'')+btn('sheet-cancel','Cancelar')+primaryBtn('link-save',st.linkId?'Salvar ligação':'Salvar ligação','yes')+'</div>';
  dialogEl.innerHTML='<div class="sheettop"><h2 id="rec-sheet-title" tabindex="-1">'+esc(st.title)+'</h2>'+icoBtn('sheet-close','close','Fechar')+'</div><div class="sheetbody">'+bodyHtml+'</div>';
  if(!dialogEl.open)dialogEl.showModal();
}
function linkCycleCheck(deId:string,paraId:string,rel:string){
  const k=norm(rel);
  let group:string[]=[];
  if(isTypeRel(k))group=TIPO_RELS.map(norm);
  else if(['parte','dentro','fica em','faz parte de'].includes(k))group=['parte','dentro','fica em','faz parte de'];
  else if(k==='antes'||k==='depois')group=['antes','depois'];
  else return false;
  const seen=new Set<string>(),fila=[paraId];
  while(fila.length){
    const cur=fila.pop()!;if(cur===deId)return true;if(seen.has(cur))continue;seen.add(cur);
    for(const l of linksFrom(cur))if(group.includes(norm(l.body?.rel||'')))fila.push(l.body.para);
  }
  return false;
}
async function saveLinkEditor(){
  if(sheetState?.type!=='link')return;
  takeLinkFields();
  const st=sheetState.state as LinkEditState;
  if(!st.paraId){sheetAlert('Escolha o destino da relação.');return;}
  if(st.paraId===st.deId){sheetAlert('Uma relação não pode apontar para o próprio registro.');return;}
  if(!st.rel.trim()){sheetAlert('Escreva a relação.');return;}
  if(linkCycleCheck(st.deId,st.paraId,st.rel)){sheetAlert('Essa relação formaria um ciclo. Escolha outro destino ou relação.');return;}
  const dup=repo.byKind('ligacao').find(l=>l.id!==st.linkId&&l.body?.de===st.deId&&l.body?.para===st.paraId&&sameText(l.body?.rel,st.rel));
  if(dup){sheetAlert('Essa relação já existe.');return;}
  const body=cleanLigacaoBody({de:st.deId,para:st.paraId,rel:st.rel,escopo:st.escopo||undefined,estado:st.estado||undefined,qualificador:st.qualificador||undefined,autor:st.autor||undefined,fonte:st.fonte||undefined});
  if(st.draft&&draftEvent){
    draftEvent.links.push({id:uuid(),para:body.para,rel:body.rel,escopo:body.escopo,estado:body.estado,qualificador:body.qualificador,autor:body.autor,fonte:body.fonte});
    draftEvent.changed=true;closeSheet();setFlash('Ligação no rascunho.');updateWriteDynamic();return;
  }
  try{
    if(st.linkId){
      const e=repo.get(st.linkId);if(!e){sheetAlert('Esta ligação não está mais disponível.');return;}
      const res=await performChanges([{id:e.id,kind:'ligacao',expectedRevision:e.revision,body}],{where:'sheet'});
      if(!res||res.canceled)return;
      closeSheet();setFlash(res.pending?'Ligação guardada neste aparelho; aguardando confirmação.':'Ligação salva.',res.pending?null:res.receipt?.operationId||null);render();
    }else{
      const res=await performChanges([{id:uuid(),kind:'ligacao',expectedRevision:0,body}],{where:'sheet'});
      if(!res||res.canceled)return;
      closeSheet();setFlash(res.pending?'Ligação guardada neste aparelho; aguardando confirmação.':'Ligação salva.',res.pending?null:res.receipt?.operationId||null);render();
    }
  }catch(e){presentError(e,'sheet');}
}
async function deleteLinkEditor(){
  if(sheetState?.type!=='link')return;
  const st=sheetState.state as LinkEditState;if(!st.linkId)return;
  const e=repo.get(st.linkId);if(!e)return;
  await confirmDeleteEntry(e,'Excluir esta ligação?','O que os dois registros têm em comum continua disponível nas fichas e nos eventos.');
}
function openEventLinkMenu(eventId:string,mode:'draft'|'event'){
  const subject=linkSubjectName(eventId);
  const rows:[string,string,string,string][]=[
    ['parte','Faz parte de…','Escolher o evento maior','part'],
    ['antes','Aconteceu antes de…','Escolher o evento seguinte','clock'],
    ['depois','Aconteceu depois de…','Escolher o evento anterior','clock'],
    ['lembrei','Lembrei a partir de…','Ligar a uma lembrança anterior','link'],
    ['outra','Outra relação','Escrever e escolher o destino','link']
  ];
  openSheet('Ligar evento',noticeHtml(subject)+stackHtml(rows.map(([rel,label,sub,ic])=>rowHtml('event-link-rel:'+mode+':'+rel+':'+eventId,label,sub,ic)).join(''))+'<div class="actions">'+btn('sheet-cancel','Cancelar')+'</div>');
}
function linkVerbSet(rel:string){
  const input=elId('linkRel') as HTMLInputElement|null;
  if(input){input.value=rel;input.focus({preventScroll:true});}
  if(sheetState?.type==='link')(sheetState.state as LinkEditState).rel=rel;
}

let historyLoading=new Set<string>();
function storyVersions(f:Entry){
  const id=f.id;
  const versoes=(historyCache.get(id)||[]).filter(v=>v.revision!==f.revision);
  const versoesHtml=versoes.length?'<details class="rec-versions"><summary>Versões anteriores ('+versoes.length+')</summary>'+stackHtml(versoes.map(v=>rowHtml('relato-ver:'+id+':'+v.revision,'Versão '+v.revision,shortText(v.body?.texto||'',62),'page')).join(''))+(repo.earlier.has(id)?btn('older-relato:'+id,'Versões mais antigas'):'')+'</details>':(historyLoading.has(id)?'<small>Carregando versões…</small>':'');
  return versoesHtml;
}
function ensureRelatoHistory(id:string,more=false){
  if((!more&&historyCache.has(id))||historyLoading.has(id))return;
  const owner=repo,initial=owner.get(id);
  const previous=more?historyCache.get(id)??[]:[];
  historyLoading.add(id);
  owner.history(id,more).then(items=>{
    if(disposed||repo!==owner||!initial||owner.get(id)?.revision!==initial.revision)return;
    historyLoading.delete(id);
    historyCache.set(id,[...previous,...items]);
    if(screen.v!=='relato'||screen.id!==id)return;
    const target=elId('rec-versions');if(!target)return;
    target.innerHTML=storyVersions(initial);
    if(more){
      target.querySelector('details')?.setAttribute('open','');
      target.querySelector<HTMLButtonElement>('button[data-rec="relato-ver:'+id+':'+items[0]?.revision+'"]')?.focus();
    }
  }).catch(e=>{
    if(owner===repo&&!disposed&&screen.v==='relato'&&screen.id===id)pageAlert(conflictMessage(e));
  }).finally(()=>{if(owner===repo)historyLoading.delete(id);});
}
function fonteEventos(relatoId:string){
  return repo.byKind('evento').filter(e=>(e.body?.fontes||[]).some((f:any)=>f.relato===relatoId));
}
function calcularParagrafosRelato(f:Entry){
  const text=String(f.body?.texto||'');
  const usadosAtuais=new Set<string>(),antigos=new Map<string,number>();
  for(const ev of fonteEventos(f.id))for(const fonte of (ev.body?.fontes||[])){
    if(fonte.relato!==f.id)continue;
    if(fonte.revision===f.revision)usadosAtuais.add(fonte.de+'-'+fonte.ate);
    else antigos.set(fonte.trecho,(antigos.get(fonte.trecho)||0)+1);
  }
  const out:{trecho:string;de:number;ate:number;repetido:boolean}[]=[];
  for(const m of text.matchAll(/[^\r\n]+/g)){
    const raw=m[0],trecho=raw.trim();if(!trecho)continue;
    const from=(m.index??0)+raw.indexOf(trecho),to=from+trecho.length;
    const de=u16ToCp(text,from),ate=u16ToCp(text,to);
    if(usadosAtuais.has(de+'-'+ate))continue;
    const n=antigos.get(trecho)||0;if(n)antigos.set(trecho,n-1);
    out.push({trecho,de,ate,repetido:n>0});
  }
  return out;
}
function relatoScreenHtml(id:string){
  const f=repo.get(id);if(!f||f.kind!=='relato')return '<h1 tabindex="-1">Relato</h1><p class="rec-muted">Este relato não está mais disponível.</p><div id="rec-page-alert" class="rec-alert" role="alert"></div>';
  ensureRelatoHistory(id);
  const text=String(f.body?.texto||'');
  const eventos=fonteEventos(id);
  const title='<div class="titulo14"><h1 tabindex="-1">'+esc(f.body?.titulo||'Relato')+'</h1>'+icoBtn('edit-relato:'+id,'pen','Editar relato')+icoBtn('delete-relato:'+id,'trash','Excluir relato')+'</div>';
  const eventosHtml=eventos.length?'<h3>Eventos deste relato · '+eventos.length+'</h3>'+stackHtml(eventos.map(ev=>{
    const fs=(ev.body?.fontes||[]).filter((x:any)=>x.relato===id);
    const versao=fs.length&&fs.some((x:any)=>x.revision!==f.revision)?'Versão '+unique(fs.map((x:any)=>x.revision)).join(', ')+' · ':'';
    return rowHtml('event:'+ev.id,ev.body?.titulo||'Evento',versao+(ev.body?.titulo===ev.body?.texto?'':shortText(ev.body?.texto||'',90)),'scene');
  }).join('')):'';
  return title+'<article class="original15" tabindex="0">'+esc(text)+'</article>'+
    (text.length>550?actionBtn('relato-full:'+id,'Ler na íntegra','book'):'')+
    primaryBtn('separate-relato:'+id,eventos.length?'Escolher outros trechos':'Separar em eventos','list')+
    notesAction(id)+eventosHtml+'<div id="rec-versions">'+storyVersions(f)+'</div>'+
    '<div id="rec-page-alert" class="rec-alert" role="alert"></div>';
}
function redacaoScreenHtml(){
  if(!relDraft)relDraft={title:'',text:'',dirty:false};
  const d=relDraft;
  return '<h1 class="rec-page-title" tabindex="-1">'+esc(d.destino?'Editar relato':'Novo relato')+'</h1>'+
    '<label for="nomeTexto15">Título</label><input id="nomeTexto15" maxlength="240" value="'+esc(d.title)+'" autocomplete="off" placeholder="Opcional">'+
    '<label for="texto15">Relato</label><textarea id="texto15" rows="12" maxlength="1000000" placeholder="Escreva ou cole o texto aqui.">'+esc(d.text)+'</textarea>'+
    primaryBtn('save-relato',d.destino?'Salvar alterações':'Salvar relato','yes')+
    '<div id="rec-page-alert" class="rec-alert" role="alert"></div>';
}
function readRelatoInputs(){
  if(!relDraft)return;
  const title=elId('nomeTexto15') as HTMLInputElement|null,text=elId('texto15') as HTMLTextAreaElement|null;
  if(title&&title.value!==relDraft.title){relDraft.title=title.value;relDraft.dirty=true;}
  if(text&&text.value!==relDraft.text){relDraft.text=text.value;relDraft.dirty=true;}
}
async function persistRelatoDraft(){
  const d=relDraft;if(!d)return;
  readRelatoInputs();
  if(!d.dirty&&!d.rascunhoId)return;
  if(!d.rascunhoId&&!d.title.trim()&&!d.text.trim()&&!d.destino)return;
  if(!d.dirty&&d.rascunhoId)return;
  const body=cleanRascunhoBody({titulo:d.title,texto:d.text,classe:'relato',destino:d.destino,base:d.destino?d.base:undefined});
  await storeDraft(d,body);
  d.dirty=false;
}
async function startNewRelato(){
  if(relDraft&&relDraft.dirty)await persistRelatoDraft();
  relDraft={title:'',text:'',dirty:false};
  jump({v:'redacao'});
}
async function openRelatoEdit(id:string){
  try{await repo.ensureKind('rascunho');}catch{}
  const rasc=repo.byKind('rascunho').find(r=>r.body?.classe==='relato'&&r.body?.destino===id);
  if(rasc){
    openRelatoDraftEntry(rasc);return;
  }
  if(screen.v==='redacao'&&relDraft?.dirty&&relDraft.destino!==id)await persistRelatoDraft();
  const f=repo.get(id);
  if(!f||f.kind!=='relato'){
    try{const fetched=await currentOpts.api('repertoire_get',{profileId:currentOpts.profileId,id});if(fetched?.kind==='relato')repo.put(fetched);}catch(e){presentError(e,'page');}
  }
  const rel=repo.get(id);if(!rel||rel.kind!=='relato'){pageAlert('Este relato não está mais disponível.');return;}
  relDraft={destino:id,base:rel.revision,title:rel.body?.titulo||'',text:rel.body?.texto||'',dirty:false};
  jump({v:'redacao'});
}
function openRelatoDraftEntry(r:Entry){
  const b=r.body as RascunhoBody;
  relDraft={rascunhoId:r.id,rascunhoRevision:r.revision,destino:b.destino||undefined,base:b.base,title:b.titulo||'',text:b.texto||'',dirty:false};
  jump({v:'redacao'});
}
async function saveRelatoDraft(){
  const d=relDraft;if(!d)return;
  readRelatoInputs();
  if(!d.text.trim()){pageAlert('Escreva ou cole um relato.');(elId('texto15') as HTMLTextAreaElement|null)?.focus();return;}
  const firstLine=d.text.trim().split(/\r?\n/).map(x=>x.trim()).find(Boolean)||d.text.trim();
  const title=d.title.trim()||shortText(firstLine,56);
  const changes:Change[]=[];
  let savedId=d.destino||uuid();
  if(d.destino){
    const f=repo.get(d.destino);
    if(!f||f.kind!=='relato'){pageAlert('O relato original não está mais disponível.');return;}
    const currentBody=cleanRelatoBody({titulo:f.body?.titulo||'',texto:f.body?.texto||''});
    const newBody=cleanRelatoBody({titulo:title,texto:d.text});
    if(JSON.stringify(currentBody)!==JSON.stringify(newBody))changes.push({id:d.destino,kind:'relato',expectedRevision:d.base??f.revision,body:newBody});
  }else{
    changes.push({id:savedId,kind:'relato',expectedRevision:0,body:cleanRelatoBody({titulo:title,texto:d.text})});
  }
  if(d.rascunhoId)changes.push({id:d.rascunhoId,kind:'rascunho',expectedRevision:d.rascunhoRevision??repo.get(d.rascunhoId)?.revision??1,body:null});
  if(!changes.length){relDraft=null;screen={v:'relato',id:savedId};render();return;}
  const res=await performChanges(changes,{where:'page'});
  if(!res||res.canceled)return;
  historyCache.delete(savedId);
  if(relDraft?.rascunhoId){repo.updateCache(changes);}
  setFlash(res.pending?'Relato guardado neste aparelho; aguardando confirmação.':'Relato salvo.',res.pending?null:res.receipt?.operationId||null);
  relDraft=null;
  screen={v:'relato',id:savedId};render();
}
async function discardRelatoDraft(){
  const d=relDraft;if(!d)return;
  if(d.rascunhoId&&repo.get(d.rascunhoId)){
    await confirmDeleteEntry(repo.get(d.rascunhoId)!,'Descartar rascunho?',d.destino?'A versão salva será preservada.':'Este texto ainda não foi salvo como relato.',()=>{
      relDraft=null;if(screen.v==='redacao'){screen={v:'list',tab:'relatos'};render();}else render();
    });
    return;
  }
  const ok=await askSheet('Descartar rascunho?','<p>'+(d.destino?'A versão salva será preservada.':'Este texto ainda não foi salvo como relato.')+'</p>','Descartar',true);
  if(!ok){closeSheet();return;}
  relDraft=null;
  if(screen.v==='redacao'){screen={v:'list',tab:'relatos'};render();}else render();
}
async function deleteRelatoEntry(id:string){
  const f=repo.get(id);if(!f||f.kind!=='relato')return;
  const n=fonteEventos(id).length;
  const editando=!!repo.byKind('rascunho').find(r=>r.id===id||r.body?.destino===id&&r.body?.classe==='relato');
  const intro='Excluir “'+shortText(f.body?.titulo||'Relato',90)+'” e suas versões? '+(editando?'O rascunho em edição também será excluído. ':'')+(n?'Os eventos já criados ('+n+') e as fichas serão mantidos sem o vínculo com o relato.':'');
  await confirmDeleteEntry(f,'Excluir relato?',intro,()=>{
    historyCache.delete(id);
    if(relDraft?.destino===id)relDraft=null;
    setFlash('Relato excluído.');screen={v:'list',tab:'relatos'};render();
  });
}
function sliceRow(p:Recorte&{repetido?:boolean},i:number){
  return '<article class="preCena"><label><input type="checkbox" id="trecho16-'+i+'" '+(p.repetido?'':'checked')+'><span>'+esc(p.trecho)+(p.repetido?'<small>Já usado numa versão anterior</small>':'')+'</span></label></article>';
}
function openSeparateRelatoSheet(id:string,manual=false){
  const f=repo.get(id);if(!f||f.kind!=='relato')return;
  const opts=manual?[]:calcularParagrafosRelato(f);
  manual=manual||!opts.length;
  sheetState={type:'relato-split',id,revision:f.revision,opts,manual};
  const choice=manual
    ?'<label for="relato-fonte">Selecione no relato o trecho de uma cena</label><textarea id="relato-fonte" rows="5" readonly></textarea>'+
     actionBtn('relato-mark','Adicionar trecho','plus')
    :actionBtn('relato-manual','Escolher trechos no texto','pen');
  openSheet('Criar eventos',choice+'<div id="rec-slices" aria-live="polite">'+opts.map(sliceRow).join('')+'</div>'+
    '<div id="rec-err" role="alert" class="rec-alert"></div><div class="actions">'+btn('sheet-cancel','Cancelar')+
    primaryBtn('relato-split-confirm','Criar selecionados','yes')+'</div>');
  if(manual)(elId('relato-fonte') as HTMLTextAreaElement).value=f.body.texto;
}
// O textarea apresenta quebras CRLF como uma única unidade. As posições
// gravadas usam os pontos de código do relato salvo.
function originalOffset(text:string,offset:number){
  let i=0;
  for(let pos=0;pos<offset&&i<text.length;pos++)i+=text[i]==='\r'&&text[i+1]==='\n'?2:1;
  return i;
}
function addRelatoSlice(){
  const st=sheetState;if(st?.type!=='relato-split'||!st.manual)return;
  const f=repo.get(st.id);
  if(!f||f.revision!==st.revision){sheetAlert('O relato mudou. Reabra a versão salva.');return;}
  const area=elId('relato-fonte') as HTMLTextAreaElement;
  const text=f.body.texto as string;
  const left=originalOffset(text,area.selectionStart),right=originalOffset(text,area.selectionEnd);
  const slice=recorteDeSpan(text,left,right);
  if(!slice?.trecho.trim()||slice.trecho!==text.slice(left,right)){sheetAlert('Selecione um trecho inteiro do relato.');return;}
  const equal=(s:Recorte)=>s.de===slice.de&&s.ate===slice.ate;
  if(st.opts.some(equal)||fonteEventos(f.id).some(e=>e.body.fontes.some((s:any)=>s.relato===f.id&&s.revision===f.revision&&equal(s)))){
    sheetAlert('Este trecho já foi escolhido. Selecione outra passagem.');return;
  }
  elId('rec-err')!.textContent='';
  const index=st.opts.length;
  st.opts.push(slice);
  elId('rec-slices')!.insertAdjacentHTML('beforeend',sliceRow(slice,index));
  area.focus({preventScroll:true});
}
async function confirmSeparateRelato(){
  if(sheetState?.type!=='relato-split')return;
  const st=sheetState as any;
  const f=repo.get(st.id);if(!f||f.revision!==st.revision){sheetAlert('O relato mudou. Confira a versão salva.');return;}
  const marcados=st.opts.filter((_:any,i:number)=>(elId('trecho16-'+i) as HTMLInputElement|null)?.checked);
  if(!marcados.length){sheetAlert('Escolha ao menos um trecho.');return;}
  const changes:Change[]=marcados.map((p:any)=>{
    const titulo=shortText(p.trecho.split(/[.!?]\s/)[0]||p.trecho,60);
    return {id:uuid(),kind:'evento',expectedRevision:0,body:cleanEventoBody({titulo,texto:p.trecho,fontes:[{relato:f.id,revision:f.revision,de:p.de,ate:p.ate,trecho:p.trecho}]})};
  });
  try{
    const res=await performChanges(changes,{where:'sheet',confirmTitle:'Criar eventos do relato?',confirmIntro:'Serão criados '+changes.length+' eventos citando a versão '+f.revision+' do relato.',confirmLabel:'Criar eventos',preview:true});
    if(!res||res.canceled)return;
    closeSheet();
    setFlash(res.pending?'Eventos guardados neste aparelho; aguardando confirmação.':(changes.length===1?'Evento criado.':'Eventos criados.'),res.pending?null:res.receipt?.operationId||null);
    screen={v:'relato',id:f.id};render();
  }catch(e){presentError(e,'sheet');}
}
async function openRelatoVersion(id:string,rev:number){
  let v=historyCache.get(id)?.find(r=>r.revision===rev)||repo.get(id);
  if(!v||v.revision!==rev){
    try{v=await repo.getRevision(id,rev);}catch(e){pageAlert(conflictMessage(e));return;}
  }
  openSheet('Versão '+rev,smallHtml((v.body?.titulo||'Relato'))+'<article class="literal15">'+esc(v.body?.texto||'')+'</article><div class="actions">'+btn('sheet-cancel','Voltar')+'</div>');
}
function smallHtml(t:string){return '<small>'+esc(t)+'</small>';}
function openRelatoFull(id:string){
  const f=repo.get(id);if(!f)return;
  openSheet(f.body?.titulo||'Relato','<article class="literal15">'+esc(f.body?.texto||'')+'</article><div class="actions">'+btn('sheet-cancel','Voltar')+'</div>');
}

type PendState={ids:string[];texts:Map<string,string>;resolved:Map<string,Recorte|null|'delete'>;index:number;firstWord:{l:number;r:number}|null;selection:{l:number;r:number}|null;changes:Change[];messages:string[]};
function pendStateOf():PendState|null{return sheetState?.type==='pendency'?sheetState.state as PendState:null;}
function eventTextForPendency(eventId:string,changes:Change[]){
  const ch=changes.find(c=>c.kind==='evento'&&c.id===eventId);
  if(ch&&ch.body&&typeof ch.body.texto==='string')return ch.body.texto as string;
  return String(repo.get(eventId)?.body?.texto||'');
}
function resolvePendencies(pendencias:string[],changes:Change[]):Promise<Change[]|null>{
  return new Promise(resolve=>{
    const ids:string[]=[],messages:string[]=[],texts=new Map<string,string>();
    for(const p of pendencias||[]){
      let entry=repo.get(p);
      if(!entry){const ch=changes.find(c=>c.kind==='marca'&&c.id===p);if(ch)entry={id:p,kind:'marca',revision:1,body:ch.body};}
      if(entry&&entry.kind==='marca'&&entry.body?.evento){ids.push(p);texts.set(p,eventTextForPendency(entry.body.evento,changes));}
      else messages.push(String(p));
    }
    if(pendingSheetResolve){const old=pendingSheetResolve;pendingSheetResolve=null;old(false);}
    pendingSheetResolve=(v:any)=>{
      if(v===false||v===null||v===undefined){resolve(null);return;}
      resolve(v as Change[]);
    };
    if(!ids.length){
      openSheet('Esclarecer antes de salvar',(messages.length?stackHtml(messages.map(m=>'<p>'+esc(m)+'</p>').join('')):'<p>Não foi possível esclarecer as pendências.</p>')+'<div class="actions">'+btn('sheet-cancel','Voltar')+'</div>');
      return;
    }
    sheetState={type:'pendency',state:{ids,texts,resolved:new Map(),index:0,firstWord:null,selection:null,changes,messages} as PendState};
    renderPendSheet();
  });
}
function renderPendSheet(){
  const st=pendStateOf();if(!st)return;
  while(st.index<st.ids.length&&st.resolved.has(st.ids[st.index]))st.index++;
  if(st.index>=st.ids.length){
    const updated=applyPendencyResolutions(st);
    resolvePendingSheet(updated);closeSheet();return;
  }
  const id=st.ids[st.index];
  const entry=repo.get(id);
  const body=(entry?.body||st.changes.find(c=>c.id===id)?.body) as MarcaBody|null;
  const fichaNames=body?.alvos?.map(a=>fichaBodyById(a.id)?.nome||'ficha').join(', ')||'';
  const text=st.texts.get(id)??'';
  let i=0;
  const words=text.split(/([\p{L}\p{N}]+(?:[’'\/-][\p{L}\p{N}]+)*)/gu).map((w,j)=>{
    const l=i;i+=w.length;
    if(j%2===0)return esc(w);
    const r=i,sel=st.selection&&st.selection.l<=l&&st.selection.r>=r;
    return '<button type="button" class="word'+(sel?' picked':'')+'" data-rec="pend-word:'+l+':'+r+'">'+esc(w)+'</button>';
  }).join('');
  const selText=st.selection?text.slice(st.selection.l,st.selection.r):'';
  const bodyHtml='<p>O texto mudou e esta marcação precisa de um novo trecho.</p>'+
    '<div class="scope">'+esc(fichaNames)+(body?.modo==='duvida'?' · Em dúvida':'')+'</div>'+
    '<small>Marcação '+(st.index+1)+' de '+st.ids.length+(body?.recorte?' · Trecho anterior: “'+body.recorte.trecho+'”':'')+'</small>'+
    '<details class="rec-pend-words" open><summary>'+(selText?'“'+esc(shortText(selText,72))+'”':'Escolher trecho no texto atualizado')+'</summary><div class="words">'+words+'</div></details>'+
    '<div id="rec-err" role="alert" class="rec-alert"></div>'+
    '<div class="actions">'+dangerBtn('pend-delete','Retirar marcação')+btn('pend-none','Cena inteira')+(st.selection?primaryBtn('pend-use','Usar trecho selecionado','yes'):'')+'</div>'+
    '<div class="between"><button type="button" class="ghost" data-rec="sheet-cancel">Cancelar</button></div>';
  dialogEl.innerHTML='<div class="sheettop"><h2 id="rec-sheet-title" tabindex="-1">Confira as marcações</h2>'+icoBtn('sheet-close','close','Fechar')+'</div><div class="sheetbody">'+bodyHtml+'</div>';
  if(!dialogEl.open)dialogEl.showModal();
}
function applyPendencyResolutions(st:PendState):Change[]{
  const out=st.changes.map(c=>({...c,body:c.body===null?null:clone(c.body)}));
  for(const [id,val] of st.resolved){
    let idx=out.findIndex(c=>c.kind==='marca'&&c.id===id);
    const entry=repo.get(id);
    const oldBody=(entry?.kind==='marca'?entry.body:idx>=0?out[idx].body:null) as MarcaBody|null;
    if(!oldBody)continue;
    const rev=entry?.kind==='marca'?entry.revision:(idx>=0?out[idx].expectedRevision:1);
    if(val==='delete'){
      if(idx>=0)out[idx]={...out[idx],expectedRevision:rev,body:null};
      else out.push({id,kind:'marca',expectedRevision:rev,body:null});
    }else{
      const newBody=cleanMarcaBody({...oldBody,recorte:val});
      if(idx>=0)out[idx]={...out[idx],expectedRevision:rev,body:newBody};
      else out.push({id,kind:'marca',expectedRevision:rev,body:newBody});
    }
  }
  return out;
}
function pendWordPick(l:number,r:number){
  const st=pendStateOf();if(!st)return;
  if(st.firstWord&&st.firstWord.l!==l){st.selection={l:Math.min(l,st.firstWord.l),r:Math.max(r,st.firstWord.r)};st.firstWord=null;}
  else{st.selection={l,r};st.firstWord={l,r};}
  renderPendSheet();
}
function pendUseSelection(){
  const st=pendStateOf();if(!st||!st.selection)return;
  const id=st.ids[st.index],text=st.texts.get(id)||'';
  const rec=recorteDeSpan(text,st.selection.l,st.selection.r);
  if(!rec){sheetAlert('Escolha um trecho.');return;}
  st.resolved.set(id,rec);st.selection=null;st.firstWord=null;st.index++;renderPendSheet();
}
function pendUseNoSpan(){
  const st=pendStateOf();if(!st)return;
  st.resolved.set(st.ids[st.index],null);st.selection=null;st.firstWord=null;st.index++;renderPendSheet();
}
function pendDelete(){
  const st=pendStateOf();if(!st)return;
  st.resolved.set(st.ids[st.index],'delete');st.selection=null;st.firstWord=null;st.index++;renderPendSheet();
}

async function openSplitEventSheet(){
  const d=draftEvent;if(!d)return;
  readEventInputsFromDom();
  if(!d.title.trim()){pageAlert('Dê primeiro um título à cena que deseja guardar.');(elId('evName') as HTMLInputElement|null)?.focus();return;}
  const cut=corteFrase(d.text);
  if(cut<=0){pageAlert('Não encontrei uma quebra de frase para separar.');return;}
  const before=d.text.slice(0,cut).trimEnd(),after=d.text.slice(cut);

  const crosses=d.marks.some(m=>!m.deleted&&!m.review&&m.l>=0&&m.l<cut&&m.r>before.length);
  const selected=d.marks.filter(m=>!m.deleted&&!m.review&&m.l>=cut);
  sheetState={type:'split-event'};
  openSheet('Separar em duas cenas','<h3>Fica neste evento</h3>'+noticeHtml(before)+'<h3>Vai para um novo rascunho</h3>'+noticeHtml(after)+
    (crosses?'<small>Uma marcação cruza a divisão. Ajuste o trecho primeiro.</small>':'<small>Notas e ligações sem trecho ficam no primeiro evento.'+(selected.length?' '+selected.length+' marcação(ões) acompanham o novo rascunho.':'')+'</small>')+
    '<div class="actions">'+btn('sheet-cancel','Manter o parágrafo inteiro')+(crosses?'':primaryBtn('split-confirm','Salvar a primeira e continuar','yes'))+'</div>');
}
async function confirmSplitEvent(){
  const d=draftEvent;if(!d)return;
  const cut=corteFrase(d.text);if(cut<=0)return;
  const before=d.text.slice(0,cut).trimEnd(),after=d.text.slice(cut);
  const moving=d.marks.filter(m=>!m.deleted&&!m.review&&m.l>=cut);
  const staying=d.marks.filter(m=>!m.deleted&&!(m.l>=0&&m.l>=cut));
  const snapshot={text:d.text,marks:d.marks.map(m=>({...m,alvos:m.alvos.map(a=>({...a}))})),title:d.title,notes:d.notes.map(n=>({...n})),links:d.links.map(l=>({...l})),changed:d.changed,rascunhoId:d.rascunhoId,rascunhoRevision:d.rascunhoRevision};
  const firstMarks:MarkDraft[]=[];
  for(const m of staying)firstMarks.push({...m,alvos:m.alvos.map(a=>({...a}))});
  for(const m of moving){
    if(m.original)firstMarks.push({...m,deleted:true,alvos:m.alvos.map(a=>({...a}))});
  }
  d.text=before;d.marks=firstMarks;
  const changes=buildEventChanges(d);
  const firstId=d.id||d.newId;
  try{
    const res=changes.length?await performChanges(changes,{where:'sheet'}):{receipt:null,applied:[],pending:false};
    if(!res||res.canceled){d.text=snapshot.text;d.marks=snapshot.marks;d.title=snapshot.title;d.notes=snapshot.notes;d.links=snapshot.links;d.changed=snapshot.changed;d.rascunhoId=snapshot.rascunhoId;d.rascunhoRevision=snapshot.rascunhoRevision;return;}
    const nf=d.newFichas.map(f=>({id:f.id,body:clone(f.body)}));
    const tail:EventDraft=emptyEventDraft();
    tail.title='';tail.text=after;tail.changed=true;tail.originId=firstId;
    tail.marks=moving.map(m=>{
      const rec=m.l>=cut&&m.r>m.l?{l:Math.max(0,m.l-cut),r:Math.max(0,m.r-cut)}:{l:-1,r:-1};
      return {id:uuid(),expectedRevision:0,original:false,l:rec.l,r:rec.r,review:false,modo:m.modo,alvos:m.alvos.map(a=>cleanAlvo(a)),dirty:true};
    });
    void nf;
    draftEvent=tail;
    closeSheet();
    setFlash(res?.pending?'Primeiro evento guardado neste aparelho; aguardando confirmação. Dê um título ao próximo.':'Primeiro evento salvo. Dê um título ao próximo.',res?.pending?null:(res?.receipt?.operationId||null));
    screen={v:'write'};render();
  }catch(e){
    d.text=snapshot.text;d.marks=snapshot.marks;d.title=snapshot.title;d.notes=snapshot.notes;d.links=snapshot.links;d.changed=snapshot.changed;d.rascunhoId=snapshot.rascunhoId;d.rascunhoRevision=snapshot.rascunhoRevision;
    presentError(e,'sheet');
  }
}

function defaultFilters():FilterState{return {ficha:'',obra:'',papel:'',nome:'',pontoDeVista:'',perspectiva:'',texto:'',incertas:'',descendentes:false,contidos:false,herdar:false,rel:'',estado:'',eixo:''};}
async function removeFichaNomeById(id:string,index:number){
  const e=repo.get(id);if(!e||e.kind!=='ficha')return;
  const b=clone(e.body as FichaBody);const nomes=(b.nomes||[]).filter((_,i)=>i!==index);
  if(nomes.length)b.nomes=nomes;else delete b.nomes;
  try{
    const res=await performChanges([{id,kind:'ficha',expectedRevision:e.revision,body:cleanFichaBody(b)}],{where:'sheet'});
    if(!res||res.canceled)return;
    setFlash('Nome retirado.');render();
  }catch(e2){presentError(e2,'sheet');}
}
async function deleteFichaEntry(id:string){
  const e=repo.get(id);if(!e||e.kind!=='ficha')return;
  const usos=eventsForFicha(id).length+linksInvolving(id).length;
  await confirmDeleteEntry(e,'Excluir esta ficha?','A ficha e suas ligações serão excluídas. As frases manterão as palavras escritas. Outros eventos e fichas ligados a este registro — '+usos+'.',()=>{
    for(const l of linksInvolving(id))repo.entries.delete(l.id);
    for(const m of marksOfEvent(id))repo.entries.delete(m.id);
    setFlash('Registro excluído.');screen={v:'list',tab:'fichas'};render();
  });
}
async function deleteEventEntry(id:string){
  const e=repo.get(id);if(!e||e.kind!=='evento')return;
  const marks=marksOfEvent(id).length,notes=notesOn(id).length,links=linksInvolving(id).length;
  await confirmDeleteEntry(e,'Excluir este evento?','A cena, suas marcações e notas serão excluídas. As fichas e os outros eventos permanecem. Marcações: '+marks+' · Notas: '+notes+' · Ligações: '+links+'.',()=>{
    for(const m of marksOfEvent(id))repo.entries.delete(m.id);
    for(const n of notesOn(id))repo.entries.delete(n.id);
    for(const l of linksInvolving(id))repo.entries.delete(l.id);
    trail=trail.filter(sc=>(sc as any).id!==id);
    setFlash('Registro excluído.');screen={v:'list',tab:'eventos'};render();
  });
}
async function startNewEventFromFicha(fichaId:string){
  const body=fichaBodyById(fichaId);if(!body)return;
  if(draftEvent?.changed)await persistEventDraft();
  const d=emptyEventDraft();
  d.originId=fichaId;d.changed=true;
  d.marks.push({id:uuid(),expectedRevision:0,original:false,l:-1,r:-1,review:false,modo:'conjunto',alvos:[{alvoId:uuid(),id:fichaId,papel:'em aberto'}],dirty:true});
  draftEvent=d;
  if(screen.v!=='write')trail.push(screen);
  screen={v:'write'};render();
}
function openDraftMark(id:string){
  const d=draftEvent;if(!d)return;
  const m=d.marks.find(x=>x.id===id);if(!m||m.deleted)return;
  if(markAxisOf(m)==='quando'){openQuandoForMark(m.id,'draft',d.id||d.newId,d.text);return;}
  openMarkSheet(sessionFromDraftMark(m,d.text));
}
function openMarkAction(id:string){
  const me=repo.get(id);if(!me||me.kind!=='marca')return;
  const body=me.body as MarcaBody;
  const ev=repo.get(body.evento);const text=String(ev?.body?.texto||'');
  if(axisOfFicha(body.alvos[0]?.id||'')==='quando'){openQuandoForMark(id,'event',body.evento,text);return;}
  if(ev){const s=sessionFromMarkEntry(me,text);openMarkSheet(s);}
}
async function handleTool(axis:Axis){
  if(screen.v==='write'&&draftEvent){
    const pos=markPosSpan();
    if(axis==='quando'){openQuandoNew('draft',pos);return;}
    try{await repo.ensureKind('ficha');}catch{}
    if(disposed)return;
    openMarkForDraft(axis,pos);
    return;
  }
  if(screen.v==='event'){
    const eventId=(screen as any).id;
    if(axis==='quando'){openQuandoNew('event',null);return;}
    try{await repo.ensureKind('ficha');}catch{}
    if(disposed)return;
    openMarkForEvent(eventId,axis,null);
  }
}
async function openHistorySheet(id:string,more=false){
  try{
    const owner=repo;
    const items=[...(more?historyCache.get(id)??[]:[]),...await owner.history(id,more)];
    if(disposed||owner!==repo)return;
    historyCache.set(id,items);
    const rows=items.map(it=>rowHtml('hist-ver:'+id+':'+it.revision,'Revisão '+it.revision,shortTitleOf(it),it.kind==='ficha'?'group':it.kind==='relato'?'page':'scene')).join('');
    openSheet('Histórico de versões',(rows?stackHtml(rows):'<p class="rec-muted">Nenhuma versão anterior.</p>')+(repo.earlier.has(id)?btn('older-history:'+id,'Versões mais antigas'):'')+'<div class="actions">'+btn('sheet-cancel','Voltar')+'</div>');
  }catch(e){presentError(e,'sheet');}
}
function shortTitleOf(e:Entry){
  const b=e.body||{};
  return shortText(b.titulo||b.nome||b.texto||b.rel||b.nome||KIND_LABEL[e.kind]||'',60);
}
async function openHistoryVersion(id:string,rev:number){
  try{
    const e=await repo.getRevision(id,rev);
    const b=e.body||{};
    let html='';
    if(e.kind==='evento')html='<h3>'+esc(b.titulo||'Evento')+'</h3><article class="literal15">'+esc(b.texto||'')+'</article>'+(b.significado?'<p><b>Significado:</b> '+esc(b.significado)+'</p>':'')+(b.perspectiva?'<p><small>Perspectiva: '+esc(PERSPECTIVAS[b.perspectiva]||b.perspectiva)+'</small></p>':'');
    else if(e.kind==='ficha')html='<h3>'+esc(b.nome||'Ficha')+'</h3><p>'+esc([b.tipo?'Tipo':'Ficha',capitalize(b.classe||''),b.pista,quandoDetalhe(b)].filter(Boolean).join(' · '))+'</p>'+((b.nomes||[]).length?'<p><small>Outros nomes: '+esc(b.nomes.join(', '))+'</small></p>':'');
    else if(e.kind==='relato')html='<h3>'+esc(b.titulo||'Relato')+'</h3><article class="literal15">'+esc(b.texto||'')+'</article>';
    else if(e.kind==='marca')html='<p>'+esc(b.modo==='duvida'?'Marcação em dúvida':'Marcação')+(b.recorte?' · “'+esc(b.recorte.trecho)+'”':' · Cena inteira')+'</p><p><small>'+esc((b.alvos||[]).map((a:Alvo)=>roleLabel(a.papel)+' · '+(a.id===a.obra?'':(fichaBodyById(a.id)?.nome||''))).join(' / '))+'</small></p>';
    else if(e.kind==='ligacao')html='<p>'+esc((b.de?linkSubjectName(b.de):'')+' — '+(b.rel||'')+' — '+(b.para?linkSubjectName(b.para):''))+'</p>';
    else if(e.kind==='nota')html='<p>'+esc(b.texto||'')+'</p>';
    else if(e.kind==='rascunho')html='<h3>'+esc(b.titulo||'Rascunho')+'</h3><article class="literal15">'+esc(b.texto||'')+'</article>';
    openSheet('Revisão '+rev,html+'<div class="actions">'+btn('sheet-cancel','Voltar')+'</div>');
  }catch(err){presentError(err,'sheet');}
}
function openHelpSheet(){
  const guias:[string,string][]=[
    ['Marcar uma palavra','Selecione o trecho e escolha <b>Quem</b>, <b>Onde</b>, <b>Quando</b> ou <b>O quê</b>. Sem selecionar com o dedo, abra o botão e escolha a primeira e a última palavra no painel do marcador.'],
    ['Nomes e grupos','Em <b>Nomes e detalhes</b>, registre outros nomes da ficha. Para dois homônimos, crie fichas distintas. Em “nós”, escolha as pessoas do grupo uma por vez.'],
    ['Tipos e fichas','<b>Em particular</b> identifica alguém ou algo específico. <b>Só o tipo</b> registra uma categoria. Para situar um lugar dentro de outro, use <b>Fica em</b>; para uma época dentro de outra, <b>Dentro de</b>.'],
    ['Preferências','Abra <b>Preferência</b> em cada alvo para indicar Gosto, Tenho interesse ou Evito. A nota é opcional e a escolha vale para aquela cena e aquele uso.'],
    ['Épocas e datas','Use <b>Quando</b> para data, período, idade, semestre, época ou hábito. Ao editar o texto, confira as marcações que o serviço pedir para esclarecer.'],
    ['Relatos e cenas','Em <b>Relatos</b>, salve um texto. <b>Separar em eventos</b> cria somente os parágrafos escolhidos e confirmados; cada cena cita a versão usada do relato.'],
    ['Exclusão e histórico','Excluir é definitivo. Ao apagar um relato, os eventos já criados permanecem sem o vínculo com o texto. As versões anteriores ficam no histórico dos registros.']
  ];
  openSheet('Como usar',guias.map(([t,x])=>'<details><summary>'+esc(t)+'</summary><p>'+x+'</p></details>').join('')+'<div class="actions">'+btn('sheet-cancel','Fechar')+'</div>');
}
function openMoreMenu(){
  const s=screen;let rows='';
  if(s.v==='write'&&draftEvent){
    rows+=rowHtml('more-perspective','Perspectiva',PERSPECTIVAS[draftEvent.perspective||'']||'Sem classificação','book');
    rows+=rowHtml('more-notes','Anotações',draftEvent.notes.filter(n=>!n.deleted).length?String(draftEvent.notes.filter(n=>!n.deleted).length):'Adicionar nota','detail');
    rows+=rowHtml('more-help','Como usar','','help');
    if(draftEvent.changed||draftEvent.id||draftEvent.rascunhoId)rows+=rowHtml('discard-draft',draftEvent.id?'Cancelar edição':'Descartar rascunho','','close','danger');
  }else if(s.v==='event'){
    const e=repo.get(s.id);
    if(e){
      rows+=rowHtml('event-perspective:'+s.id,'Perspectiva',PERSPECTIVAS[e.body?.perspectiva||'']||'Sem classificação','book');
      rows+=rowHtml('edit-event:'+s.id,'Editar evento','','pen');
      rows+=rowHtml('event-notes:'+s.id,'Anotações',String(notesOn(s.id).length),'detail');
      rows+=rowHtml('more-history:'+s.id,'Histórico de versões','','clock');
      rows+=rowHtml('more-help','Como usar','','help');
      rows+=rowHtml('delete-event:'+s.id,'Excluir evento','','trash','danger');
    }
  }else if(s.v==='ref'){
    const e=repo.get(s.id);
    if(e){
      rows+=rowHtml('edit-ficha:'+s.id,'Editar ficha','','pen');
      rows+=rowHtml('ficha-link-new:'+s.id,'Relacionar','','link');
      rows+=rowHtml('more-history:'+s.id,'Histórico de versões','','clock');
      rows+=rowHtml('more-help','Como usar','','help');
      rows+=rowHtml('delete-ficha:'+s.id,'Excluir ficha','','trash','danger');
    }
  }else if(s.v==='redacao'){
    rows+=rowHtml('discard-rel-draft','Descartar rascunho','','close','danger');
  }else if(s.v==='relato'){
    const e=repo.get(s.id);
    if(e){
      rows+=rowHtml('edit-relato:'+s.id,'Editar relato','','pen');
      rows+=rowHtml('delete-relato:'+s.id,'Excluir relato','','trash','danger');
    }
  }else if(s.v==='list'){
    rows+=rowHtml('more-help','Como usar','','help');
  }
  openSheet('Mais opções',stackHtml(rows)+((s.v==='event'||s.v==='ref')?relatedNotes(s.id):'')+'<div class="actions">'+btn('sheet-cancel','Fechar')+'</div>');
}
async function openEntryId(id:string){
  let e=repo.get(id);
  if(!e){
    try{e=await currentOpts.api('repertoire_get',{profileId:currentOpts.profileId,id});if(e?.id)repo.put(e);}catch(err){presentError(err,'page');return;}
  }
  if(!e)return;
  if(e.kind==='evento'){closeSheet();if(screen.v!=='event'||(screen as any).id!==id)trail.push(screen);screen={v:'event',id};render();}
  else if(e.kind==='ficha'){closeSheet();if(screen.v!=='ref'||(screen as any).id!==id)trail.push(screen);screen={v:'ref',id};render();}
  else if(e.kind==='relato'){closeSheet();if(screen.v!=='relato'||(screen as any).id!==id)trail.push(screen);screen={v:'relato',id};render();}
  else if(e.kind==='rascunho'){closeSheet();await resumeRascunhoEntry(e);}
  else if(e.kind==='marca'&&e.body?.evento)void openEntryId(e.body.evento);
  else if(e.kind==='nota'&&e.body?.em)void openEntryId(e.body.em);
  else if(e.kind==='ligacao'&&e.body?.de)void openEntryId(e.body.de);
}
function handleDialogCancel(){
  if(listState){closeListbox();return;}
  resolvePendingSheet(false);closeSheet();
}

function openMapScreen(){
  closeSheet();
  trail.push(screen);screen={v:'map'};render();
}
async function handleRecAction(raw:string){
  const p=raw.split(':');
  const a=p[0],b=p[1],c=p[2];
  if(raw==='sheet-close'||raw==='sheet-cancel'){resolvePendingSheet(false);closeSheet();return;}
  if(raw==='sheet-confirm'){
    const r=pendingSheetResolve;pendingSheetResolve=null;closeSheet();r?.(true);return;
  }
  if(a==='sheet')return;
  if(raw==='undo'){await undoLast();return;}
  flashMsg='';undoOp=null;
  if(raw==='exit-profile'){resolvePendingSheet(false);closeSheet();void exitToStudies();return;}
  if(raw==='exit-records'){closeSheet();void exitToStudies();return;}
  if(raw==='internal-back'){
    closeSheet();
    void persistActiveDraftBeforeLeaving().then(()=>{if(!disposed)backInternal();});
    return;
  }
  if(a==='tab'){
    const tab=b==='2'?'relatos':b==='1'?'fichas':'eventos';
    listQuery='';searchQuery=null;searchResults=null;searchCursor=null;searchError='';
    screen={v:'list',tab};render();return;
  }
  if(a==='open-list'){await persistActiveDraftBeforeLeaving();const tab=screen.v==='redacao'||screen.v==='relato'?'relatos':screen.v==='ref'?'fichas':'eventos';listQuery='';searchQuery=null;searchResults=null;jump({v:'list',tab});return;}
  if(a==='open-map'){openMapScreen();return;}
  if(raw==='more-menu'){openMoreMenu();return;}
  if(raw==='more-help'){openHelpSheet();return;}
  if(raw==='more-perspective'){
    if(draftEvent)openPerspectiveSheet('draft',draftEvent.id||draftEvent.newId);return;
  }
  if(raw==='more-notes'){
    if(draftEvent)openNotesSheet('draft',draftEvent.id||draftEvent.newId);return;
  }
  if(a==='older-history'){await openHistorySheet(b,true);return;}
  if(a==='older-relato'){ensureRelatoHistory(b,true);return;}
  if(a==='more-history'){closeSheet();await openHistorySheet(b);return;}
  if(a==='hist-ver'){await openHistoryVersion(b,Number(c));return;}
  if(a==='clear-filters'){filters=defaultFilters();searchQuery=null;searchResults=null;searchCursor=null;searchError='';render();return;}
  if(raw==='run-search'){await runSearch();return;}
  if(a==='more-events'){const target=elId('results');if(target)await showEventPage(target,b);return;}
  if(raw==='more-search'){await moreSearch();return;}
  if(a==='entry'){await openEntryId(b);return;}
  if(a==='event'){
    closeSheet();
    if(screen.v!=='event'||(screen as any).id!==b)trail.push(screen);
    screen={v:'event',id:b};render();
    return;
  }
  if(a==='ref'){closeSheet();if(screen.v!=='ref'||(screen as any).id!==b)trail.push(screen);screen={v:'ref',id:b};render();return;}
  if(a==='relato'){
    closeSheet();
    if(!repo.get(b)){
      try{const e=await currentOpts.api('repertoire_get',{profileId:currentOpts.profileId,id:b});if(e)repo.put(e);}catch(e){presentError(e,'page');return;}
    }
    if(screen.v!=='relato'||(screen as any).id!==b)trail.push(screen);
    screen={v:'relato',id:b};render();return;
  }
  if(a==='peek'){openPeekSheet(b);return;}
  if(raw==='new-event'){
    if(draftEvent?.changed)await persistEventDraft();
    const prev=screen;draftEvent=emptyEventDraft();
    if(prev.v!=='write')trail.push(prev);
    screen={v:'write'};render();return;
  }
  if(raw==='new-ficha'){
    try{await repo.ensureKind('ficha');}catch{}
    if(!disposed)openFichaEditor();return;
  }
  if(raw==='new-relato'||raw==='open-new-relato'){await startNewRelato();return;}
  if(raw==='resume-draft'){if(draftEvent){screen={v:'write'};render();}return;}
  if(raw==='resume-rel-draft'){if(relDraft){screen={v:'redacao'};render();}return;}
  if(a==='resume-rasc'){
    const kind=b,rid=c;
    if(!repo.loaded.has('rascunho')){try{await repo.ensureKind('rascunho');}catch(e){presentError(e,'page');return;}}
    const r=repo.get(rid);
    if(!r){pageAlert('Este rascunho não está mais disponível.');return;}
    if(kind==='relato')openRelatoDraftEntry(r);else await resumeRascunhoEntry(r);
    return;
  }
  if(a==='delete-rasc'){
    if(!repo.loaded.has('rascunho')){try{await repo.ensureKind('rascunho');}catch{}}
    const r=repo.get(b);if(!r){render();return;}
    const ehRel=r.body?.classe==='relato';
    await confirmDeleteEntry(r,ehRel?'Descartar rascunho?':'Descartar rascunho de evento?',r.body?.destino?(ehRel?'A versão salva do relato será preservada.':'As alterações do rascunho serão perdidas; o evento salvo permanece.'):(ehRel?'Este texto ainda não foi salvo como relato.':'O texto ainda não salvo como evento será perdido.'),()=>{
      if(draftEvent?.rascunhoId===b)draftEvent=null;
      if(relDraft?.rascunhoId===b)relDraft=null;
      setFlash('Rascunho descartado.');render();
    });return;
  }
  if(raw==='discard-draft'){await discardEventDraft();return;}
  if(raw==='discard-rel-draft'){await discardRelatoDraft();return;}
  if(raw==='save-event'){await saveEventDraft();return;}
  if(raw==='save-relato'){await saveRelatoDraft();return;}
  if(raw==='draft-refs'){openDraftRefsSheet();return;}
  if(raw==='draft-related'){openDraftRelatedSheet();return;}
  if(raw==='draft-notes'){
    if(draftEvent)openNotesSheet('draft',draftEvent.id||draftEvent.newId);return;
  }
  if(raw==='draft-link'){
    if(draftEvent)openEventLinkMenu(draftEvent.id||draftEvent.newId,'draft');return;
  }
  if(a==='tool'){await handleTool(b as Axis);return;}
  if(a==='hints'){openHintsSheet(b as Axis);return;}
  if(a==='hint-skip'){
    skippedHints.add(b);closeSheet();
    if(screen.v==='write')updateWriteDynamic();else render();return;
  }
  if(a==='suggest'){
    closeSheet();
    if(!fichaBodyById(c)){
      try{const e=await currentOpts.api('repertoire_get',{profileId:currentOpts.profileId,id:c});if(e)repo.put(e);}catch(err){presentError(err,'page');return;}
    }
    suggestFichaPick(b as Axis,c);return;
  }
  if(a==='date-hint'){openQuandoFromHint(Number(b),Number(c));return;}
  if(a==='dismiss-date'){
    const text=draftEvent?.text||'';dismissedDates.add(b+'_'+c+'_'+text.slice(Number(b),Number(c)));
    updateWriteDynamic();return;
  }
  if(a==='draft-mark'||a==='draft-quando'){openDraftMark(b);return;}
  if(a==='mark'){
    if(sheetState?.type==='mark')return;
    openMarkAction(b);return;
  }
  if(a==='mark-pick'){pickMarkTarget(b);return;}
  if(raw==='mark-self'){addSelfToSession();return;}
  if(raw==='mark-group'){addGroupToSession();return;}
  if(a==='mark-rm-ref'){
    takeMarkFields();const s=sheetState.session as MarkSession;const idx=Number(b);
    s.alvos.splice(idx,1);if(s.alvos.length<2)s.modo='conjunto';s.prefOpen=new Set();
    renderMarkSheet();return;
  }
  if(a==='mark-pref'){const s=sheetState?.type==='mark'?sheetState.session as MarkSession:null;if(s)preferencesSession(s,Number(b),c);return;}
  if(raw==='mark-more'){takeMarkFields();(sheetState.session as MarkSession).adding=true;renderMarkSheet('searchMark');return;}
  if(a==='mark-create'){
    const s=sheetState.session as MarkSession;suggestCreation(s,b==='type',false);return;
  }
  if(a==='mark-create-hom'){
    const s=sheetState.session as MarkSession;suggestCreation(s,b==='type',true);return;
  }
  if(raw==='mark-confirm'){await finishMarkSheet();return;}
  if(raw==='mark-delete'){await deleteMarkSession();return;}
  if(a==='mark-word'){
    const s=sheetState?.type==='mark'?sheetState.session as MarkSession:null;
    if(s)handleWordPick(s,Number(b),Number(c));return;
  }
  if(raw==='mark-no-span'||raw==='mark-drop-span'){
    takeMarkFields();const s=sheetState.session as MarkSession;s.pos=null;s.firstWord=null;s.wordsOpen=false;renderMarkSheet();return;
  }
  if(raw==='mark-edit-quando'){
    const s=sheetState?.type==='mark'?sheetState.session as MarkSession:null;
    if(s?.original){
      if(s.mode==='event')openQuandoForMark(s.original.id,'event',s.eventId,s.text);
      else openDraftMark(s.original.id);
    }return;
  }
  if(a.startsWith('when-')){
    const q=sheetState?.type==='quando'?sheetState.state as QuandoState:null;if(!q)return;
    if(a==='when-word'){
      const l=Number(b),r=Number(c);
      if(q.firstWord&&q.firstWord.l!==l){q.pos={l:Math.min(l,q.firstWord.l),r:Math.max(r,q.firstWord.r)};q.firstWord=null;}
      else{q.pos={l,r};q.firstWord={l,r};}
      renderQuando();return;
    }
    if(a==='when-no-span'){q.pos=null;q.firstWord=null;renderQuando();return;}
    if(a==='when-sug'){
      const l=Number(b),r=Number(c);
      const seg=q.text.slice(l,r);const parsed=parseDataMencionada(seg)||extrairDatas(seg)[0];
      q.pos={l,r};q.prefill=parsed as DataMencao;q.kind=parsed?.kind==='idade'?'idade':parsed?.kind==='semestre'?'semestre':'periodo';q.step='form';renderQuando();return;
    }
    if(a==='when-mode'){
      q.kind=b as any;q.step='form';q.editingFicha=undefined;q.editingNewFicha=undefined;q.prefill=null;renderQuando();return;
    }
    if(a==='when-saved'){q.step='saved';q.search='';renderQuando();return;}
    if(a==='when-back'){
      if(q.step==='form'||q.step==='saved'){q.step='menu';q.editingFicha=undefined;q.editingNewFicha=undefined;q.prefill=null;renderQuando();}
      else closeSheet();return;
    }
    if(a==='when-confirm'){await submitQuando();return;}
    if(a==='when-pick'){await attachQuandoExisting(q,b);return;}
    if(a==='when-remove'){await removeQuandoMark(q);return;}
    return;
  }
  if(a==='ficha-qmodo'){
    const st=takeFichaEditorFields();if(st){st.modoQ=b as FichaEditState['modoQ'];renderFichaEditor();}return;
  }
  if(raw==='ficha-save'){await saveFichaEditor();return;}
  if(a==='ficha-nome-add'){openFichaNomeSheet(b);return;}
  if(a==='ficha-nome-row'){openFichaNomeSheet(b,Number(c));return;}
  if(a==='ficha-nome-rm'){await removeFichaNomeById(b,Number(c));return;}
  if(raw==='ficha-nome-save'){
    if(sheetState?.type==='ficha-nome'&&sheetState.index!=null)await saveFichaNomeEdit(sheetState.index);else await addFichaNome();return;
  }
  if(raw==='ficha-nome-del'){
    if(sheetState?.type==='ficha-nome'&&sheetState.index!=null)await deleteFichaNomeEdit(sheetState.index);return;
  }
  if(a==='ficha-parent-new'){openParentSheet(b);return;}
  if(a==='ficha-parent-use'){await useParentFicha(b);return;}
  if(raw==='ficha-parent-create'){await createParentFicha();return;}
  if(a==='ficha-type-add'){openTypeSheet(b);return;}
  if(a==='ficha-type-use'){await useTypeLink(b);return;}
  if(raw==='ficha-type-create'){await createTypeLink();return;}
  if(a==='ficha-link-new'){openLinkEditor({deId:b,targetKind:'any',title:'Relacionar fichas'});return;}
  if(a==='ficha-connect'){openMapScreen();return;}
  if(a==='edit-ficha'){closeSheet();openFichaEditor(b);return;}
  if(a==='cut-type'){
    const l=repo.get(b);if(!l)return;
    await confirmDeleteEntry(l,'Retirar este tipo?','A ficha e o tipo serão mantidos.');return;
  }
  if(a==='delete-ficha'){await deleteFichaEntry(b);return;}
  if(a==='new-event-from'){await startNewEventFromFicha(b);return;}
  if(a==='edit-event'){await startEditEvent(b);return;}
  if(a==='delete-event'){await deleteEventEntry(b);return;}
  if(a==='event-fontes'){await openFontesSheet(b);return;}
  if(a==='event-link-menu'){openEventLinkMenu(b,screen.v==='write'?'draft':'event');return;}
  if(a==='event-link-rel'){
    const mode=b,rel=c,evId=p.slice(3).join(':');
    openLinkEditor({deId:evId,rel:rel==='outra'?'':rel,draft:mode==='draft',targetKind:'event',title:rel==='outra'?'Outra relação':'Escolher evento'});return;
  }
  if(a==='event-related'){openEventRelatedSheet(b);return;}
  if(a==='event-refs'){openEventRefsSheet(b);return;}
  if(a==='event-notes'){openNotesSheet('event',b);return;}
  if(a==='event-meaning'){openMeaningSheet('event',b);return;}
  if(a==='event-perspective'){openPerspectiveSheet('event',b);return;}
  if(a==='edit-link'){
    const l=repo.get(b);if(!l)return;
    openLinkEditor({deId:l.body?.de||'',linkId:b});return;
  }
  if(a==='link-pick'){const st=sheetState?.type==='link'?sheetState.state as LinkEditState:null;if(!st)return;takeLinkFields();st.paraId=b;renderLinkEditor();return;}
  if(raw==='link-clear-target'){const st=sheetState?.type==='link'?sheetState.state as LinkEditState:null;if(!st)return;takeLinkFields();st.paraId='';renderLinkEditor();return;}
  if(a==='link-verb'){linkVerbSet(b);return;}
  if(raw==='link-save'){await saveLinkEditor();return;}
  if(raw==='link-delete'){await deleteLinkEditor();return;}
  if(a==='relato'){
    if(b==='version'||b==='ver'){await openRelatoVersion(c,Number(p[3]));return;}
    return;
  }
  if(a==='edit-relato'){await openRelatoEdit(b);return;}
  if(a==='delete-relato'){await deleteRelatoEntry(b);return;}
  if(a==='separate-relato'){openSeparateRelatoSheet(b);return;}
  if(raw==='relato-manual'&&sheetState?.type==='relato-split'){openSeparateRelatoSheet(sheetState.id,true);return;}
  if(raw==='relato-mark'){addRelatoSlice();return;}
  if(raw==='relato-split-confirm'){await confirmSeparateRelato();return;}
  if(a==='relato-full'){openRelatoFull(b);return;}
  if(a==='relato-ver'){await openRelatoVersion(b,Number(c));return;}
  if(a==='note-open-draft'){openNoteEditor('draft',draftEvent?.id||draftEvent?.newId||'',b);return;}
  if(raw==='note-add-draft'){
    if(draftEvent)openNoteEditor('draft',draftEvent.id||draftEvent.newId,undefined);return;
  }
  if(a==='note-open'){const n=repo.get(b);if(n)openNoteEditor('event',n.body?.em||'',b);return;}
  if(a==='note-add'){openNoteEditor('event',b);return;}
  if(raw==='note-save'){await saveNoteEditor();return;}
  if(raw==='note-delete'){await deleteNoteEditor();return;}
  if(raw==='meaning-save'){await saveMeaningSheet();return;}
  if(raw==='perspective-save'){await savePerspectiveSheet();return;}
  if(raw==='split-event'){await openSplitEventSheet();return;}
  if(raw==='split-confirm'){await confirmSplitEvent();return;}
  if(a==='pend-word'){pendWordPick(Number(b),Number(c));return;}
  if(raw==='pend-use'){pendUseSelection();return;}
  if(raw==='pend-none'){pendUseNoSpan();return;}
  if(raw==='pend-delete'){pendDelete();return;}
}
function syncFilterField(id:string,value:string,checked?:boolean){
  if(id==='rec-f-ficha')filters.ficha=value;
  else if(id==='rec-f-eixo')filters.eixo=value;
  else if(id==='rec-f-obra')filters.obra=value;
  else if(id==='rec-f-papel')filters.papel=value;
  else if(id==='rec-f-nome')filters.nome=value;
  else if(id==='rec-f-texto')filters.texto=value;
  else if(id==='rec-f-perspectiva')filters.perspectiva=value;
  else if(id==='rec-f-incertas')filters.incertas=value;
  else if(id==='rec-f-pdv')filters.pontoDeVista=value;
  else if(id==='rec-f-rel')filters.rel=value;
  else if(id==='rec-f-estado')filters.estado=value;
  else if(id==='rec-f-desc')filters.descendentes=!!checked;
  else if(id==='rec-f-cont')filters.contidos=!!checked;
  else if(id==='rec-f-herd')filters.herdar=!!checked;
}
function handleRecInput(ev:Event){
  const target=ev.target as HTMLInputElement|HTMLTextAreaElement|HTMLButtonElement|null;
  if(!target||!target.id)return;
  const id=target.id,value=(target as HTMLInputElement).value;
  if(id==='find8'){
    listQuery=value;
    if(searchQuery){searchQuery=null;searchResults=null;searchCursor=null;searchError='';}
    clearTimeout(findTimer);
    const owner=repo;
    findTimer=window.setTimeout(()=>{if(repo===owner&&screen.v==='list'&&!disposed)fillList();},130);
    return;
  }
  if(id.startsWith('rec-f-')){syncFilterField(id,value,(target as HTMLInputElement).checked);return;}
  if(id==='searchMark'){
    if(sheetState?.type!=='mark')return;
    const s=sheetState.session as MarkSession;

    s.search=value;
    const ml=elId('matchList');if(ml)ml.innerHTML=matchListHtml(s);
    return;
  }
  if(id==='whenBusca'){
    if(sheetState?.type!=='quando')return;
    const q=sheetState.state as QuandoState;q.search=value;
    const l=elId('whenSavedList');if(l)l.innerHTML=quandoSavedRowsHtml(q);
    return;
  }
  if(id==='linkSearch'){
    if(sheetState?.type!=='link')return;
    takeLinkFields();
    const st=sheetState.state as LinkEditState;st.search=value;
    const l=elId('linkTargets');if(l)l.innerHTML=linkTargetsHtml(st);
    return;
  }
  if(id==='relSearch'){
    const base=sheetState?.base as any[]|undefined;if(!base)return;
    const l=elId('rec-related-list');if(l)l.innerHTML=relatedListHtml(base,value);
    return;
  }
  if(id==='typeBusca'){
    if(sheetState?.type!=='ficha-type')return;
    sheetState.search=value;renderTypeList();return;
  }
  if(id==='parentBusca'){
    if(sheetState?.type!=='ficha-parent')return;
    const st=sheetState.state as ParentSheetState;st.search=value;renderParentSheet();
    const inp=elId('parentBusca') as HTMLInputElement|null;if(inp){inp.focus();try{inp.setSelectionRange(inp.value.length,inp.value.length);}catch{}}
    return;
  }
  if(id==='body'){
    const d=draftEvent;if(!d)return;
    if(value!==d.text){const old=d.text;rewritePositions(d.marks,old,value);d.text=value;d.changed=true;refreshMirror();}
    updateWriteDynamic();
    if(value.trim())ensureEditorDataSoon();
    return;
  }
  if(id==='evName'){
    if(draftEvent){draftEvent.title=value;draftEvent.changed=true;updateWriteDynamic();}
    return;
  }
  if(id==='meaning'){
    if(draftEvent){draftEvent.meaning=value;draftEvent.changed=true;target.classList.toggle('filled',!!value);}
    return;
  }
  if(id==='nomeTexto15'||id==='texto15'){readRelatoInputs();return;}
}
function handleRecChange(ev:Event){
  const target=ev.target as HTMLInputElement|HTMLButtonElement|null;
  if(!target||!target.id)return;
  const id=target.id;
  if(id==='eu10'){toggleSelfDraft();return;}
  if(id.startsWith('rec-f-')){syncFilterField(id,(target as HTMLInputElement).value,(target as HTMLInputElement).checked);return;}
  if(sheetState?.type==='mark'){
    if(/^role\d+$/.test(id)||/^work\d+$/.test(id)||id==='multiModo'){
      takeMarkFields();
      const s=sheetState.session as MarkSession;
      if(id==='multiModo')s.modo=(target as HTMLButtonElement).value==='duvida'?'duvida':'conjunto';
      renderMarkSheet();
      return;
    }
  }
  if(sheetState?.type==='ficha-edit'){
    if(id==='refEixo'){
      const st=takeFichaEditorFields();
      if(st&&!st.id){
        st.body.eixo=(target as HTMLButtonElement).value as Axis;
        st.body.classe=defaultClasse(st.body.eixo,st.body.tipo);
        for(const k of ['inicio','fim','de','ate','pessoa','ano','semestre','estimativa'] as (keyof FichaBody)[])delete (st.body as any)[k];
        if(st.body.eixo==='quando')st.modoQ='periodo';
        renderFichaEditor();
      }
      return;
    }
  }
}
function toggleSelfDraft(){
  const d=draftEvent;if(!d)return;
  const here=euTargetsInDraft(d);
  if(here.length){
    const seen=new Set<string>();
    for(const item of here){
      if(seen.has(item.m.id))continue;seen.add(item.m.id);
      item.m.alvos=item.m.alvos.filter(a=>!(fichaBodyById(a.id)?.eu&&norm(a.papel)==='participou'));
      if(!item.m.alvos.length){if(item.m.original)item.m.deleted=true;else d.marks=d.marks.filter(x=>x.id!==item.m.id);}
    }
  }else{
    const selfId=ensureSelfIdInDraft(d);
    const span=findUniqueWordSpan(d.text,'Eu','quem',d.marks);
    d.marks.push({id:uuid(),expectedRevision:0,original:false,l:span?span.l:-1,r:span?span.r:-1,review:false,modo:'conjunto',alvos:[{alvoId:uuid(),id:selfId,papel:'participou',forma:span?'Eu':undefined}],dirty:true});
  }
  d.changed=true;updateWriteDynamic();
}
function resetRecordsModule(){
  rootEl=null as any;wrapEl=null as any;toolbarEl=null as any;flashEl=null as any;viewEl=null as any;dialogEl=null as any;
  currentOpts=null as any;repo=null as any;
  clearTimeout(findTimer);pageIntent++;
  listState=null;screen={v:'write'};trail=[];flashMsg='';undoOp=null;listQuery='';draftEvent=null;relDraft=null;
  filters=defaultFilters();searchResults=null;searchCursor=null;searchQuery=null;searchError='';searchLoading=false;listLoading=false;
  skippedHints=new Set();dismissedDates=new Set();historyCache=new Map();historyLoading=new Set();mapDispose=null;sheetState=null;
  profileBlocked=false;profileBlockedMessage='';pendingNotice='';pendingSheetResolve=null;loadingKey='';editorDataRequested=false;mirrorObserver=null;
  failedKeys=new Set();lastLoadError='';
}
function syncShellGutter(){
  if(!wrapEl||!rootEl)return;
  const shell=rootEl.closest('.shell') as HTMLElement|null;
  const gutter=shell?Math.max(0,shell.offsetWidth-shell.clientWidth):0;
  wrapEl.style.setProperty('--rec-gutter',gutter+'px');
}
function resetApiGuard(e:unknown,task:string){
  const err=e as any,status=err?.status,code=String(err?.code||''),msg=String(err?.message||'');
  if(status===401||status===403)return true;
  if(/PROFILE/i.test(code))return true;
  if(status===404&&(['repertoire_list','repertoire_search'].includes(task)||/perfil|profile/i.test(code+' '+msg)))return true;
  return false;
}

export async function mountRepertoire(root:HTMLElement,opts:Opts):Promise<()=>void>{
  resetRecordsModule();
  disposed=false;
  rootEl=root;currentOpts=opts;
  abortCtl=new AbortController();
  const rawApi=opts.api;
  currentOpts={...opts,api:async(task:string,args:Record<string,any>)=>{
    try{return await rawApi(task,args);}catch(e){
      if(resetApiGuard(e,task)&&!disposed){
        profileBlocked=true;
        profileBlockedMessage=task==='repertoire_list'||task==='repertoire_search'?'Este perfil foi desativado ou não está mais disponível para a conta.':'Acesso a este perfil foi encerrado ou ele foi desativado.';
        closeSheet();render();
      }
      throw e;
    }
  }};
  repo=new Repo(currentOpts.api,currentOpts.profileId);
  root.innerHTML='';
  wrapEl=document.createElement('section');
  wrapEl.className='records-root';
  wrapEl.innerHTML='<div id="rec-toolbar"></div><div id="rec-flash"></div><div id="rec-view"></div>';
  toolbarEl=wrapEl.querySelector('#rec-toolbar') as HTMLDivElement;
  flashEl=wrapEl.querySelector('#rec-flash') as HTMLDivElement;
  viewEl=wrapEl.querySelector('#rec-view') as HTMLDivElement;
  dialogEl=document.createElement('dialog');
  dialogEl.className='records-dialog';
  dialogEl.setAttribute('aria-labelledby','rec-sheet-title');
  wrapEl.appendChild(dialogEl);
  root.appendChild(wrapEl);
  syncShellGutter();
  draftEvent=emptyEventDraft();
  screen={v:'write'};trail=[];
  bindListboxEvents(abortCtl);
  const listenOpt={signal:abortCtl.signal};
  window.addEventListener('resize',syncShellGutter,listenOpt);
  wrapEl.addEventListener('click',(ev)=>{
    const target=ev.target as Element|null;if(!target)return;
    const btnEl=target.closest('[data-rec]') as HTMLElement|null;
    if(!btnEl||(btnEl as HTMLButtonElement).disabled)return;
    if(btnEl.closest('.records-listbox'))return;
    const raw=btnEl.dataset.rec||'';
    if(!raw)return;
    void handleRecAction(raw).catch(e=>presentError(e,dialogEl.open?'sheet':'page'));
  },listenOpt);
  wrapEl.addEventListener('input',handleRecInput,listenOpt);
  wrapEl.addEventListener('change',handleRecChange,listenOpt);
  wrapEl.addEventListener('keydown',(ev)=>{
    const e=ev as KeyboardEvent;
    if(e.isComposing||dialogEl.open)return;
    if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){
      if(screen.v==='write'){e.preventDefault();void saveEventDraft();}
      else if(screen.v==='redacao'){e.preventDefault();void saveRelatoDraft();}
    }
  },listenOpt);
  dialogEl.addEventListener('cancel',(ev)=>{
    ev.preventDefault();
    handleDialogCancel();
  },listenOpt);
  dialogEl.addEventListener('click',(ev)=>{
    if(ev.target===dialogEl){resolvePendingSheet(false);closeSheet();}
  },listenOpt);
  window.addEventListener('online',()=>{
    if(disposed)return;
    failedKeys.clear();lastLoadError='';pendingNotice='';repo.clearUnavailable();
    if(screen.v==='event'||screen.v==='ref'||screen.v==='relato'||screen.v==='list')render();
  },listenOpt);
  render();
  await Promise.resolve();
  return ()=>{
    if(disposed)return;
    disposed=true;
    try{teardownMap();}catch{}
    try{closeListbox();}catch{}
    try{if(dialogEl?.open)dialogEl.close();}catch{}
    try{if(pendingSheetResolve){const r=pendingSheetResolve;pendingSheetResolve=null;r(false);}}catch{}
    try{abortCtl?.abort();}catch{}
    try{mirrorObserver?.disconnect?.();}catch{}
    const cp=currentOpts,oldWrap=wrapEl;
    try{oldWrap?.remove();}catch{}
    resetRecordsModule();
    try{cp?.onBackChange?.(null);}catch{}
  };
}
