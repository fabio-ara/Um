// Synthetic local Android journey. Captures use native ADB bytes, never UI downloads.
import {execFileSync} from 'node:child_process';
import {writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from '../tests/local-context.ts';
import {execute} from '../src/service.ts';
const adb=join(process.env.ANDROID_HOME!,'platform-tools','adb.exe'),serial='emulator-5554',pkg='com.fabioara.um.debug',uncaught:string[]=[];
const run=(args:string[])=>execFileSync(adb,['-s',serial,...args],{windowsHide:true});
const ctx=await localContext(),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio Android'}})).result.profileId;
const dir='.local/simplification-proofs';await mkdir(dir,{recursive:true});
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

let c=await attach(),priorAuth:any=null;
const priorIme=run(['shell','settings','get','secure','show_ime_with_hard_keyboard']).toString().trim();
const priorStylus=run(['shell','settings','get','secure','stylus_handwriting_enabled']).toString().trim();
const capture=async(name:string)=>writeFile(dir+'/'+name+'.png',run(['exec-out','screencap','-p']));
try{
 run(['shell','settings','put','secure','show_ime_with_hard_keyboard','1']);
 run(['shell','settings','put','secure','stylus_handwriting_enabled','0']);
 if(run(['shell','dumpsys','input_method']).toString().includes('mInputShown=true'))run(['shell','input','keyevent','4']);
 priorAuth=await c.evaluate('localStorage.getItem("um-auth-v1")');
 await c.evaluate(`localStorage.setItem('um-auth-v1',${JSON.stringify(JSON.stringify(account.session))});location.hash='invite=';location.reload()`);
 await c.wait('!!document.querySelector("[data-action=repertoire]")');await c.click('[data-action=repertoire]');await c.wait('!!document.querySelector("[data-story-body]")');
 assert.equal(await c.evaluate('!!document.querySelector(".contest-tree")'),false);

 await c.evaluate(`(()=>{const t=document.querySelector('[data-story-body]');t.value='O vento passou pelo patio.';t.dispatchEvent(new Event('input',{bubbles:true}));t.focus();})()`);
 await c.click('[data-action=story-save]');await c.wait('document.querySelector("[data-story-status]")?.textContent==="Gravação confirmada."');
 await c.wait('document.querySelector("[data-story-body]")?.value===""');await c.click('[data-action=story-collection-open]');
 await c.evaluate('document.documentElement.style.fontSize="200%"');await capture('android-story-200');
 assert.ok(await c.evaluate('document.documentElement.scrollWidth<=innerWidth'));
 await c.evaluate('document.documentElement.style.fontSize=""');
 await c.evaluate('document.activeElement?.blur();document.querySelector("[data-story-body]").scrollIntoView({block:"center"})');
 const fullHeight=await c.evaluate('innerHeight');
 await c.cmd('Accessibility.enable');let input:string|undefined;
 for(let i=0;i<5&&!input;i++){run(['shell','uiautomator','dump','/sdcard/um-v2-synthetic-window.xml']);const tree=run(['exec-out','cat','/sdcard/um-v2-synthetic-window.xml']).toString();input=tree.match(/<node[^>]*class="android.widget.EditText"[^>]*>/g)?.find(v=>v.includes('O vento passou pelo patio.'));}
 assert.ok(input,'Editor da lembrança exposto ao Android.');
 const bounds=input.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)!.slice(1).map(Number);
 run(['shell','input','tap',String(Math.round((bounds[0]+bounds[2])/2)),String(Math.round((bounds[1]+bounds[3])/2))]);
 await c.wait('document.activeElement?.matches("[data-story-body]") && innerHeight<'+fullHeight);await capture('android-story-keyboard');
 run(['shell','input','keyevent','4']);await c.wait('innerHeight==='+fullHeight);
 run(['shell','input','keyevent','4']);await c.wait('!!document.querySelector("[data-action=story-collection-open]")');await c.click('[data-action=story-collection-open]');await c.wait('!!document.querySelector("[data-story-body]")');
 run(['reverse','--remove','tcp:4417']);
 // Removing an ADB forwarding rule does not close an already pooled HTTP
 // connection. Also disconnect this debug target; system networking is intact.
 await c.cmd('Network.enable');await c.cmd('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 await c.evaluate(`(()=>{const t=document.querySelector('[data-story-body]');t.value+=' Texto acrescentado sem rede.';t.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 await c.click('[data-action=story-save]');await c.wait('document.querySelector("[data-story-status]")?.textContent.includes("Aguardando envio")');
 const beforeReconnect=await call('story_list',{profileId});assert.equal((await call('story_get',{profileId,storyId:beforeReconnect.items[0].id})).story.body,'O vento passou pelo patio.');
 await c.evaluate('window.dispatchEvent(new Event("um-flush"))');await new Promise(r=>setTimeout(r,500));c.ws.close();run(['shell','am','force-stop',pkg]);run(['shell','am','start','-n',pkg+'/com.fabioara.um.MainActivity']);c=await attach();
 await c.wait('!!document.querySelector("[data-action=account]")');await c.click('[data-action=account]');await c.click('[data-action=repertoire]');await c.wait('!!document.querySelector("[data-story-body]")');
 run(['reverse','tcp:4417','tcp:4417']);await c.wait('!!document.querySelector("[data-action=story-collection-open]")');await c.click('[data-action=story-collection-open]');
 assert.ok((await c.evaluate('document.querySelector("[data-story-body]").value')).includes('Texto acrescentado sem rede.'));await capture('android-story-recovered');
 for(let retry=0;retry<50;retry++){const current=await call('story_list',{profileId});if((await call('story_get',{profileId,storyId:current.items[0].id})).story.body.includes('Texto acrescentado sem rede.'))break;await new Promise(r=>setTimeout(r,200));}
 const list=await call('story_list',{profileId});assert.equal(list.total,1);const saved=await call('story_get',{profileId,storyId:list.items[0].id});assert.ok(saved.story.body.includes('Texto acrescentado sem rede.'));
 assert.deepEqual(uncaught,[]);await writeFile(dir+'/android.json',JSON.stringify({environment:'local-synthetic',package:pkg,android:run(['shell','getprop','ro.build.version.release']).toString().trim(),physicalDevice:false,result:'pass',journeys:['first-touch','write','font200','native-keyboard','native-back','native-capture','offline-save','process-restart','reconnect','readback'],humanAcceptance:false},null,2)+'\n');console.log('PASS: Android debug instalado, escrita, 200%, offline, morte de processo, reconexão e conferência.');
}finally{
 try{await c.cmd('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}catch{}
 if(run(['shell','dumpsys','input_method']).toString().includes('mInputShown=true'))run(['shell','input','keyevent','4']);
 if(priorStylus==='null')run(['shell','settings','delete','secure','stylus_handwriting_enabled']);else run(['shell','settings','put','secure','stylus_handwriting_enabled',priorStylus]);
 if(priorIme==='null')run(['shell','settings','delete','secure','show_ime_with_hard_keyboard']);else run(['shell','settings','put','secure','show_ime_with_hard_keyboard',priorIme]);
 run(['reverse','tcp:4417','tcp:4417']);try{await c.evaluate(priorAuth===null?'localStorage.removeItem("um-auth-v1")':`localStorage.setItem('um-auth-v1',${JSON.stringify(priorAuth)})`);}catch{}c.ws.close();await ctx.close();
}
