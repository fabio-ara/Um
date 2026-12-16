import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {iconButton} from '../src/web/dom.ts';
const control=(html:string)=>parseHTML(html).document.querySelector('button')!;
test('ação tem nome visível incluído no nome acessível, inclusive quando abreviado',()=>{
 const b=control(iconButton('edit','Editar a resposta selecionada','edit','',{visibleLabel:'Corrigir'}));assert.equal(b.textContent,'Corrigir');assert.ok(b.getAttribute('aria-label')!.includes(b.textContent!));assert.equal(b.type,'button');
});
test('símbolo desconhecido não transforma uma ação num botão sem texto',()=>{
 const b=control(iconButton('unknown-symbol','Abrir referência','open','',{iconOnly:true}));assert.equal(b.textContent,'Abrir referência');assert.equal(b.getAttribute('aria-label'),'Abrir referência');
});
test('rótulos são conteúdo escapado, não atributos ou elementos executáveis',()=>{
 const b=control(iconButton('edit','<img src=x onerror=alert(1)>','edit'));assert.equal(b.querySelectorAll('img').length,0);assert.equal(b.textContent,'<img src=x onerror=alert(1)>');
});
