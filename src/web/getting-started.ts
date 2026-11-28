import {mcpUrl} from './api.ts';
import {escapeHtml as esc,iconButton} from './dom.ts';

export function gettingStarted(createProfile=false,expanded=!createProfile){
 return `<section class="card"><h2>${createProfile?'Comece seu estudo':'Preparar um estudo'}</h2><p>O ChatGPT prepara os estudos com o Um conectado. Aqui você responde à preparação, estuda disciplinas, pratica e marca telas.</p>${createProfile?`<p>Vai estudar por conta própria? Crie seu perfil; você não precisa de convite.</p><div class="submit-row">${iconButton('account-add','Criar meu perfil','create-self')}</div>`:''}<details ${expanded?'open':''}><summary>Conectar o Um ao ChatGPT</summary><ol><li>No ChatGPT, abra Plugins, escolha + e “Adicionar servidor MCP personalizado”.</li><li>Use o nome Um e o endereço abaixo, com autenticação OAuth. Entre com a mesma conta usada aqui e autorize leitura e escrita.</li><li>Instale o plugin e selecione @Um em uma conversa. Peça: “Quero preparar um estudo para mim sobre…” e indique o concurso, o cargo e o edital.</li></ol><label class="field">Endereço do servidor MCP<input readonly value="${esc(mcpUrl)}"></label><div class="submit-row">${iconButton('copy','Copiar endereço do Um','copy-mcp')}</div><p class="muted">A disponibilidade de servidores personalizados depende da sua conta e das regras do espaço de trabalho no ChatGPT.</p><p>Responda ao diagnóstico aqui ou na conversa com o assistente, conforme a orientação recebida. Depois peça que ele continue a preparação. O envio não inicia o ChatGPT automaticamente.</p></details><p class="muted">Se outra pessoa está preparando o estudo para você, ela pode compartilhar um código de acesso. Use “Usar código de acesso” na entrada; para estudar por código, você não precisa de conta Um nem de assinatura ChatGPT.</p></section>`;
}

export async function allPages(api:(task:string,args:Record<string,unknown>)=>Promise<any>,task:string,args:Record<string,unknown>={}){
 const items:any[]=[];
 for(let offset=0;;offset+=50){const page=await api(task,{...args,offset,limit:50});items.push(...page.items);if(page.items.length<50)return items;}
}
