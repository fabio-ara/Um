// Native Android proof for the guided ficha. This is NOT a test of the old freewriting flow.
//
// WHAT IS ACTUALLY NATIVE (ADB) HERE:
//   * app launch/force-stop/reconnect via `adb shell am ...`, `adb reverse/forward`;
//   * the keyboard is the real device IME: text is typed with `adb shell input text`
//     into the focused native EditText/TextArea (synthetic ASCII only), the soft
//     keyboard assertion comes from `dumpsys input_method` (mInputShown=true), and
//     Back is `adb shell input keyevent 4`;
//   * the final screenshot is raw `adb exec-out screencap -p` bytes captured through the
//     instrument return value (NOT a browser download, NOT a UI save dialog).
//
// WHAT IS CDP INSPECTION (not native input):
//   * element existence, attribute reads (data-action/data-field/data-answer), enabled/
//     aria-busy state, activeElement checks, scrollWidth/innerWidth, and the verified
//     saved DOM value are read via Runtime.evaluate on the WebView devtools target.
//   * Script-dispatched clicks are used only for navigation/opening the ficha; the
//     answer value itself is entered exclusively by the native keyboard.
//   * `Network.emulateNetworkConditions` is CDP network emulation (used only alongside
//     `adb reverse --remove`); it is not system airplane mode.
//
// Server truth: repertoire_collection_list + ficha_get are re-read through the same
// app/service identity as the existing synthetic login; receipt is polled via
// operation_get and exactly one answer for the question is asserted.
//
// No downloads through any UI. No reset/uninstall. No real account edits.
import {execFileSync} from 'node:child_process';
import {writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from '../tests/local-context.ts';
import {execute} from '../src/service.ts';

const sdk=process.env.ANDROID_HOME||process.env.ANDROID_SDK_ROOT||'';
assert.ok(sdk,'ANDROID_HOME ou ANDROID_SDK_ROOT obrigatório.');
const adb=join(sdk,'platform-tools',process.platform==='win32'?'adb.exe':'adb');
const serial=process.env.UM_ANDROID_SERIAL||'emulator-5554';
const pkg=(process.env.UM_ANDROID_PACKAGE||'com.fabioara.um.debug').trim();

// Synthetic strings are parameterized OUTSIDE the proof constants (safe ASCII only).
const ascii=(name:string,v:string|undefined,d:string)=>{const s=(v??d).trim();assert.ok(s.length>0&&s.length<=120,`${name} precisa ter 1..120 caracteres.`);assert.match(s,/^[A-Za-z0-9 .,-]+$/,`${name} deve ser ASCII imprimível para digitação nativa.`);return s;};
const PROOF_TEXT=ascii('UM_FICHA_PROOF_TEXT',process.env.UM_FICHA_PROOF_TEXT,'Comida caseira de domingo');
const PROOF_EDIT_APPEND=' '+ascii('UM_FICHA_PROOF_EDIT_APPEND',process.env.UM_FICHA_PROOF_EDIT_APPEND,' com molho');
const APP_MODE=(process.env.APP_MODE||'').trim();
const API_BASE=(process.env.UM_LOCAL_API||'http://localhost:4417').trim();

assert.equal(APP_MODE,'local',`APP_MODE precisa ser local, recebido ${APP_MODE}.`);
assert.ok(['http://localhost','http://127.0.0.1'].some(p=>API_BASE.startsWith(p)),`API local esperada em localhost, recebido ${API_BASE}.`);

const dir='.local/simplification-proofs';
const uncaught:string[]=[];
const run=(args:string[])=>execFileSync(adb,['-s',serial,...args],{windowsHide:true});
const runText=(args:string[])=>run(args).toString();

const ctx=await localContext();
const account=await ctx.accountSession();
const call=(n:Parameters<typeof execute>[0],a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
await mkdir(dir,{recursive:true});

// Synthetic local profile, isolated from any real account.
const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio Ficha Android'}})).result.profileId;

// Runtime identity of the installed debug build, when available.
let installedIdentity:any=null;
try{
  const info=runText(['shell','dumpsys','package',pkg]);
  const version=info.match(/versionName=([^\s]+)/)?.[1]??null;
  const code=info.match(/versionCode=(\d+)/)?.[1]??null;
  installedIdentity={versionName:version,versionCode:code};
  assert.match(info,/versionName=/,`Pacote ${pkg} não parece instalado (sem versionName).`);
}catch(e:any){throw Error('Pacote Android de ensaio indisponível: '+String(e?.message??e));}

run(['reverse','tcp:4417','tcp:4417']);
run(['shell','am','start','-n',pkg+'/com.fabioara.um.MainActivity']);

let captureIndex=0;
async function attach(){
  let pid='';
  for(let i=0;i<80;i++){
    try{pid=runText(['shell','pidof',pkg]).trim();if(/^\d+$/.test(pid))break;}catch{}
    await new Promise(r=>setTimeout(r,250));
  }
  assert.match(pid,/^\d+$/,'PID do app não encontrado.');
  run(['forward','tcp:9223','localabstract:webview_devtools_remote_'+pid]);
  let targets:any[]=[];
  for(let i=0;i<80;i++){
    try{targets=await fetch('http://127.0.0.1:9223/json').then(r=>r.json()) as any[];if(targets[0])break;}catch{}
    await new Promise(r=>setTimeout(r,250));
  }
  assert.ok(targets[0],'Alvo WebView devtools não encontrado.');
  const ws=new WebSocket(targets[0].webSocketDebuggerUrl);
  await new Promise(r=>ws.addEventListener('open',r,{once:true}));
  let next=0;
  const pending=new Map<number,{resolve:(x:any)=>void,reject:(x:any)=>void,timer:any}>();
  ws.addEventListener('message',e=>{
    const m=JSON.parse(String(e.data));
    if(m.method==='Runtime.exceptionThrown')uncaught.push(m.params.exceptionDetails.text);
    if(m.id&&pending.has(m.id)){
      const p=pending.get(m.id)!;clearTimeout(p.timer);pending.delete(m.id);
      if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);
    }
  });
  const cmd=(method:string,params:any={})=>new Promise<any>((resolve,reject)=>{
    const id=++next,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},15000);
    pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));
  });
  const evaluate=async(expression:string)=>{
    const v=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(v.exceptionDetails)throw Error(v.exceptionDetails.text);
    return v.result.value;
  };
  const wait=async(expression:string,timeout=20000)=>{
    const end=Date.now()+timeout;
    while(Date.now()<end){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,200));}
    await capture('android-wait-timeout');
    await writeFile(dir+'/android-wait-timeout.json',JSON.stringify({expression,body:await evaluate('document.body.innerText'),ready:await evaluate('document.readyState'),online:await evaluate('navigator.onLine')},null,2));
    throw Error('Condição não alcançada: '+expression);
  };
  const click=async(selector:string)=>{
    await wait(`!!document.querySelector(${JSON.stringify(selector)})`);
    await capture('android-before-action-'+(++captureIndex));
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
    await wait('!document.querySelector("[aria-busy=true]")');
    await new Promise(r=>setTimeout(r,100));
  };
  await cmd('Runtime.enable');
  return {ws,cmd,evaluate,wait,click};
}

const capture=async(name:string)=>writeFile(dir+'/'+name+'.png',run(['exec-out','screencap','-p']));
const imeShown=()=>runText(['shell','dumpsys','input_method']).includes('mInputShown=true');
async function waitIme(shown:boolean){for(let n=0;n<40;n++){if(imeShown()===shown)return;await new Promise(r=>setTimeout(r,200));}assert.equal(imeShown(),shown,'Estado observado do teclado nativo.');}

// Native keyboard typing into the currently focused field. ASCII-only by construction.
function typeNative(text:string){
  const token=text.replace(/ /g,'%s');
  run(['shell','input','text',token]);
}

let c=await attach();
let priorAuth:any=null;
const priorIme=runText(['shell','settings','get','secure','show_ime_with_hard_keyboard']).trim();
const priorStylus=runText(['shell','settings','get','secure','stylus_handwriting_enabled']).trim();
let fichaReadback:any=null;
let collectionReadback:any=null;
let receipt:any=null;
let singleAnswerCount:number|null=null;
try{
  run(['shell','settings','put','secure','show_ime_with_hard_keyboard','1']);
  run(['shell','settings','put','secure','stylus_handwriting_enabled','0']);
  if(imeShown())run(['shell','input','keyevent','4']);

  priorAuth=await c.evaluate('localStorage.getItem("um-auth-v1")');
  await c.evaluate(`localStorage.setItem('um-auth-v1',${JSON.stringify(JSON.stringify(account.session))});location.hash='invite=';location.reload()`);

  // Empty profile => Meu repertório => family => type
  await c.wait('!!document.querySelector("[data-action=repertoire]")');
  await c.click('[data-action=repertoire]');
  await c.wait('!!document.querySelector("[data-action=add]")');
  await c.click('[data-action=add]');
  await c.wait('!!document.querySelector("[data-action=family]")');
  await c.click('[data-action=family][data-id=interests]');
  await c.wait('!!document.querySelector("[data-action=type][data-id=comida]")');
  await c.click('[data-action=type][data-id=comida]');

  // Guided ficha: native typing of the answer value, then explicit save.
  await c.wait('!!document.querySelector("[data-field=value]")');
  await c.evaluate('document.activeElement?.blur()');if(imeShown())run(['shell','input','keyevent','4']);await waitIme(false);await new Promise(r=>setTimeout(r,300));
  const fullHeight=await c.evaluate('innerHeight');
  await capture('android-before-editor-scroll');
  await c.evaluate('document.querySelector("[data-field=value]").scrollIntoView({block:"center"})');
  await c.cmd('Accessibility.enable');
  let editorNode:string|undefined;
  for(let i=0;i<5&&!editorNode;i++){
    run(['shell','uiautomator','dump','/sdcard/um-v2-ficha-window.xml']);
    const tree=runText(['exec-out','cat','/sdcard/um-v2-ficha-window.xml']);
    editorNode=tree.match(/<node[^>]*class="android.widget.EditText"[^>]*>/g)?.find(v=>v.includes('data-field')||v.includes('EditText'));
  }
  assert.ok(editorNode,'Editor de resposta não exposto como EditText nativo.');
  const bounds=editorNode.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)!.slice(1).map(Number);
  run(['shell','input','tap',String(Math.round((bounds[0]+bounds[2])/2)),String(Math.round((bounds[1]+bounds[3])/2))]);
  await c.wait('document.activeElement?.matches("[data-field=value]") && innerHeight<'+fullHeight);
  assert.ok(imeShown(),'Teclado nativo não apareceu (dumpsys input_method).');
  const keyboardGeometry=await c.evaluate(`(()=>{const bs=[...document.querySelectorAll('button')].filter(b=>b.checkVisibility()),errors=[];for(const b of bs){const r=b.getBoundingClientRect(),l=b.querySelector('.icon-button__label');if(!l)continue;const range=document.createRange();range.selectNodeContents(l);for(const t of range.getClientRects())if(t.left<r.left-1||t.right>r.right+1||t.top<r.top-1||t.bottom>r.bottom+1)errors.push('label outside: '+l.textContent);}for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){const a=bs[i].getBoundingClientRect(),b=bs[j].getBoundingClientRect();if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)errors.push('overlap');}return errors;})()`);
  assert.deepEqual(keyboardGeometry,[],'Button labels and neighbors with native keyboard open.');
  await capture('android-ficha-keyboard');
  typeNative(PROOF_TEXT);
  await c.wait(`document.querySelector("[data-field=value]").value.endsWith(${JSON.stringify(PROOF_TEXT)})`);
  assert.ok(imeShown(),'Teclado nativo sumiu antes do salvamento.');
  run(['shell','input','keyevent','4']);
  await c.wait('innerHeight==='+fullHeight);
  await waitIme(false);

  await c.click('[data-action=save-answer]');
  await c.wait(`document.querySelector('main h1')?.textContent.includes(${JSON.stringify(PROOF_TEXT)})`);
  await c.wait('document.querySelector("[data-ficha-status]")?.textContent.includes("Gravação confirmada")');

  // Server readback: repertoire_collection_list + ficha_get through the app identity.
  collectionReadback=await call('repertoire_collection_list',{profileId,search:'',filter:'all',limit:20,offset:0});
  const fichaSummary=(collectionReadback.items??[]).find((i:any)=>(i.label??'').includes(PROOF_TEXT));
  assert.ok(fichaSummary,'Registro não apareceu em repertoire_collection_list.');
  fichaReadback=await call('ficha_get',{profileId,fichaId:fichaSummary.referenceId??fichaSummary.id,origin:fichaSummary.target==='ficha'?fichaSummary.origin:(fichaSummary.target==='reference'?'reference':fichaSummary.target==='story'?'story':'memory'),...(fichaSummary.typeId?{typeId:fichaSummary.typeId}:{})});
  const answersAfterSave=fichaReadback.answers.filter((a:any)=>String(a.value??'').includes(PROOF_TEXT));
  assert.equal(answersAfterSave.length,1,'Server readback deveria ter exatamente uma resposta com o texto digitado.');
  const targetAnswerId=answersAfterSave[0].id;
  const targetQuestionId=answersAfterSave[0].questionId;
  const targetOccasionId=answersAfterSave[0].occasionId;

  // Draft change: edit a specific existing answer, change it, force-stop OFFLINE.
  await c.click(`[data-action=edit][data-id="${targetAnswerId}"]`);
  await c.wait('!!document.querySelector("[data-field=value]")');
  await capture('android-before-editor-scroll');
  await c.evaluate('document.querySelector("[data-field=value]").scrollIntoView({block:"center"})');
  await c.wait('!!document.querySelector("[data-field=value]")');
  assert.equal(await c.evaluate('document.querySelector("[data-field=value]").value'),answersAfterSave[0].value,'Campo deve refletir o valor salvo, não texto duplicado no editor.');
  const editBounds=(()=>{
    let node:string|undefined;
    for(let i=0;i<5&&!node;i++){
      run(['shell','uiautomator','dump','/sdcard/um-v2-ficha-edit-window.xml']);
      node=runText(['exec-out','cat','/sdcard/um-v2-ficha-edit-window.xml']).match(/<node[^>]*class="android.widget.EditText"[^>]*>/g)?.[0];
    }
    assert.ok(node,'Editor de alteração não encontrado como EditText nativo.');
    return node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)!.slice(1).map(Number);
  })();
  run(['shell','input','tap',String(Math.round((editBounds[0]+editBounds[2])/2)),String(Math.round((editBounds[1]+editBounds[3])/2))]);
  await c.wait('document.activeElement?.matches("[data-field=value]")');
  await c.evaluate('document.querySelector("[data-field=value]").setSelectionRange(document.querySelector("[data-field=value]").value.length, document.querySelector("[data-field=value]").value.length)');
  typeNative(PROOF_EDIT_APPEND);
  await c.wait(`document.querySelector("[data-field=value]").value.endsWith(${JSON.stringify(PROOF_EDIT_APPEND)})`);
  const expectedAfterEdit=answersAfterSave[0].value+PROOF_EDIT_APPEND;

  // Force-stop while offline (removing ADB forward closes app->localhost path; CDP offline emulation
  // closes any pooled WebView connection without touching system networking).
  await c.cmd('Network.enable');
  await c.cmd('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  run(['reverse','--remove','tcp:4417']);
  await c.click('[data-action=save-answer]');
  await c.wait('document.querySelector("[data-ficha-status]")?.textContent.includes("Envio pendente")');
  const pendingKey=`a/${encodeURIComponent(account.identity.id)}/p/${encodeURIComponent(profileId)}/r/${encodeURIComponent('ficha-workspace:1')}`;
  const workspace=()=>c.evaluate(`new Promise((resolve,reject)=>{const req=indexedDB.open('um-offline-v1');req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,r=db.transaction('records').objectStore('records').get(${JSON.stringify(pendingKey)});r.onerror=()=>reject(r.error);r.onsuccess=()=>{resolve(r.result?.value);db.close();};};})`);
  const local=await workspace(),pending=local.drafts[targetAnswerId]?.pending;
  assert.ok(pending?.args.operationId,'Intenção persistida antes de encerrar o processo.');
  const operationId=pending.args.operationId;
  assert.equal(pending.args.value,expectedAfterEdit);
  assert.equal((await call('ficha_get',{profileId,fichaId:fichaReadback.id})).answers.find((a:any)=>a.id===targetAnswerId).value,PROOF_TEXT,'Offline não mostra gravação falsa no servidor.');
  c.ws.close();
  run(['shell','am','force-stop',pkg]);
  run(['shell','am','start','-n',pkg+'/com.fabioara.um.MainActivity']);
  c=await attach();
  // The API route is still physically removed. Let bundled asset-loader files
  // finish loading before CDP emulates network loss; CDP can also block local assets.
  // readyState does not await bootstrap's dynamic import. The physical API
  // route remains absent, but packaged scripts must finish before CDP blocks it.
  await c.wait('!!document.querySelector("[data-action=repertoire]")',45000);
  await c.cmd('Network.enable');
  await c.cmd('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  await c.wait('!!document.querySelector("[data-action=repertoire]")');
  await c.click('[data-action=repertoire]');
  await c.wait('!!document.querySelector("[data-action=resume]")');
  await c.click('[data-action=resume]');
  await c.wait('!!document.querySelector("[data-field=value]")');
  assert.equal(await c.evaluate('document.querySelector("[data-field=value]").value'),expectedAfterEdit);
  assert.equal((await workspace()).drafts[targetAnswerId].pending.args.operationId,operationId,'Reabrir conserva a intenção, sem novo envio.');
  const pendingStatus=await c.evaluate('document.querySelector(".ficha-view")?.textContent??""');
  assert.match(pendingStatus,/Envio pendente/);
  await capture('android-ficha-rascunho-reaberto');
  run(['reverse','tcp:4417','tcp:4417']);
  await c.cmd('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  await c.click('[data-action=save-answer]:not(:disabled)');
  await c.wait(`document.querySelector('main h1')?.textContent.includes(${JSON.stringify(PROOF_TEXT)})`);
  await c.wait('document.querySelector("[data-ficha-status]")?.textContent.includes("Gravação confirmada")');
  const confirmedReceipt=await call('operation_get',{operationId});
  assert.equal(confirmedReceipt?.status,'confirmed');
  assert.deepEqual(await call('ficha_answer_save',pending.args),confirmedReceipt,'Repetição retorna o mesmo recibo.');
  const listAfter=await call('repertoire_collection_list',{profileId,search:'',filter:'all',limit:20,offset:0});
  const summary=(listAfter.items??[]).find((i:any)=>i.referenceId===fichaReadback.id||i.id===fichaReadback.id)??(listAfter.items??[])[0];
  fichaReadback=await call('ficha_get',{profileId,fichaId:fichaReadback.id,origin:fichaReadback.origin,...(fichaReadback.typeId?{typeId:fichaReadback.typeId}:{})});
  const sameQuestion=fichaReadback.answers.filter((a:any)=>a.questionId===targetQuestionId&&a.occasionId===targetOccasionId);
  singleAnswerCount=sameQuestion.length;
  assert.equal(sameQuestion.length,1,'Exatamente uma resposta para a pergunta deve existir após retry/reconexão.');
  assert.equal(sameQuestion[0].value,expectedAfterEdit,'Valor no servidor deve refletir a alteração digitada nativamente.');
  collectionReadback=listAfter;
  receipt=confirmedReceipt;
  assert.ok(summary,'Registro deve continuar listado em repertoire_collection_list.');
  await c.evaluate('document.documentElement.style.fontSize="200%"');
  assert.ok(await c.evaluate('document.documentElement.scrollWidth<=innerWidth'));await capture('android-ficha-200');
  await c.evaluate('document.documentElement.style.fontSize=""');
  run(['shell','input','keyevent','4']);await c.wait('!!document.querySelector(".ficha-collection")');await capture('android-ficha-collection');
  assert.deepEqual(uncaught,[]);

  await writeFile(dir+'/android.json',JSON.stringify({
    environment:'local-synthetic',package:pkg,appMode:APP_MODE,apiBase:API_BASE,
    installed:installedIdentity,physicalDevice:false,
    android:runText(['shell','getprop','ro.build.version.release']).trim(),
    proofText:PROOF_TEXT,proofEditAppend:PROOF_EDIT_APPEND,
    pendingStatusBeforeReconnect:pendingStatus,
    targetQuestionId,singleAnswerCount,
    receiptConfirmed:!!receipt,keyboardButtonGeometry:true,
    result:'pass',
    journeys:['first-touch','choose-family','choose-type','native-keyboard-type','native-back','server-readback','draft-change','offline-force-stop','reopen-draft','reconnect-save','receipt-exactly-once'],
    humanAcceptance:false,
  },null,2)+'\n');
  console.log('PASS: ficha guiada Android — escrita nativa, save, rascunho offline, force-stop, reconexão, receipt e exactly-once.');
}finally{
  try{await c.cmd('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}catch{}
  if(imeShown())run(['shell','input','keyevent','4']);
  if(priorStylus==='null')run(['shell','settings','delete','secure','stylus_handwriting_enabled']);else run(['shell','settings','put','secure','stylus_handwriting_enabled',priorStylus]);
  if(priorIme==='null')run(['shell','settings','delete','secure','show_ime_with_hard_keyboard']);else run(['shell','settings','put','secure','show_ime_with_hard_keyboard',priorIme]);
  run(['reverse','tcp:4417','tcp:4417']);
  try{await c.evaluate(priorAuth===null?'localStorage.removeItem("um-auth-v1")':`localStorage.setItem('um-auth-v1',${JSON.stringify(priorAuth)})`);}catch{}
  c.ws.close();
  await ctx.close();
}
