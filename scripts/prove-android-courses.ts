// Android WebView proof: native ADB capture; no download or save UI.
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const adb=join(process.env.ANDROID_HOME!,'platform-tools','adb.exe'),serial='emulator-5554',pkg='com.fabioara.um.debug',uncaught:string[]=[];
const run=(args:string[])=>execFileSync(adb,['-s',serial,...args],{windowsHide:true});
const demo=JSON.parse(await readFile('.local/contest-v3.json','utf8'));assert.equal(demo.kind,'local-synthetic-contest-demonstration');assert.equal(demo.published,true);
const authResponse=await fetch('http://127.0.0.1:4418/token?grant_type=password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(demo.credentials)});assert.ok(authResponse.ok);const authorToken=(await authResponse.json() as any).access_token;
const api=async(task:string,args:any)=>{const response=await fetch('http://127.0.0.1:4417/api/'+task,{method:'POST',headers:{authorization:'Bearer '+authorToken,'content-type':'application/json'},body:JSON.stringify(args)});assert.ok(response.ok,'Leitura de conferência '+task);return (await response.json() as any).data;};
const attempts=async(courseId:string)=>{const rows:any[]=[];for(let offset=0;;offset+=100){const page=await api('course_attempts',{courseId,offset,limit:100});rows.push(...page.items);if(page.items.length<100)return rows;}};
const dir='.local/proofs/contest-v3/android';await mkdir(dir,{recursive:true});
run(['reverse','tcp:4417','tcp:4417']);run(['shell','am','start','-n',pkg+'/com.fabioara.um.MainActivity']);
async function attach(){
 let pid='';for(let i=0;i<80;i++){try{pid=run(['shell','pidof',pkg]).toString().trim();if(/^\d+$/.test(pid))break;}catch{}await new Promise(r=>setTimeout(r,250));}assert.match(pid,/^\d+$/);run(['forward','tcp:9223','localabstract:webview_devtools_remote_'+pid]);
 let targets:any[]=[];for(let i=0;i<80;i++){try{targets=await fetch('http://127.0.0.1:9223/json').then(r=>r.json()) as any[];if(targets[0])break;}catch{}await new Promise(r=>setTimeout(r,250));}assert.ok(targets[0]);
 const ws=new WebSocket(targets[0].webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));let next=0;const pending=new Map<number,{resolve:(x:any)=>void,reject:(x:any)=>void,timer:any}>();
 ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data));if(m.method==='Runtime.exceptionThrown')uncaught.push(m.params.exceptionDetails.text);if(m.id&&pending.has(m.id)){const p=pending.get(m.id)!;clearTimeout(p.timer);pending.delete(m.id);if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);}});
 const cmd=(method:string,params:any={})=>new Promise<any>((resolve,reject)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},15000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async(expression:string)=>{const v=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error(v.exceptionDetails.text);return v.result.value;};
 const wait=async(expression:string)=>{for(let i=0;i<100;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,200));}throw Error('Condition not reached: '+expression);};
 const click=async(selector:string)=>{await wait(`!!document.querySelector(${JSON.stringify(selector)})`);await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);await wait('!document.querySelector("[aria-busy=true]")');await new Promise(r=>setTimeout(r,100));};
 await cmd('Runtime.enable');return {ws,cmd,evaluate,wait,click};
}

let c=await attach(),runtime:any,keyboard:any;
const capture=async(name:string)=>{await c.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');await writeFile(dir+'/'+name+'.png',run(['exec-out','screencap','-p']));};
try{
 await c.wait('!!document.querySelector("[data-action]")');
 if(await c.evaluate('!!document.querySelector("[data-action=c-home]")'))await c.click('[data-action=c-home]');
 await c.wait('!!document.querySelector("[data-action=use-code], [data-action=code-logout], #study-code")');
 if(await c.evaluate('!!document.querySelector("[data-action=code-logout]")'))await c.click('[data-action=code-logout]');
 await c.wait('!!document.querySelector("[data-action=use-code], #study-code")');
 if(await c.evaluate('!!document.querySelector("[data-action=use-code], #study-code")')){
  if(await c.evaluate('!!document.querySelector("[data-action=use-code]")')){await capture('android-entry');await c.click('[data-action="use-code"]');}
  await c.wait('!!document.querySelector("#study-code")');
  const fullHeight=await c.evaluate('innerHeight');
  await c.cmd('Accessibility.enable');let input:string|undefined;
  for(let attempt=0;attempt<5&&!input;attempt++){run(['shell','uiautomator','dump','/sdcard/um-code-window.xml']);const tree=run(['exec-out','cat','/sdcard/um-code-window.xml']).toString();input=tree.match(/<node[^>]*class="android.widget.EditText"[^>]*>/)?.[0];}
  assert.ok(input,'Campo nativo de código acessível.');
  const bounds=input.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)!.slice(1).map(Number);
  run(['shell','input','tap',String(Math.round((bounds[0]+bounds[2])/2)),String(Math.round((bounds[1]+bounds[3])/2))]);
  await c.wait('document.activeElement?.id==="study-code" && innerHeight<'+fullHeight);
  keyboard=await c.evaluate('({height:innerHeight,field:document.activeElement.id,buttonBottom:document.querySelector("[data-action=code-submit]").getBoundingClientRect().bottom})');keyboard.before=fullHeight;assert.ok(keyboard.buttonBottom<=keyboard.height+1);await capture('android-keyboard');
  run(['shell','input','keyevent','4']);await c.wait('innerHeight==='+fullHeight);
  await c.evaluate(`document.querySelector('#study-code').value=${JSON.stringify(demo.code)}`);await c.click('[data-action="code-submit"]');
 }
 await c.click(`[data-action="open-course"][data-course="${demo.courses[0].courseId}"]`);
 await c.wait('!!document.querySelector(".course-index")');await capture('android-index');
 await c.click('[data-action="c-topic"]');await c.wait('!!document.querySelector(".course-citations")');await capture('android-reader');
 await c.click('[data-action="c-bookmark"]');await c.click('[data-action="c-source"]');await capture('android-source');
 await c.click('[data-action="c-add"]');await c.click(`[data-action="c-course"][data-course="${demo.courses[2].courseId}"]`);await c.click('[data-action="c-topic"]');for(let j=0;j<6;j++){const position=await c.evaluate('document.querySelector(".course-position").textContent');if(position==='2 / 5')break;await c.click(Number(position.split(' / ')[0])>2?'[data-action="c-prev"]':'[data-action="c-next"]');}
 await c.wait('!!document.querySelector("input[value=b]")');await c.evaluate(`document.querySelector('input[value="b"]').checked=true`);await c.click('[data-action="c-answer"]');await c.wait('!!document.querySelector(".course-feedback")');await c.evaluate('document.querySelector(".course-feedback").scrollIntoView({block:"end"})');await capture('android-feedback');
 assert.equal(await c.evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
 const normal=await c.evaluate('({size:getComputedStyle(document.querySelector(".course-content")).fontSize,footer:document.querySelector(".course-footer").getBoundingClientRect().bottom,height:innerHeight})');
 const oldFont=run(['shell','settings','get','system','font_scale']).toString().trim(),oldServices=run(['shell','settings','get','secure','enabled_accessibility_services']).toString().trim();
 try{
  run(['shell','settings','put','system','font_scale','2.0']);
  run(['shell','settings','put','secure','enabled_accessibility_services','com.google.android.marvin.talkback/com.google.android.marvin.talkback.TalkBackService']);run(['shell','settings','put','secure','accessibility_enabled','1']);
  await new Promise(r=>setTimeout(r,1200));c.ws.close();run(['shell','am','start','-n',pkg+'/com.fabioara.um.MainActivity']);c=await attach();await c.click(`[data-action="open-course"][data-course="${demo.courses[2].courseId}"]`);await c.click('[data-action="c-topic"]');await c.wait('!!document.querySelector(".course-citations")');
  run(['shell','input','keyevent','61']);run(['shell','input','keyevent','61']);await capture('android-talkback-font200');
  const ax=await c.cmd('Accessibility.getFullAXTree');await writeFile(dir+'/android-accessibility.json',JSON.stringify(ax,null,2));
  run(['shell','uiautomator','dump','/sdcard/um-course-window.xml']);await writeFile(dir+'/android-window.xml',run(['exec-out','cat','/sdcard/um-course-window.xml']));
  const enlarged=await c.evaluate('({size:getComputedStyle(document.querySelector(".course-content")).fontSize,footer:document.querySelector(".course-footer").getBoundingClientRect().bottom,height:innerHeight,width:document.documentElement.scrollWidth,viewport:innerWidth})');
  assert.ok(enlarged.width<=enlarged.viewport);assert.ok(enlarged.footer<=enlarged.height+1);
  const tab=await c.evaluate('(()=>{const a=document.querySelector(".course-tab:has([aria-selected=true]) small").getBoundingClientRect(),b=document.querySelector(".course-tabbar").getBoundingClientRect();return {subtitleBottom:a.bottom,barBottom:b.bottom}})()');assert.ok(tab.subtitleBottom<=tab.barBottom+1,'Título secundário não pode ficar cortado na ampliação nativa.');
  const identity=await c.evaluate('fetch(new URL("../build-identity.json",location.href)).then(r=>r.json())');
  runtime={at:new Date().toISOString(),result:'pass',normal,enlarged,tab,keyboard,identity,android:run(['shell','getprop','ro.build.version.release']).toString().trim(),api:run(['shell','getprop','ro.build.version.sdk']).toString().trim(),limits:['Emulador, APK debug e backend local','Árvore de acessibilidade e TalkBack ativo; áudio não examinado neste script']};
 }finally{run(['shell','settings','put','system','font_scale',oldFont==='null'?'1.0':oldFont]);if(oldServices==='null')run(['shell','settings','delete','secure','enabled_accessibility_services']);else run(['shell','settings','put','secure','enabled_accessibility_services',oldServices]);run(['shell','settings','put','secure','accessibility_enabled',oldServices==='null'?'0':'1']);}
 c.ws.close();await new Promise(r=>setTimeout(r,500));c=await attach();if(await c.evaluate('!!document.querySelector("[data-action=c-home]")'))await c.click('[data-action="c-home"]');await c.click(`[data-action="open-course"][data-course="${demo.courses[0].courseId}"]`);await c.wait('!!document.querySelector(".course-index")');
 await c.evaluate('window.dispatchEvent(new Event("um-flush"))');await new Promise(r=>setTimeout(r,500));c.ws.close();
 run(['shell','am','force-stop',pkg]);run(['reverse','--remove','tcp:4417']);run(['shell','am','start','-n',pkg+'/com.fabioara.um.MainActivity']);c=await attach();
 await c.click(`[data-action="open-course"][data-course="${demo.courses[0].courseId}"]`);await c.wait('!!document.querySelector(".course-index")');await capture('android-offline-index');
 await c.click('[data-action="c-topic"]');await c.wait('!!document.querySelector(".course-citations")');await capture('android-offline-reader');
 await c.click('[data-action="c-add"]');await c.click(`[data-action="c-course"][data-course="${demo.courses[2].courseId}"]`);await c.click('[data-action="c-topic"]');
 for(let j=0;j<6;j++){const position=await c.evaluate('document.querySelector(".course-position").textContent');if(position==='2 / 5')break;await c.click(Number(position.split(' / ')[0])>2?'[data-action="c-prev"]':'[data-action="c-next"]');}
 const sqlId=demo.courses[2].courseId,priorAttempts=(await attempts(sqlId));
 const marked=!(await c.evaluate('document.querySelector("[data-action=c-bookmark]").getAttribute("aria-pressed")==="true"'));
 await c.click('[data-action="c-bookmark"]');await c.evaluate(`document.querySelector('input[value="b"]').checked=true`);await c.click('[data-action="c-answer"]');await capture('android-offline-attempt');
 assert.equal((await attempts(sqlId)).length,priorAttempts.length,'Sem transporte, a tentativa ainda não chegou ao servidor.');
 c.ws.close();run(['shell','am','force-stop',pkg]);run(['shell','am','start','-n',pkg+'/com.fabioara.um.MainActivity']);c=await attach();await c.click(`[data-action="open-course"][data-course="${sqlId}"]`);await c.click('[data-action="c-topic"]');await c.wait('!!document.querySelector(".course-feedback")');assert.equal(await c.evaluate('document.querySelector("[data-action=c-bookmark]").getAttribute("aria-pressed")==="true"'),marked);await capture('android-offline-attempt-reopened');
 run(['reverse','tcp:4417','tcp:4417']);await c.evaluate('window.dispatchEvent(new Event("online"))');
 let saved:any[]=[];for(let i=0;i<50;i++){saved=(await attempts(sqlId));if(saved.length===priorAttempts.length+1)break;await new Promise(r=>setTimeout(r,200));}assert.equal(saved.length,priorAttempts.length+1);
 await c.evaluate('window.dispatchEvent(new Event("online"))');await new Promise(r=>setTimeout(r,300));assert.equal((await attempts(sqlId)).length,priorAttempts.length+1,'Reconexão repetida não duplica tentativa.');
 assert.deepEqual(uncaught,[],'A jornada não deve produzir exceções não tratadas na WebView.');
 await writeFile(dir+'/android-runtime.json',JSON.stringify({...runtime,webViewUnhandledErrors:uncaught,offlineRestart:'pass',offlineWriteRestartSync:{attemptsBefore:priorAttempts.length,attemptsAfter:saved.length,duplicate:false,bookmarkPreserved:marked}},null,2));
 console.log('PASS: Android código, índice, fontes, abas, atividade, fonte 200%, TalkBack ativo; escrita offline sobrevive a reinício e sincroniza uma vez.');
}catch(e){await writeFile(dir+'/android-diagnostic.txt',await c.evaluate('document.body.innerText'));throw e;}finally{c.ws.close();run(['reverse','tcp:4417','tcp:4417']);}
