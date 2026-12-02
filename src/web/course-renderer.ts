import {escapeHtml as esc} from './dom.ts';
import type {CourseBlock} from '../course-contracts.ts';
export type {CourseBlock} from '../course-contracts.ts';
const safeUrl=(url:string)=>{try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}};
function inline(text:string){
 const tokens:string[]=[];const token=(html:string)=>`\u0000${tokens.push(html)-1}\u0000`;
 let value=esc(text.replaceAll('\u0000',''));
 value=value.replace(/`([^`\n]+)`/g,(_,code)=>token(`<code>${code}</code>`));
 value=value.replace(/\[([^\]\n]+)\]\(([^\s)]+)\)/g,(_,label,url)=>{const decoded=url.replaceAll('&amp;','&');const safe=safeUrl(decoded);return safe?token(`<a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${label}</a>`):label;});
 value=value.replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g,'<em>$1</em>');
 return value.replace(/\u0000(\d+)\u0000/g,(_,i)=>tokens[Number(i)]);
}
export function renderCourseMarkdown(text:string):string{
 const lines=text.replaceAll('\r\n','\n').split('\n'),out:string[]=[];
 for(let i=0;i<lines.length;){
  const line=lines[i];if(!line.trim()){i++;continue;}
  if(/^```/.test(line)){const code:string[]=[];i++;while(i<lines.length&&!/^```/.test(lines[i]))code.push(lines[i++]);if(i<lines.length)i++;out.push(`<pre tabindex="0"><code>${esc(code.join('\n'))}</code></pre>`);continue;}
  if(/^#{1,4} /.test(line)){const level=Math.min(4,line.match(/^#+/)![0].length+1);out.push(`<h${level}>${inline(line.replace(/^#+ /,''))}</h${level}>`);i++;continue;}
  if(/^\s*([-*]|\d+\.) /.test(line)){const ordered=/^\s*\d+\./.test(line),items:string[]=[];while(i<lines.length&&/^\s*([-*]|\d+\.) /.test(lines[i]))items.push(`<li>${inline(lines[i++].replace(/^\s*([-*]|\d+\.) /,''))}</li>`);out.push(`<${ordered?'ol':'ul'}>${items.join('')}</${ordered?'ol':'ul'}>`);continue;}
  if(line.includes('|')&&i+1<lines.length&&/^\s*\|?\s*:?-{3,}/.test(lines[i+1])){const cells=(s:string)=>s.trim().replace(/^\||\|$/g,'').split('|').map(s=>s.trim());const heads=cells(line),rows:string[][]=[];i+=2;while(i<lines.length&&lines[i].includes('|'))rows.push(cells(lines[i++]));out.push(table(heads,rows));continue;}
  const p=[line];i++;while(i<lines.length&&lines[i].trim()&&!/^(```|#{1,4} |\s*([-*]|\d+\.) )/.test(lines[i]))p.push(lines[i++]);out.push(`<p dir="auto">${inline(p.join('\n')).replace(/ {2}\n/g,'<br>')}</p>`);
 }
 return out.join('');
}
function table(headers:string[],rows:string[][],caption?:string){return `<div class="course-wide" tabindex="0" role="region" aria-label="${esc(caption||'Tabela')}"><table>${caption?`<caption>${inline(caption)}</caption>`:''}<thead><tr>${headers.map(h=>`<th scope="col">${inline(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
export function renderCourseBlocks(blocks:CourseBlock[]){return blocks.map(b=>{
 if(b.type==='text')return renderCourseMarkdown(b.text);
 if(b.type==='callout')return `<aside class="course-callout">${b.title?`<h3>${inline(b.title)}</h3>`:''}${renderCourseMarkdown(b.text)}</aside>`;
 if(b.type==='concept')return `<section class="course-concept" aria-label="Conceito"><h2>${inline(b.term)}</h2>${renderCourseMarkdown(b.definition)}${b.conditions?renderCourseMarkdown(b.conditions):''}</section>`;
 if(b.type==='list')return `<${b.ordered?'ol':'ul'}>${b.items.map(i=>`<li>${inline(i)}</li>`).join('')}</${b.ordered?'ol':'ul'}>`;
 if(b.type==='table')return table(b.headers,b.rows,b.caption);
 if(b.type==='code')return `<pre tabindex="0" aria-label="${esc(b.language||'Código')}"><code>${esc(b.code)}</code></pre>`;
 if(b.type==='math')return `<figure class="course-math"><div role="math" aria-label="${esc(b.description)}">${esc(b.expression)}</div><figcaption>${esc(b.description)}</figcaption></figure>`;
 const url=safeUrl(b.url);return url?.startsWith('https:')?`<figure><img src="${esc(url)}" alt="${esc(b.alt)}" loading="lazy" referrerpolicy="no-referrer">${b.caption?`<figcaption>${inline(b.caption)}</figcaption>`:''}</figure>`:`<p>${esc(b.alt)}</p>`;
 }).join('');}
