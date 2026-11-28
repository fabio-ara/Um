import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderCourseBlocks,renderCourseMarkdown} from '../src/web/course-renderer.ts';
test('formatação segura, representações e conteúdo malicioso',()=>{
 const out=renderCourseMarkdown('**Negrito** e *ênfase*.\n\n- Um\n- Dois\n\n```sql\nSELECT * FROM cursos;\n```\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n<script>alert(1)</script> [x](javascript:alert)');
 assert.match(out,/<strong>Negrito<\/strong>/);assert.match(out,/<ul>/);assert.match(out,/<table>/);assert.match(out,/<pre/);assert.ok(!out.includes('<script>'));assert.ok(!out.includes('href="javascript:'));
 const blocks=renderCourseBlocks([{type:'math',expression:'P(A ∩ B) = P(A) × P(B)',description:'Probabilidade de eventos independentes.'},{type:'diagram',url:'https://example.test/schema.png',alt:'Duas tabelas ligadas por uma chave.'},{type:'image',url:'javascript:alert(1)',alt:'Representação indisponível'}]);assert.match(blocks,/role="math"/);assert.match(blocks,/alt="Duas tabelas/);assert.ok(!blocks.includes('src="javascript:'));
});
