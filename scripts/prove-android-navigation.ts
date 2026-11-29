// Android WebView proof: native ADB capture; no download or save UI.
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const adb=join(process.env.ANDROID_HOME!,'platform-tools','adb.exe'),serial='emulator-5554',pkg='com.fabioara.um.debug',uncaught:string[]=[];
const run=(args:string[])=>execFileSync(adb,['-s',serial,...args],{windowsHide:true});
const demo=JSON.parse(await readFile('.local/navigation-proof/fixture.private.json','utf8'));assert.equal(demo.kind,'isolated-navigation-fixture');
const authResponse=await fetch('http://127.0.0.1:4418/token?grant_type=password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(demo.credentials)});assert.ok(authResponse.ok);const authorToken=(await authResponse.json() as any).access_token;
const api=async(task:string,args:any)=>{const response=await fetch('http://127.0.0.1:4417/api/'+task,{method:'POST',headers:{authorization:'Bearer '+authorToken,'content-type':'application/json'},body:JSON.stringify(args)});assert.ok(response.ok,'Leitura de conferência '+task);return (await response.json() as any).data;};
const attempts=async(courseId:string)=>{const rows:any[]=[];for(let offset=0;;offset+=100){const page=await api('course_attempts',{courseId,offset,limit:100});rows.push(...page.items);if(page.items.length<100)return rows;}};
const dir='.local/navigation-proof/android';await mkdir(dir,{recursive:true});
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

let c=await attach();
const capture=async(name:string)=>writeFile(dir+'/'+name+'.png',run(['exec-out','screencap','-p']));
const open=async()=>{await c.click('[data-action=contests]');await c.click('[data-action=contest]');await c.click('[data-action=open-course]');await c.wait('!!document.querySelector(".course-index")');};
const value=()=>c.evaluate('document.querySelector("#course-page")?.value');
const jump=async(n:string)=>{await c.evaluate(`(()=>{const e=document.querySelector('#course-page');e.value=${JSON.stringify(n)};e.dispatchEvent(new Event('input',{bubbles:true}));})()`);await c.click('[data-action=c-jump]');assert.equal(await value(),n);};
const frame=()=>c.evaluate('({height:innerHeight,width:innerWidth,overflow:document.documentElement.scrollWidth,header:document.querySelector(".course-header").getBoundingClientRect().toJSON(),tabs:document.querySelector(".course-tabbar").getBoundingClientRect().toJSON(),footer:document.querySelector(".course-footer").getBoundingClientRect().toJSON()})');
try{
 await c.wait('!!document.querySelector("[data-action]")');
 await c.evaluate('document.documentElement.style.fontSize=""');if(await c.evaluate('!!document.querySelector("[data-action=c-home]")'))await c.click('[data-action=c-home]');else if(await c.evaluate('!!document.querySelector("[data-action=home]")'))await c.click('[data-action=home]');
 await c.wait('!!document.querySelector(".study-areas,[data-action=use-code],[data-action=code-logout]")');
 if(await c.evaluate('!!document.querySelector("[data-action=code-logout]")'))await c.click('[data-action=code-logout]');
 if(await c.evaluate('!!document.querySelector(".study-areas")')){await c.click('[data-action=account]');if(await c.evaluate('!!document.querySelector("[data-action=code-logout]")'))await c.click('[data-action=code-logout]');}
 await c.click('[data-action=use-code]');await c.evaluate(`document.querySelector('#study-code').value=${JSON.stringify(demo.code)}`);await c.click('[data-action=code-submit]');await c.wait('document.querySelectorAll(".study-area").length===6');await capture('home');
 await open();await capture('index');await c.click('[data-action=c-topic]');await jump('3');await c.click('[data-action=c-index]');await c.click('[data-action=c-topic]');assert.equal(await value(),'3');await jump('5');
 assert.deepEqual(await c.evaluate('[...document.querySelectorAll(".course-tab small")].map(e=>e.textContent.split(" · ")[0])'),['p. 3','p. 5']);await capture('duplicates');
 const normal=await frame();
 await c.cmd('Accessibility.enable');
 run(['shell','uiautomator','dump','/sdcard/um-navigation-window.xml']);const xml=run(['exec-out','cat','/sdcard/um-navigation-window.xml']).toString();const webview=xml.match(/<node[^>]*class="android.webkit.WebView"[^>]*>/)?.[0];assert.ok(webview,'Native WebView bounds');const bounds=webview.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)!.slice(1).map(Number),field=await c.evaluate('(()=>{const r=document.querySelector("#course-page").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,width:innerWidth}})()'),scale=(bounds[2]-bounds[0])/field.width;run(['shell','input','tap',String(Math.round(bounds[0]+field.x*scale)),String(Math.round(bounds[1]+field.y*scale))]);await c.wait('document.activeElement?.id==="course-page"&&innerHeight<'+normal.height);

 const keyboard=await frame();assert.ok(keyboard.footer.bottom<=keyboard.height+1);assert.ok(keyboard.overflow<=keyboard.width);await capture('keyboard');await c.evaluate("(()=>{const e=document.querySelector('#course-page');e.value='13';e.dispatchEvent(new Event('input',{bubbles:true}));})()");run(['shell','input','keyevent','66']);await c.wait('document.querySelector("#course-page")?.value==="13"&&!document.querySelector("[aria-busy=true]")');assert.equal(await c.evaluate('document.querySelector("[data-action=c-next]").disabled'),true);await c.wait('innerHeight==='+normal.height);
 await c.evaluate('document.documentElement.style.fontSize="200%"');await capture('font200');const enlarged=await frame();assert.ok(enlarged.footer.bottom<=enlarged.height+1);assert.ok(enlarged.overflow<=enlarged.width);await c.evaluate('document.documentElement.style.fontSize=""');
 await c.cmd('Accessibility.enable');await writeFile(dir+'/accessibility.json',JSON.stringify(await c.cmd('Accessibility.getFullAXTree'),null,2));
 await c.click('[data-action=c-source]');await c.wait('document.querySelector(".course-content h1")?.textContent==="Fonte sintética de SQL"');await capture('source');await c.click('.course-tab:has([aria-selected=true]) [data-action=c-close]');await c.wait('!!document.querySelector(".course-index")');
 // Flush and kill the actual app process; retain its existing private database.
 await c.evaluate('window.dispatchEvent(new Event("um-flush"))');await new Promise(r=>setTimeout(r,500));c.ws.close();run(['shell','am','force-stop',pkg]);run(['shell','am','start','-n',pkg+'/com.fabioara.um.MainActivity']);c=await attach();await open();
 const reopened=await c.evaluate('[...document.querySelectorAll(".course-tab small")].map(e=>e.textContent.split(" · ")[0])');assert.deepEqual(reopened,['p. 3','p. 13']);await capture('restart');await c.click('[data-action=c-tab]');assert.equal(await value(),'3');
 await c.evaluate('window.dispatchEvent(new Event("um-flush"))');await new Promise(r=>setTimeout(r,300));c.ws.close();run(['shell','am','force-stop',pkg]);run(['reverse','--remove','tcp:4417']);run(['shell','am','start','-n',pkg+'/com.fabioara.um.MainActivity']);c=await attach();await open();await c.click('[data-action=c-tab]');assert.equal(await value(),'3');
 const marked=await c.evaluate('document.querySelector("[data-action=c-bookmark]").getAttribute("aria-pressed")!=="true"');await c.click('[data-action=c-bookmark]');await capture('offline');run(['reverse','tcp:4417','tcp:4417']);await c.evaluate('window.dispatchEvent(new Event("online"))');
 for(let i=0;i<50;i++){if(Boolean((await api('course_study_get',{courseId:demo.courseId})).data.bookmarks[demo.screenIds[2]])===marked)break;await new Promise(r=>setTimeout(r,200));}
 assert.equal(Boolean((await api('course_study_get',{courseId:demo.courseId})).data.bookmarks[demo.screenIds[2]]),marked);assert.deepEqual(uncaught,[]);
 const identity=await c.evaluate('fetch(new URL("../build-identity.json",location.href)).then(r=>r.json())');await writeFile(dir+'/runtime.json',JSON.stringify({identity,normal,keyboard,enlarged,reopened,offlineBookmarkSynced:true,uncaught,kind:'installed debug APK, local real backend'},null,2));console.log('PASS Android: percurso, duplicatas, salto, teclado, fonte ampliada, reinício e sincronização.');
}catch(e){await capture('failure');await writeFile(dir+'/failure.txt',await c.evaluate('document.body.innerText'));throw e;}finally{c.ws.close();run(['reverse','tcp:4417','tcp:4417']);}

