import type { QueuedOperation, Receipt } from "../contracts.ts";
import { AppError } from "../errors.ts";
import type {DataEpochs} from './data-epochs.ts';

const DB_NAME = "um-offline-v1";
const DB_VERSION = 2;
const STORES = ["operations", "records"] as const;
type StoreName = (typeof STORES)[number];

const STALE_CLAIM_MS = 120_000;

const OPERATION_STATES = new Set(["local", "pending", "confirmed", "error", "conflict", "uncertain"]);


type OperationRow = QueuedOperation & {
  key: string;
  queueOrder?: number;
  claimToken?: string;
  claimedAt?: number;
  /** Revoked payload removed; only its uncertain server receipt may be recovered. */
  receiptOnly?: boolean;
};

function operationOrder(a:OperationRow,b:OperationRow){
 return a.queueOrder!==undefined&&b.queueOrder!==undefined?a.queueOrder-b.queueOrder:a.createdAt.localeCompare(b.createdAt)||Number(a.arguments.expectedRevision||0)-Number(b.arguments.expectedRevision||0)||a.id.localeCompare(b.id);
}

export interface OfflineStore {
  enqueue(operation: QueuedOperation, records?: Record<string,unknown>): Promise<void>;
  operations(): Promise<QueuedOperation[]>;
  sync(
    send: (operation: QueuedOperation) => Promise<Receipt>,
    recover: (id: string) => Promise<Receipt | null>,
  ): Promise<void>;
  putRecord(id: string, value: unknown): Promise<void>;
  putRecordAtMemoryEpoch(id: string, value: unknown, epoch: number, expected?: {value:unknown}): Promise<boolean>;
  record(id: string): Promise<unknown | null>;
  clear(): Promise<void>;
  applyReset(epochs:DataEpochs): Promise<void>;
  discardRetained(id:string): Promise<void>;
  discardCourseReads(): Promise<void>;
  invalidateMemory(epoch:number): Promise<void>;
  recoverMemoryReceipts(recover:(id:string)=>Promise<Receipt|null>): Promise<boolean>;
  close(): void;
}

const locks = new Map<string, Promise<void>>();

function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = locks.get(key) ?? Promise.resolve();
  const run = previous.then(fn, fn);
  const guard = run.then(
    () => undefined,
    () => undefined,
  );
  locks.set(key, guard);
  guard.then(() => {
    if (locks.get(key) === guard) locks.delete(key);
  });
  return run;
}

function encodePart(value: string): string {
  return encodeURIComponent(value);
}

function partitionPrefix(accountId: string, profileId: string): string {
  return `a/${encodePart(accountId)}/p/${encodePart(profileId)}/`;
}

function accountPrefix(accountId: string): string {
  return `a/${encodePart(accountId)}/`;
}

function rangeForPrefix(prefix: string): IDBKeyRange {
  return IDBKeyRange.bound(prefix, `${prefix}\uffff`);
}

function fail(code: string, message: string, status = 400): never {
  throw new AppError(code, message, status);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isTerminal(state: string): boolean {
  return state === "confirmed" || state === "error" || state === "conflict";
}

function isStale(row: OperationRow, now: number): boolean {
  return typeof row.claimedAt !== "number" || now - row.claimedAt >= STALE_CLAIM_MS;
}

function isConfirmedReceipt(receipt: Receipt | null, id: string): receipt is Receipt {
  return Boolean(receipt && receipt.operationId === id && receipt.status === "confirmed");
}

function messageOf(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  const value = error as Record<string, unknown> | null;
  return typeof value?.message === "string" && value.message ? value.message : String(error);
}

function classifyFailure(error: unknown): "conflict" | "error" | "uncertain" {
  const value = error as Record<string, unknown> | null;
  const code = typeof value?.code === "string" ? value.code : undefined;
  const status = typeof value?.status === "number" ? value.status : undefined;
  if (code === "CONFLICT" || status === 409) return "conflict";
  if (code === "NOT_FOUND" || status && status>=400&&status<500&&status!==429) return "error";
  return "uncertain";
}

function publicOperation(row: OperationRow): QueuedOperation {
  const operation: QueuedOperation = {
    id: row.id,
    accountId: row.accountId,
    profileId: row.profileId,
    task: row.task,
    arguments: row.arguments,
    state: row.state,
    createdAt: row.createdAt,
  };
  if (typeof row.error === "string") operation.error = row.error;
  if(row.retainedAfterReset)operation.retainedAfterReset=true;
  return operation;
}

function sameIntent(a: Pick<QueuedOperation, "task" | "arguments">, b: Pick<QueuedOperation, "task" | "arguments">): boolean {
  return a.task === b.task && JSON.stringify(a.arguments) === JSON.stringify(b.arguments);
}

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") fail("IDB_UNAVAILABLE", "IndexedDB is not available", 500);
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      if(event.oldVersion===1){
        // Keep valid queued intentions byte for byte. Unsupported submissions are
        // retained for the owner to read, never transmitted to a different contract.
        const tx=request.transaction!;
        const ops=tx.objectStore('operations').openCursor();
        ops.onsuccess=()=>{
          const c=ops.result;if(!c)return;
          const row=c.value as OperationRow;
          if(!['questionnaire_draft','questionnaire_submit','course_study_event','discourse_save'].includes(row.task)){
            if(row.state==='confirmed')c.delete();
            else c.update({...row,state:'conflict',retainedAfterReset:true,claimToken:undefined,claimedAt:undefined,error:'Alteração anterior à atualização. Confira o conteúdo neste aparelho.'});
          }
          c.continue();
        };
        const records=tx.objectStore('records').openCursor();
        records.onsuccess=()=>{
          const c=records.result;if(!c)return;
          const name=String(c.key).split('/r/')[1]||'';
          if(name.includes('workspace:')||name.includes('guided-')){
            const id=crypto.randomUUID(),parts=String(c.key).split('/');
            tx.objectStore('operations').put({key:parts.slice(0,4).join('/')+'/o/'+id,id,accountId:decodeURIComponent(parts[1]),profileId:decodeURIComponent(parts[3]),state:'conflict',retainedAfterReset:true,task:'repertoire_apply',arguments:{value:c.value.value},createdAt:new Date().toISOString()});
            c.delete();
          }else if(name.startsWith('course-cache:')&&!/^course-cache:(course_|questionnaire_|group_|discourse_)/.test(name))c.delete();
          c.continue();
        };
      }
      for(const store of ['packages','heads'])if(db.objectStoreNames.contains(store))db.deleteObjectStore(store);
      for (const store of STORES) {
        if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: "key" });
      }
    };
    request.onsuccess = () => {request.result.onversionchange=()=>request.result.close();resolve(request.result);};
    request.onerror = () => reject(request.error ?? new AppError("IDB_OPEN_FAILED", "could not open IndexedDB", 500));
    request.onblocked = () => reject(new AppError("IDB_BLOCKED", "IndexedDB upgrade blocked", 500));
  });
}

class OfflineStoreImpl implements OfflineStore {
  private readonly db: IDBDatabase;
  private readonly accountId: string;
  private readonly profileId: string;
  private readonly prefix: string;
  private closed = false;

  constructor(db: IDBDatabase, accountId: string, profileId: string) {
    this.db = db;
    this.accountId = accountId;
    this.profileId = profileId;
    this.prefix = partitionPrefix(accountId, profileId);
  }

  private assertOpen(): void {
    if (this.closed) fail("STORE_CLOSED", "offline store is closed", 409);
  }

  private operationKey(id: string): string {
    return `${this.prefix}o/${encodePart(id)}`;
  }

  private recordKey(id: string): string {
    return `${this.prefix}r/${encodePart(id)}`;
  }

  private transaction<T>(
    stores: StoreName[],
    mode: IDBTransactionMode,
    run: (tx: IDBTransaction) => T,
  ): Promise<T> {
    this.assertOpen();
    return new Promise<T>((resolve, reject) => {
      let result!: T;
      const tx = this.db.transaction(stores, mode);
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error ?? new AppError("TX_ABORTED", "transaction aborted", 500));
      tx.onerror = () => reject(tx.error ?? new AppError("TX_FAILED", "transaction failed", 500));
      try {
        result = run(tx);
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        reject(error);
      }
    });
  }

  private getOne(store: StoreName, key: string): Promise<unknown | null> {
    this.assertOpen();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, "readonly");
      const request = tx.objectStore(store).get(key);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error ?? new AppError("READ_FAILED", "read failed", 500));
    });
  }

  private getAll(store: StoreName): Promise<Record<string, unknown>[]> {
    this.assertOpen();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, "readonly");
      const request = tx.objectStore(store).getAll(rangeForPrefix(this.prefix));
      request.onsuccess = () => resolve((request.result ?? []) as Record<string, unknown>[]);
      request.onerror = () => reject(request.error ?? new AppError("READ_FAILED", "read failed", 500));
    });
  }

  enqueue = async (operation: QueuedOperation, records:Record<string,unknown>={}): Promise<void> => {
    this.assertOpen();
    const raw = operation as unknown as Record<string, unknown>;
    if (!isPlainObject(raw)) fail("INVALID_OPERATION", "operation must be an object");
    if (!isNonEmptyString(raw.id)) fail("INVALID_OPERATION", "operation id is required");
    if (raw.accountId !== this.accountId) fail("ACCOUNT_MISMATCH", "operation belongs to another account", 403);
    if (raw.profileId !== this.profileId) fail("PROFILE_MISMATCH", "operation belongs to another profile", 403);
    if (!isNonEmptyString(raw.task)) fail("INVALID_OPERATION", "operation task is required");
    if (!isPlainObject(raw.arguments)) fail("INVALID_OPERATION", "operation arguments are required");
    if (!isNonEmptyString(raw.createdAt)) fail("INVALID_OPERATION", "operation createdAt is required");
    if (typeof raw.state !== "string" || !OPERATION_STATES.has(raw.state)) {
      fail("INVALID_OPERATION", "operation state is invalid");
    }
    if (raw.error !== undefined && typeof raw.error !== "string") {
      fail("INVALID_OPERATION", "operation error must be a string");
    }

    const id = raw.id;
    const key = this.operationKey(id);
    const next: OperationRow = {
      key,
      id,
      accountId: this.accountId,
      profileId: this.profileId,
      task: raw.task,
      arguments: raw.arguments,
      state: raw.state as QueuedOperation["state"],
      createdAt: raw.createdAt,
    };
    if (typeof raw.error === "string") next.error = raw.error;
    const intent = { task: next.task, arguments: next.arguments };

    await withLock(
      this.prefix,
      () =>
        new Promise<void>((resolve, reject) => {
          const tx = this.db.transaction(["operations","records"], "readwrite");
          const store = tx.objectStore("operations");
          let conflict: AppError | null = null;
          const request = store.get(key);
          request.onsuccess = () => {
            const existing = request.result as OperationRow | undefined;
            if (!existing) {
              // Persist insertion order in the same IDB transaction as the intent.
              // UUID order and wall-clock time cannot preserve offline dependencies.
              const recordStore=tx.objectStore('records'),clockKey=this.recordKey('internal:queue-order'),clock=recordStore.get(clockKey);
              const append=(last:number)=>{next.queueOrder=last+1;store.put(next);for(const [recordId,value]of Object.entries(records))recordStore.put({key:this.recordKey(recordId),id:recordId,value});recordStore.put({key:clockKey,value:next.queueOrder});};
              clock.onsuccess=()=>{
                if(Number.isSafeInteger(clock.result?.value)){append(clock.result.value);return;}
                // Upgrade existing partitions without deleting their pending writes.
                // A privacy purge may remove the counter, but not the ordering metadata.
                const previous=store.getAll(rangeForPrefix(this.prefix));
                previous.onsuccess=()=>{const rows=(previous.result as OperationRow[]).sort(operationOrder);let last=0;for(const row of rows){last=Math.max(last+1,row.queueOrder??0);if(row.queueOrder!==last)store.put({...row,queueOrder:last});}append(last);};
              };
              return;
            }
            if (!sameIntent(existing, intent)) {
              conflict = new AppError("OPERATION_CONFLICT", "operation id reused with different intent", 409);
              try {
                tx.abort();
              } catch {
                // ignore
              }
              return;
            }
            // Same intent: keep the stored state, including confirmed/error.
          };
          request.onerror = () => {
            try {
              tx.abort();
            } catch {
              // ignore
            }
            reject(request.error ?? new AppError("ENQUEUE_FAILED", "enqueue failed", 500));
          };
          tx.oncomplete = () => resolve();
          tx.onabort = () => reject(conflict ?? tx.error ?? new AppError("TX_ABORTED", "transaction aborted", 500));
          tx.onerror = () => {
            if (!conflict) reject(tx.error ?? new AppError("TX_FAILED", "transaction failed", 500));
          };
        }),
    );
  };

  operations = async (): Promise<QueuedOperation[]> => {
    this.assertOpen();
    return withLock(this.prefix, async () => {
      const rows = (await this.getAll("operations")) as unknown as OperationRow[];
      rows.sort(operationOrder);
      return rows.map(publicOperation);
    });
  };

  private claim(
    key: string,
    token: string,
    now: number,
  ): Promise<{ status: "claimed" | "busy" | "done"; previouslyClaimed: boolean }> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction("operations", "readwrite");
      const store = tx.objectStore("operations");
      let outcome: { status: "claimed" | "busy" | "done"; previouslyClaimed: boolean } = {
        status: "busy",
        previouslyClaimed: false,
      };
      const request = store.get(key);
      request.onsuccess = () => {
        const current = request.result as OperationRow | undefined;
        if (!current) {
          outcome = { status: "done", previouslyClaimed: false };
          return;
        }
        if (isTerminal(current.state)) {
          outcome = { status: "done", previouslyClaimed: false };
          return;
        }
        const previouslyClaimed = typeof current.claimToken === "string";
        if (previouslyClaimed && !isStale(current, now)) {
          outcome = { status: "busy", previouslyClaimed: true };
          return;
        }
        store.put({ ...current, claimToken: token, claimedAt: now });
        outcome = { status: "claimed", previouslyClaimed };
      };
      request.onerror = () => {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        reject(request.error ?? new AppError("CLAIM_FAILED", "claim failed", 500));
      };
      tx.oncomplete = () => resolve(outcome);
      tx.onabort = () => reject(tx.error ?? new AppError("TX_ABORTED", "transaction aborted", 500));
      tx.onerror = () => reject(tx.error ?? new AppError("TX_FAILED", "transaction failed", 500));
    });
  }

  private settle(
    key: string,
    token: string,
    state: QueuedOperation["state"],
    error?: string,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction("operations", "readwrite");
      const store = tx.objectStore("operations");
      const request = store.get(key);
      request.onsuccess = () => {
        const current = request.result as OperationRow | undefined;
        if (!current || current.claimToken !== token) return;
        const {
          claimToken: _claimToken,
          claimedAt: _claimedAt,
          ...rest
        } = current;
        const next: OperationRow = { ...rest, state };
        if (state === "confirmed" && current.task === "repertoire_apply") {
          next.arguments = { operationId: next.id };
          next.receiptOnly = true;
        }
        if (error !== undefined) next.error = error;
        else delete next.error;
        store.put(next);
      };
      request.onerror = () => {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        reject(request.error ?? new AppError("SETTLE_FAILED", "settle failed", 500));
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new AppError("TX_ABORTED", "transaction aborted", 500));
      tx.onerror = () => reject(tx.error ?? new AppError("TX_FAILED", "transaction failed", 500));
    });
  }

  /** A receipt can explain a local epoch transition. Only independent, never
   * sent bank answers may follow it; dependent/uncertain payloads stay guarded. */
  private acceptMemoryReceipt(row:OperationRow,receipt:Receipt):Promise<void>{
    const result=receipt.result as {profileId?:string;itemId?:string;parentId?:string;epoch?:number};
    const before=Number(row.arguments.expectedEpoch),after=result?.epoch;
    const matches=row.task==='questionnaire_submit';
    if(!matches||row.receiptOnly||!isConfirmedReceipt(receipt,row.id)||result?.profileId!==this.profileId||!Number.isSafeInteger(before)||typeof after!=='number'||!Number.isSafeInteger(after)||after<=before)return Promise.resolve();
    return this.transaction([...STORES],'readwrite',tx=>{
      const records=tx.objectStore('records'),read=records.get(this.recordKey('memory-epoch'));
      read.onsuccess=()=>{
        if(read.result?.value!==before)return; // An unexplained/remote change is never rebased.
        const generation=records.get(this.recordKey('data-epochs'));
        generation.onsuccess=()=>{if(generation.result)records.put(generation.result);};
        for(const name of ['records'] as const)tx.objectStore(name).delete(rangeForPrefix(this.prefix));
        records.put({key:this.recordKey('memory-epoch'),value:after});
        const cursor=tx.objectStore('operations').openCursor(rangeForPrefix(this.prefix));
        cursor.onsuccess=()=>{const c=cursor.result;if(!c)return;const next=c.value as OperationRow;
          if(next.retainedAfterReset){c.continue();return;}
          if(next.id===row.id)c.update({...next,state:'confirmed',arguments:{operationId:next.id},receiptOnly:true,claimToken:undefined,claimedAt:undefined,error:undefined});
          else if(['questionnaire_draft','questionnaire_submit','discourse_save'].includes(next.task)&&Number(next.arguments.expectedEpoch??-1)<after){
            c.update({...next,arguments:{operationId:next.id},state:next.state==='confirmed'?'confirmed':isTerminal(next.state)?'conflict':'uncertain',receiptOnly:true,error:next.state==='confirmed'?undefined:'Uma referência ou autorização mudou. Confira sua resposta antes de reenviar.',claimToken:undefined,claimedAt:undefined});
          }c.continue();
        };
      };
    });
  }

  recoverMemoryReceipts=async(recover:(id:string)=>Promise<Receipt|null>):Promise<boolean>=>{
    this.assertOpen();
    return withLock(this.prefix,async()=>{
      const rows=((await this.getAll('operations')) as unknown as OperationRow[]).sort(operationOrder);
      for(const row of rows){
        if(isTerminal(row.state)||!['questionnaire_draft','questionnaire_submit','discourse_save'].includes(row.task)||row.receiptOnly)continue;
        if(row.state==='uncertain'||row.claimToken){
          const receipt=await recover(row.id);
          if(receipt&&isConfirmedReceipt(receipt,row.id))await this.acceptMemoryReceipt(row,receipt);
          else if(row.claimToken&&!isStale(row,Date.now()))return false;
        }
      }
      return true;
    });
  };

  sync = async (
    send: (operation: QueuedOperation) => Promise<Receipt>,
    recover: (id: string) => Promise<Receipt | null>,
  ): Promise<void> => {
    this.assertOpen();
    if (typeof send !== "function" || typeof recover !== "function") {
      fail("INVALID_ARGUMENT", "send and recover are required");
    }
    await withLock(this.prefix, async () => {
      const rows = ((await this.getAll("operations")) as unknown as OperationRow[]).sort(operationOrder);
      for (const snapshot of rows) {
        // A prior confirmed memory write may have advanced independent drafts.
        const row=await this.getOne('operations',snapshot.key) as OperationRow|null;
        if(!row)continue;
        if (isTerminal(row.state)) continue;
        // Another tab owns the earlier write. Its receipt is a causal barrier.
        if (typeof row.claimToken === "string" && !isStale(row, Date.now())) break;

        const id = row.id;
        const key = this.operationKey(id);
        const token =
          typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
        const claim = await this.claim(key, token, Date.now());
        if (claim.status === "busy") break;
        if (claim.status !== "claimed") continue;

        const mustRecoverFirst = row.state === "uncertain" || claim.previouslyClaimed;
        let failure: unknown = null;

        try {
          if (mustRecoverFirst) {
            const recovered = await recover(id);
            if (recovered !== null) {
              if (!isConfirmedReceipt(recovered, id)) {
                fail("BAD_RECEIPT", "recovered receipt does not confirm the operation", 502);
              }
              await this.acceptMemoryReceipt(row,recovered);
              await this.settle(key, token, "confirmed");
              continue;
            }
          }
          if (row.receiptOnly) {
            await this.settle(key, token, "conflict", "A alteração antiga não foi confirmada. Reabra a preparação antes de responder novamente.");
            continue;
          }
          const receipt = await send(publicOperation(row));
          if (!isConfirmedReceipt(receipt, id)) {
            fail("BAD_RECEIPT", "receipt does not confirm the operation", 502);
          }
          await this.acceptMemoryReceipt(row,receipt);
        } catch (error) {
          failure = error;
        }

        if (failure !== null) {
          const state=classifyFailure(failure);
          await this.settle(key, token, state, messageOf(failure));
          if(state==='uncertain')break; // Recover this receipt before dependent writes.
          continue;
        }
        await this.settle(key, token, "confirmed");
      }
    });
  };

  putRecord = async (id: string, value: unknown): Promise<void> => {
    this.assertOpen();
    if (!isNonEmptyString(id)) fail("INVALID_RECORD_ID", "record id is required");
    const key = this.recordKey(id);
    await withLock(this.prefix, () =>
      this.transaction(["records"], "readwrite", (tx) => {
        tx.objectStore("records").put({ key, id, value });
      }),
    );
  };

  /** A response that began before revocation must not repopulate the cache.
   * Compare and write in the same transaction used by invalidation. */
  putRecordAtMemoryEpoch = async (id:string,value:unknown,epoch:number,expected?:{value:unknown}):Promise<boolean> => {
    this.assertOpen();
    if(!isNonEmptyString(id))fail('INVALID_RECORD_ID','record id is required');
    let written=false;
    await withLock(this.prefix,()=>{
      this.assertOpen();
      return this.transaction(['records'],'readwrite',tx=>{
        const records=tx.objectStore('records'),read=records.get(this.recordKey('memory-epoch'));
        read.onsuccess=()=>{
          if(this.closed||read.result?.value!==epoch)return;
          const write=()=>{records.put({key:this.recordKey(id),id,value});written=true;};
          if(expected){
            const current=records.get(this.recordKey(id));
            current.onsuccess=()=>{if(JSON.stringify(current.result?.value??null)===JSON.stringify(expected.value))write();};
          }else write();
        };
      });
    });
    return written;
  };

  record = async (id: string): Promise<unknown | null> => {
    this.assertOpen();
    if (!isNonEmptyString(id)) fail("INVALID_RECORD_ID", "record id is required");
    const row = (await this.getOne("records", this.recordKey(id))) as Record<string, unknown> | null;
    return row ? row.value : null;
  };

  clear = async (): Promise<void> => {
    this.assertOpen();
    await withLock(this.prefix, () =>
      this.transaction([...STORES], "readwrite", (tx) => {
        const range = rangeForPrefix(this.prefix);
        for (const store of STORES) tx.objectStore(store).delete(range);
      }),
    );
  };

  /** Retire pre-cutoff copies; hold later local intentions without rebasing or
   * sending them. Client time is a retention hint, never write authorization. */
  applyReset=async(epochs:DataEpochs):Promise<void>=>{
    this.assertOpen();const cutoff=Date.parse(epochs.resetCutoffs?.[this.profileId]??'');
    await withLock(this.prefix,()=>this.transaction([...STORES],'readwrite',tx=>{
      const records=tx.objectStore('records'),read=records.get(this.recordKey('data-epochs'));
      read.onsuccess=()=>{
        if(Number(read.result?.value?.profiles?.[this.profileId]??0)>Number(epochs.profiles[this.profileId]??0))return;
        for(const name of ['records'] as const)tx.objectStore(name).delete(rangeForPrefix(this.prefix));
        records.put({key:this.recordKey('data-epochs'),value:epochs});
        const cursor=tx.objectStore('operations').openCursor(rangeForPrefix(this.prefix));
        cursor.onsuccess=()=>{const c=cursor.result;if(!c)return;const row=c.value as OperationRow;
          const afterCutoff=!Number.isFinite(cutoff)||!Number.isFinite(Date.parse(row.createdAt))||Date.parse(row.createdAt)>cutoff;
          if(row.state!=='confirmed'&&afterCutoff&&Object.keys(row.arguments).length>1)c.update({...row,state:'conflict',retainedAfterReset:true,claimToken:undefined,claimedAt:undefined,error:'Rascunho posterior ao corte preservado somente neste aparelho. Confira antes de copiar para uma resposta nova.'});
          else c.delete();c.continue();
        };
      };
    }));
  };
  discardRetained=async(id:string):Promise<void>=>{
    await withLock(this.prefix,()=>this.transaction(['operations'],'readwrite',tx=>{
      const store=tx.objectStore('operations'),read=store.get(this.operationKey(id));
      read.onsuccess=()=>{if(read.result?.retainedAfterReset)store.delete(this.operationKey(id));};
    }));
  };

  discardCourseReads = async (): Promise<void> => {
    this.assertOpen();
    await withLock(this.prefix,()=>this.transaction(['records'],'readwrite',tx=>{
      tx.objectStore('records').delete(rangeForPrefix(this.recordKey('course-cache:')));
      tx.objectStore('records').delete(this.recordKey('course-tabs'));
    }));
  };

  /** A server revocation is checked before replay. Remove local copies and
   * stale personal payloads atomically; keep unrelated study events. */
  invalidateMemory = async (epoch:number): Promise<void> => {
    this.assertOpen();
    await withLock(this.prefix,()=>this.transaction([...STORES],'readwrite',tx=>{
      const prior=tx.objectStore('records').get(this.recordKey('memory-epoch'));
      prior.onsuccess=()=>{
      // A delayed epoch check from another tab cannot undo a newer revocation.
      if(Number(prior.result?.value??-1)>epoch)return;
      // This is a minimal anti-replay marker, not personal context. Retain it
      // when consent changes; only a full scoped reset/logout clears it.
      const generation=tx.objectStore('records').get(this.recordKey('data-epochs'));
      generation.onsuccess=()=>{if(generation.result)tx.objectStore('records').put(generation.result);};
      for(const name of ['records'] as const)tx.objectStore(name).delete(rangeForPrefix(this.prefix));
      tx.objectStore('records').put({key:this.recordKey('memory-epoch'),value:epoch});
      const cursor=tx.objectStore('operations').openCursor(rangeForPrefix(this.prefix));
      cursor.onsuccess=()=>{const c=cursor.result;if(!c)return;const row=c.value as OperationRow;
        if(row.retainedAfterReset){c.continue();return;}
        if(['questionnaire_draft','questionnaire_submit','discourse_save'].includes(row.task)&&Number(row.arguments.expectedEpoch??-1)<epoch){
          c.update({...row,arguments:{operationId:row.id},state:row.state==='confirmed'?'confirmed':isTerminal(row.state)?'conflict':'uncertain',receiptOnly:true,error:row.state==='confirmed'?undefined:'Uma referência ou autorização mudou. A cópia antiga foi retirada; confira o recibo antes de responder novamente.',claimToken:undefined,claimedAt:undefined});
        }c.continue();
      };
      };
    }));
  };

  /** Permission changes remove prepared content without touching notes, form
   * drafts, attempts or pending operations. */
  close = (): void => {
    if (this.closed) return;
    this.closed = true;
    this.db.close();
  };
}

export async function openOffline(accountId: string, profileId: string): Promise<OfflineStore> {
  if (!isNonEmptyString(accountId)) fail("INVALID_ACCOUNT", "accountId is required");
  if (!isNonEmptyString(profileId)) fail("INVALID_PROFILE", "profileId is required");
  const db = await openDb();
  return new OfflineStoreImpl(db, accountId, profileId);
}

export async function clearAccount(accountId: string): Promise<void> {
  if (!isNonEmptyString(accountId)) fail("INVALID_ACCOUNT", "accountId is required");
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([...STORES], "readwrite");
      const range = rangeForPrefix(accountPrefix(accountId));
      for (const store of STORES) tx.objectStore(store).delete(range);
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new AppError("TX_ABORTED", "transaction aborted", 500));
      tx.onerror = () => reject(tx.error ?? new AppError("TX_FAILED", "transaction failed", 500));
    });
  } finally {
    db.close();
  }
}
