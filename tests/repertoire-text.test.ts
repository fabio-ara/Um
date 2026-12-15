import {test} from 'node:test';
import assert from 'node:assert/strict';
import {captureAnchor,reconcileAnchor,concisePreview} from '../src/repertoire-text.ts';
test('âncora distingue pontos de código, edição interna e remoção ambígua',()=>{
 const before='Alvo primeiro. Alvo segundo.',a=captureAnchor(before,15,19);
 assert.equal(reconcileAnchor(before,'😀'+before,a).start,16);
 assert.equal(reconcileAnchor(before,'Alvo segundo.',captureAnchor(before,0,4)).state,'uncertain');
 assert.equal(reconcileAnchor('aaaaaaaa','aaaaaa',captureAnchor('aaaaaaaa',0,4)).state,'uncertain');
 assert.equal(reconcileAnchor('O marcador fica.','O marcaXdor fica.',captureAnchor('O marcador fica.',2,10)).state,'uncertain');
 assert.equal(captureAnchor('😀 oi',3,5).quote,'oi');
 assert.equal(reconcileAnchor('abcdef','abXcdef',captureAnchor('abcdef',2,5)).start,3);
 assert.equal(reconcileAnchor('ab','abb',captureAnchor('ab',0,2)).state,'uncertain');
});
test('prévia não corta palavra, emoji ou inventa antecedente',()=>{
 assert.equal(concisePreview('Ela estava lá.'),'');
 assert.equal(concisePreview('Cena curta. Depois uma história longa.',18),'Cena curta.…');
 assert.ok(!concisePreview('Oficina extraordinária e um 🌈 na janela.',18).includes('extraordiná…'));
});
