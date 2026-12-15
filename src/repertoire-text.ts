export type TextAnchor={start:number;end:number;quote:string;prefix?:string;suffix?:string;state:'linked'|'uncertain'};
export function captureAnchor(text:string,startUTF16:number,endUTF16:number):TextAnchor{
 const start=Array.from(text.slice(0,startUTF16)).length,end=Array.from(text.slice(0,endUTF16)).length,c=Array.from(text);
 return {start,end,quote:c.slice(start,end).join(''),prefix:c.slice(Math.max(0,start-24),start).join(''),suffix:c.slice(end,end+24).join(''),state:'linked'};
}
/** Only an unchanged contiguous selection with an unambiguous edit boundary moves. */
export function reconcileAnchor(before:string,after:string,anchor:TextAnchor):TextAnchor{
 if(anchor.state==='uncertain')return {...anchor};
 const a=Array.from(before),b=Array.from(after);let left=0,right=0;
 if(!Number.isSafeInteger(anchor.start)||!Number.isSafeInteger(anchor.end)||anchor.start<0||anchor.end<=anchor.start||anchor.end>a.length||a.slice(anchor.start,anchor.end).join('')!==anchor.quote)return {...anchor,state:'uncertain'};
 if(before===after)return {...anchor};
 while(left<Math.min(a.length,b.length)&&a[left]===b[left])left++;
 while(right<Math.min(a.length-left,b.length-left)&&a[a.length-1-right]===b[b.length-1-right])right++;
 const end=a.length-right,inserted=b.slice(left,b.length-right),removed=a.slice(left,end),quote=new Set(Array.from(anchor.quote));
 // Repeated occurrences can make a deletion look like an unchanged prefix. Do
 // not silently move an identity to the remaining occurrence, including overlaps.
 const repeated=(text:string)=>{const first=text.indexOf(anchor.quote);return first>=0&&text.indexOf(anchor.quote,first+1)>=0;};
 if((repeated(before)||repeated(after))&&(removed.length||inserted.some(c=>quote.has(c))))return {...anchor,state:'uncertain'};
 // A repeated boundary character may have been inserted inside the selection.
 if(anchor.end===left&&inserted.length&&anchor.quote.endsWith(inserted[0]!))return {...anchor,state:'uncertain'};
 if(anchor.start===end&&inserted.length&&anchor.quote.startsWith(inserted.at(-1)!))return {...anchor,state:'uncertain'};
 const linked=(start:number)=>({...anchor,start,end:start+anchor.end-anchor.start,prefix:b.slice(Math.max(0,start-24),start).join(''),suffix:b.slice(start+anchor.end-anchor.start,start+anchor.end-anchor.start+24).join('')});
 if(anchor.end<=left)return linked(anchor.start);
 if(anchor.start>=end)return linked(anchor.start+b.length-a.length);
 return {...anchor,state:'uncertain'};
}
export function concisePreview(text:string,maxGraphemes=140):string{
 const clean=text.trim().replace(/\s+/gu,' ');
 if(/^(ele|ela|eles|elas|ali|lá|isso|aquilo)\b/iu.test(clean))return '';
 const segments=[...new Intl.Segmenter('pt-BR',{granularity:'grapheme'}).segment(clean)];
 if(segments.length<=maxGraphemes)return clean;
 const limit=segments.slice(0,Math.max(0,maxGraphemes-1)).map(x=>x.segment).join('');
 const sentences=[...new Intl.Segmenter('pt-BR',{granularity:'sentence'}).segment(clean)].map(x=>x.segment.trim());
 let result='';for(const sentence of sentences){const next=(result?result+' ':'')+sentence;if(next.length>limit.length)break;result=next;}
 if(!result){const words=[...new Intl.Segmenter('pt-BR',{granularity:'word'}).segment(clean)];for(const word of words){if(word.index+word.segment.length>limit.length)break;result=clean.slice(0,word.index+word.segment.length).trimEnd();}}
 return result?result+'…':'Lembrança';
}
