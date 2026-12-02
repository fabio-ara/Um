import {test} from 'node:test';
import assert from 'node:assert/strict';
import {groupObservedAt} from '../src/web/group-view.ts';

test('posição do grupo usa âncora do banco e monotônica para drift de ±2 min',()=>{
 const server=Date.parse('2030-01-01T12:00:00.000Z'),original=Date.now;
 try{
  Date.now=()=>server+120000;
  const anchor={serverMs:server+120000,monoMs:1000};
  assert.equal(groupObservedAt(anchor,1000),new Date(server+120000).toISOString());
  assert.equal(groupObservedAt(anchor,3500),new Date(server+122500).toISOString(),'foco monotônico preserva o relógio da autoridade');
  assert.equal(groupObservedAt(anchor,500),new Date(server+120000).toISOString(),'tempo monotônico anterior não recua a âncora');
  Date.now=()=>server-120000;
  const behind={serverMs:server-120000,monoMs:2000};
  assert.equal(groupObservedAt(behind,4000),new Date(server-118000).toISOString(),'host atrasado não altera a âncora');
 }finally{Date.now=original;}
});
