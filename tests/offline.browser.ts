import { expect, test, type Page } from "@playwright/test";

test('resposta em voo não grava cache depois de revogação ou limpeza de outra aba',async({page,context})=>{
 await boot(page);const other=await context.newPage();await boot(other);
 await page.evaluate(async()=>{const s=await (await (window as any).__offlineTest.load()).openOffline('cache-epoch','person');await s.putRecord('memory-epoch',2);(window as any).epochStore=s;});
 await other.evaluate(async()=>{const s=await (await (window as any).__offlineTest.load()).openOffline('cache-epoch','person');await s.invalidateMemory(3);s.close();});
 await page.evaluate(async()=>{const s=(window as any).epochStore;await s.invalidateMemory(2);});
 expect(await page.evaluate(async()=>await (window as any).epochStore.record('memory-epoch'))).toBe(3);
 expect(await page.evaluate(async()=>{const s=(window as any).epochStore;return {saved:await s.putRecordAtMemoryEpoch('questionnaire','old private response',2),value:await s.record('questionnaire')};})).toEqual({saved:false,value:null});
 expect(await page.evaluate(async()=>{const s=(window as any).epochStore;return await s.putRecordAtMemoryEpoch('questionnaire','new authorized response',3);})).toBe(true);
 await other.evaluate(async()=>{const s=await (await (window as any).__offlineTest.load()).openOffline('cache-epoch','person');await s.clear();s.close();});
 expect(await page.evaluate(async()=>{const s=(window as any).epochStore,result={saved:await s.putRecordAtMemoryEpoch('questionnaire','response after logout',3),value:await s.record('questionnaire')};s.close();return result;})).toEqual({saved:false,value:null});
 await other.close();
});

test('duas abas não ultrapassam uma operação ainda reclamada pela outra',async({page,context})=>{
 await boot(page);const second=await context.newPage();await boot(second);
 await page.evaluate(async()=>{
  const t=(window as any).__offlineTest,s=await (await t.load()).openOffline('tabs-causal','profile');
  await s.enqueue(t.operation('first','tabs-causal','profile','course_study_event'));
  await s.enqueue(t.operation('second','tabs-causal','profile','course_study_event'));
  (window as any).releaseQueue=null;(window as any).queueStarted=false;
  (window as any).syncPromise=s.sync(async(o:any)=>{if(o.id==='first'){(window as any).queueStarted=true;await new Promise<void>(resolve=>(window as any).releaseQueue=resolve);}return t.receipt(o.id);},async()=>null).then(()=>s.close());
 });
 await expect.poll(()=>page.evaluate(()=>(window as any).queueStarted)).toBe(true);
 const sent=await second.evaluate(async()=>{const t=(window as any).__offlineTest,s=await (await t.load()).openOffline('tabs-causal','profile'),sent:string[]=[];await s.sync(async(o:any)=>{sent.push(o.id);return t.receipt(o.id);},async()=>null);s.close();return sent;});
 expect(sent).toEqual([]);
 const states=await page.evaluate(async()=>{(window as any).releaseQueue();await (window as any).syncPromise;const t=(window as any).__offlineTest,s=await (await t.load()).openOffline('tabs-causal','profile'),states=(await s.operations()).map((o:any)=>[o.id,o.state]);await s.clear();s.close();return states;});
 expect(states).toEqual([['first','confirmed'],['second','confirmed']]);await second.close();
});

test('replay mantém a ordem de inserção, inclusive com UUID invertido, relógio recuado e contador removido',async({page})=>{
 await boot(page);
 const result=await page.evaluate(async()=>{
  const t=(window as any).__offlineTest,{openOffline}=await t.load(),s=await openOffline('order-account','order-profile');
  const first={...t.operation('z-visited','order-account','order-profile','course_study_event'),createdAt:'2026-12-01T12:00:00Z'};
  await s.enqueue(first);await s.enqueue({...first,id:'a-position'});
  await s.invalidateMemory(1);
  await s.enqueue({...first,id:'b-retrieval',createdAt:'2026-11-30T12:00:00Z'});
  const listed=(await s.operations()).map((o:any)=>o.id),sent:string[]=[];
  await s.sync(async(o:any)=>{sent.push(o.id);return t.receipt(o.id);},async()=>null);
  await s.clear();s.close();return {listed,sent};
 });expect(result).toEqual({listed:['z-visited','a-position','b-retrieval'],sent:['z-visited','a-position','b-retrieval']});
});

test('falha incerta recupera o recibo antes de enviar a operação dependente',async({page})=>{
 await boot(page);
 const result=await page.evaluate(async()=>{
  const t=(window as any).__offlineTest,{openOffline}=await t.load(),s=await openOffline('causal-account','causal-profile');
  await s.enqueue(t.operation('first','causal-account','causal-profile','course_study_event'));
  await s.enqueue(t.operation('second','causal-account','causal-profile','course_study_event'));
  const sent:string[]=[],recovered:string[]=[];
  await s.sync(async(o:any)=>{sent.push(o.id);throw new Error('transport lost');},async()=>null);
  await s.sync(async(o:any)=>{sent.push(o.id);return t.receipt(o.id);},async(id:string)=>{recovered.push(id);return t.receipt(id);});
  await s.clear();s.close();return {sent,recovered};
 });expect(result).toEqual({sent:['first','second'],recovered:['first']});
});

test('fila e projeção persistem atomicamente e repetição não reescreve a projeção',async({page})=>{
 await boot(page);
 const result=await page.evaluate(async()=>{
  const t=(window as any).__offlineTest,{openOffline}=await t.load(),s=await openOffline('atomic-account','atomic-profile');
  const op=t.operation('atomic-op','atomic-account','atomic-profile','note_save',{text:'original'});
  await s.enqueue(op,{'note:one':{text:'original'}});await s.enqueue(op,{'note:one':{text:'não deve substituir'}});
  let aborted=false;try{await s.enqueue({...op,id:'failed-op'},{'note:two':()=>{}});}catch{aborted=true;}
  const value={one:await s.record('note:one'),two:await s.record('note:two'),count:(await s.operations()).length,aborted};await s.clear();s.close();return value;
 });expect(result).toEqual({one:{text:'original'},two:null,count:1,aborted:true});
});

async function boot(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const moduleUrl = "/src/web/offline.ts";
    const errorsUrl = "/src/errors.ts";
    const scope = window as unknown as Record<string, any>;
    scope.__offlineTest = {
      load: () => import(moduleUrl),
      loadErrors: () => import(errorsUrl),
      enc: (text: string) => new TextEncoder().encode(text),
      dec: (bytes: Uint8Array) => new TextDecoder().decode(bytes),
      receipt: (operationId: string) => ({
        operationId,
        status: "confirmed",
        result: null,
        committedAt: new Date().toISOString(),
      }),
      operation(
        id: string,
        accountId: string,
        profileId: string,
        task: string,
        args: Record<string, unknown> = {},
        state = "pending",
      ) {
        return { id, accountId, profileId, task, arguments: args, state, createdAt: new Date().toISOString() };
      },
    };
  });
  await page.goto("/tests/browser-harness.html");
}

test("perda de resposta: recibo recuperado confirma sem segundo efeito", async ({ page }) => {
  await boot(page);
  const result = await page.evaluate(async () => {
    const H = (window as unknown as Record<string, any>).__offlineTest;
    const mod = await H.load();
    const account = `lost-${crypto.randomUUID()}`;
    const profile = "p1";
    const store = await mod.openOffline(account, profile);
    await store.enqueue(H.operation("op-1", account, profile, "create", { n: 1 }));

    let effects = 0;
    let secondSends = 0;
    let recoveries = 0;
    const applied = new Set<string>();

    const sendLost = async (operation: any) => {
      effects += 1;
      applied.add(operation.id);
      throw new TypeError("response lost");
    };
    const recover = async (id: string) => {
      recoveries += 1;
      return applied.has(id) ? H.receipt(id) : null;
    };

    await store.sync(sendLost, recover);
    const afterLoss = (await store.operations()).map((op: any) => op.state);

    const sendAgain = async (operation: any) => {
      secondSends += 1;
      effects += 1;
      return H.receipt(operation.id);
    };
    await store.sync(sendAgain, recover);
    const afterRecovery = (await store.operations()).map((op: any) => op.state);

    await store.sync(sendAgain, recover);
    const afterThird = (await store.operations()).map((op: any) => op.state);

    store.close();
    return { afterLoss, afterRecovery, afterThird, effects, secondSends, recoveries };
  });

  expect(result.afterLoss).toEqual(["uncertain"]);
  expect(result.afterRecovery).toEqual(["confirmed"]);
  expect(result.afterThird).toEqual(["confirmed"]);
  expect(result.effects).toBe(1);
  expect(result.secondSends).toBe(0);
  expect(result.recoveries).toBe(1);
});

test("sync repetido não reenvia confirmado e enqueue repetido conserva estado", async ({ page }) => {
  await boot(page);
  const result = await page.evaluate(async () => {
    const H = (window as unknown as Record<string, any>).__offlineTest;
    const mod = await H.load();
    const account = `repeat-${crypto.randomUUID()}`;
    const profile = "p1";
    const store = await mod.openOffline(account, profile);
    const operation = H.operation("op-1", account, profile, "create", { n: 1 });
    await store.enqueue(operation);

    let sends = 0;
    const send = async (op: any) => {
      sends += 1;
      return H.receipt(op.id);
    };
    const recover = async () => null;

    await store.sync(send, recover);
    await store.sync(send, recover);
    await store.enqueue(operation);

    let conflictCode = "";
    try {
      await store.enqueue({ ...operation, arguments: { n: 2 } });
    } catch (error: any) {
      conflictCode = error?.code ?? String(error);
    }

    const ops = (await store.operations()).map((op: any) => ({ id: op.id, state: op.state }));
    store.close();
    return { sends, conflictCode, ops };
  });

  expect(result.sends).toBe(1);
  expect(result.conflictCode).toBe("OPERATION_CONFLICT");
  expect(result.ops).toEqual([{ id: "op-1", state: "confirmed" }]);
});

test("AppError CONFLICT vira conflict, NOT_FOUND vira error e não são reenviados", async ({ page }) => {
  await boot(page);
  const result = await page.evaluate(async () => {
    const H = (window as unknown as Record<string, any>).__offlineTest;
    const mod = await H.load();
    const errors = await H.loadErrors();
    const account = `receipt-${crypto.randomUUID()}`;
    const profile = "p1";
    const store = await mod.openOffline(account, profile);
    await store.enqueue(H.operation("a", account, profile, "create"));
    await store.enqueue(H.operation("b", account, profile, "create"));

    let sends = 0;
    const send = async (op: any) => {
      sends += 1;
      if (op.id === "a") throw new errors.AppError("CONFLICT", "conflict", 409);
      throw new errors.AppError("NOT_FOUND", "missing", 404);
    };
    const recover = async () => null;

    await store.sync(send, recover);
    const first = (await store.operations()).map((op: any) => [op.id, op.state]);
    await store.sync(send, recover);
    const second = (await store.operations()).map((op: any) => [op.id, op.state]);
    store.close();
    return { sends, first, second };
  });

  expect(result.sends).toBe(2);
  expect(result.first).toEqual([
    ["a", "conflict"],
    ["b", "error"],
  ]);
  expect(result.second).toEqual(result.first);
});
