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

test("atualização v1 e v2 limpa o legado e preserva intenções, estudo e barreiras de reset", async ({ page }) => {
  await boot(page);
  const result = await page.evaluate(async () => {
    const H = (window as unknown as Record<string, any>).__offlineTest;
    const offline = await H.load();
    const dbName = "um-offline-v1";
    const account = "legacy account/1";
    const profile = "legacy profile/1";
    const createdAt = "2026-12-20T12:00:00.000Z";
    const prefix = `a/${encodeURIComponent(account)}/p/${encodeURIComponent(profile)}`;
    const opKey = (id: string) => `${prefix}/o/${encodeURIComponent(id)}`;
    const recordKey = (id: string) => `${prefix}/r/${encodeURIComponent(id)}`;
    const operation = (id: string, task: string, state: string, args: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
      key: opKey(id), id, accountId: account, profileId: profile, task, arguments: args, state, createdAt, ...extra,
    });
    const record = (id: string, value: unknown) => ({ key: recordKey(id), id, value });
    const operations = [
      operation("current-repertoire", "repertoire_apply", "pending", {
        operationId: "current-repertoire", profileId: profile,
        changes: [{ id: "entry-1", kind: "relato", expectedRevision: 1, body: { titulo: "Registro", texto: "Texto atual" } }],
      }, { queueOrder: 1 }),
      operation("current-study", "course_study_event", "pending", {
        operationId: "current-study", courseId: "course-1", publicationRevision: 1, event: { kind: "visited", screenId: "screen-1" },
      }, { queueOrder: 2 }),
      operation("recoverable", "questionnaire_submit", "uncertain", {
        operationId: "recoverable", questionnaireId: "questionnaire-1", formRevision: 1, expectedEpoch: 2,
        answers: { q1: "Resposta pendente" }, origin: "account_app",
      }, { queueOrder: 3, claimToken: "claim-1", claimedAt: 100 }),
      operation("receipt", "repertoire_apply", "confirmed", { operationId: "receipt" }, { queueOrder: 4, receiptOnly: true }),
      operation("retained", "repertoire_apply", "conflict", {
        operationId: "retained", profileId: profile,
        changes: [{ id: "entry-2", kind: "relato", expectedRevision: 0, body: { titulo: "Depois", texto: "Rascunho posterior ao corte" } }],
      }, { queueOrder: 5, retainedAfterReset: true, error: "Rascunho posterior ao corte." }),
      operation("retired-memory", "memory_save", "pending", { operationId: "retired-memory" }, { queueOrder: 6 }),
      operation("retired-note", "note_save", "pending", { text: "Nota antiga" }, { queueOrder: 7 }),
      operation("retired-guided", "guided_answer_save", "conflict", { value: "Resposta guiada" }, { queueOrder: 8, retainedAfterReset: true }),
      operation("retired-form", "form_submit", "uncertain", { operationId: "retired-form" }, { queueOrder: 9, receiptOnly: true }),
      operation("invalid-repertoire", "repertoire_apply", "conflict", { value: { texto: "Conversão antiga" } }, { retainedAfterReset: true }),
    ];
    const records = [
      record("data-epochs", { account: 1, profiles: { [profile]: 2 }, resetCutoffs: { [profile]: "2026-12-19T00:00:00.000Z" } }),
      record("memory-epoch", 3),
      record("internal:queue-order", 5),
      record("course-tabs", [{ courseId: "course-1", screenId: "screen-2" }]),
      record("course-last-edition:course-1", "edition-1"),
      record("course-cache:course_study_get:" + JSON.stringify({ courseId: "course-1" }), { data: { visited: { a: true } } }),
      record("course-cache:questionnaire_get:" + JSON.stringify({ questionnaireId: "questionnaire-1" }), { id: "questionnaire-1" }),
      record("course-cache:repertoire_list:{}", { items: [{ old: true }] }),
      record("course-cache:memory_list:" + JSON.stringify({ profileId: profile }), { items: [{ old: true }] }),
      record("course-cache:guided_reference_list:" + JSON.stringify({ profileId: profile }), { items: [{ old: true }] }),
      record("guided-workspace", { drafts: { old: true } }),
      record("concrete-workspace:2", { inventories: { old: true } }),
      record("explanation-draft:old", { text: "antigo" }),
      record("receipt:old-operation", { confirmed: true }),
      record("intent:create-self", { operationId: "intent-1", fields: { name: "Perfil local" }, self: true }),
    ];
    const deleteDatabase = () => new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(dbName);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Exclusão do banco de fixture bloqueada."));
    });
    const seed = (version: number) => new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(dbName, version);
      request.onupgradeneeded = () => {
        const db = request.result;
        const names = version === 1 ? ["packages", "heads", "operations", "records"] : ["operations", "records"];
        for (const name of names) db.createObjectStore(name, { keyPath: "key" });
        const tx = request.transaction!;
        for (const row of operations) tx.objectStore("operations").put(row);
        for (const row of records) tx.objectStore("records").put(row);
        if (version === 1) {
          tx.objectStore("packages").put({ key: `${prefix}/k/common/old`, accountId: account, profileId: profile });
          tx.objectStore("heads").put({ key: `${prefix}/h/common/old`, scope: "common", projectId: "old", revision: 1, installedAt: 1 });
        }
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => { request.result.close(); resolve(); };
    });
    const results = [];
    for (const legacyVersion of [1, 2]) {
      await deleteDatabase();
      await seed(legacyVersion);
      const store = await offline.openOffline(account, profile);
      const keptOperations = (await store.operations()).map((op: any) => ({ id: op.id, task: op.task, state: op.state, retained: op.retainedAfterReset === true }));
      const kept = {
        dataEpochs: await store.record("data-epochs") !== null,
        memoryEpoch: await store.record("memory-epoch"),
        queueOrder: await store.record("internal:queue-order"),
        tabs: await store.record("course-tabs") !== null,
        lastEdition: await store.record("course-last-edition:course-1"),
        studyCache: await store.record("course-cache:course_study_get:" + JSON.stringify({ courseId: "course-1" })) !== null,
        questionnaireCache: await store.record("course-cache:questionnaire_get:" + JSON.stringify({ questionnaireId: "questionnaire-1" })) !== null,
        createSelf: await store.record("intent:create-self") !== null,
      };
      const removed = {
        repertoire: await store.record("course-cache:repertoire_list:{}") === null,
        incompatibleMemory: await store.record("course-cache:memory_list:" + JSON.stringify({ profileId: profile })) === null,
        incompatibleGuided: await store.record("course-cache:guided_reference_list:" + JSON.stringify({ profileId: profile })) === null,
        guidedWorkspace: await store.record("guided-workspace") === null,
        concreteWorkspace: await store.record("concrete-workspace:2") === null,
        explanationDraft: await store.record("explanation-draft:old") === null,
        oldReceipt: await store.record("receipt:old-operation") === null,
      };
      store.close();
      const storage = await new Promise<{ version: number; stores: string[]; rawOperations: number; rawRecords: number }>((resolve, reject) => {
        const request = indexedDB.open(dbName);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction(["operations", "records"]);
          const opCount = tx.objectStore("operations").count();
          const recCount = tx.objectStore("records").count();
          tx.oncomplete = () => {
            const info = { version: db.version, stores: [...db.objectStoreNames].sort(), rawOperations: opCount.result, rawRecords: recCount.result };
            db.close();
            resolve(info);
          };
          tx.onerror = () => { db.close(); reject(tx.error); };
        };
      });
      results.push({ legacyVersion, keptOperations, kept, removed, storage });
      await deleteDatabase();
    }
    return results;
  });

  for (const scenario of result) {
    expect(scenario.storage).toEqual({ version: 3, stores: ["operations", "records"], rawOperations: 5, rawRecords: 8 });
    expect(scenario.keptOperations).toEqual([
      { id: "current-repertoire", task: "repertoire_apply", state: "pending", retained: false },
      { id: "current-study", task: "course_study_event", state: "pending", retained: false },
      { id: "recoverable", task: "questionnaire_submit", state: "uncertain", retained: false },
      { id: "receipt", task: "repertoire_apply", state: "confirmed", retained: false },
      { id: "retained", task: "repertoire_apply", state: "conflict", retained: true },
    ]);
    expect(scenario.kept).toEqual({ dataEpochs: true, memoryEpoch: 3, queueOrder: 5, tabs: true, lastEdition: "edition-1", studyCache: true, questionnaireCache: true, createSelf: true });
    expect(scenario.removed).toEqual({ repertoire: true, incompatibleMemory: true, incompatibleGuided: true, guidedWorkspace: true, concreteWorkspace: true, explanationDraft: true, oldReceipt: true });
  }
});
