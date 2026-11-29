/** Human-readable judgments written after the saved pilot was read by the
 * coordinator. Hashes are filled from delivery receipts, never used as a
 * substitute for these judgments. This is evidence for synthetic pilots only. */
export const lessonAssessments:Record<string,string>={
 constraints:'As ordens são enumeradas sob as restrições, sem escolher uma solução por preferência. No percurso inicial A vem primeiro; no percurso com quatro tarefas, inserir C na cadeia A–B–D deixa D em quarto. A pista de não adjacência elimina A–B–C–D e força B em terceiro.',
 grid:'A associação é explicitamente biunívoca. Ana fica com Python, Bia com PHP e Caio com Java; a tabela concorda com as exclusões e o texto explica por que a unicidade é indispensável.',
 possible:'Possibilidade exige um caso compatível e necessidade exige todos. Para L–M–N/M–L–N, N é último. No segundo perfil, os quatro estados satisfazem X→Y→Z; com Z=1, 001/011 demonstram Y possível e não necessário.',
 statements:'As letras representam proposições inteiras, com valores verdade/falsidade. Pergunta, ordem e variável livre não são confundidas com proposição fechada. A validade é distinguida da verdade dos fatos.',
 'and-or':'As quatro linhas de conjunção e disjunção inclusiva estão corretas. O texto contrasta exigir ambos com aceitar pelo menos um e reserva a leitura exclusiva ao contexto que a imponha.',
 negation:'As duas leis de De Morgan são construídas com chegada de pessoas antes da notação. Negar a conjunção não exige que ambas falhem; negar a disjunção inclusiva exige ambas falsas.',
 quantifiers:'Uma exceção refuta uma universal; algum significa ao menos um e a universal não garante existência. A atividade revisada do primeiro perfil combina negação de conjunção e quantificadores. A do segundo usa o teste sem registro como testemunha de um teste não crítico.',
 conditional:'A tabela proíbe apenas antecedente verdadeiro/consequente falso e não afirma causalidade. No segundo perfil, distingue regra sobre estado de execução de if; os dois valores do selo violam uma das regras quando o arquivo está pronto e indisponível.',
 necessary:'Suficiência e necessidade têm direções explicitadas. Somente se introduz a condição necessária; se e somente se exige as duas implicações e igualdade de valores lógicos.',
 contrapositive:'A contrapositiva nega e inverte as proposições, enquanto recíproca e inversa não decorrem isoladamente. A equivalência com ¬p∨q e a negação p∧¬q são corretas.',
 'conditional-recall':'Não há bloco explicativo antes da tentativa; título e enunciado não indicam p verdadeiro/q falso. Os quatro distratores cobrem as combinações, e cada retorno explica se viola ou respeita a regra.',
 validity:'Modus ponens e tollens são exemplificados com suas premissas; afirmar o consequente é recusado. Validade é ausência de premissas verdadeiras/conclusão falsa, sem certificar a verdade empírica das premissas.',
 chain:'A cadeia de classes não autoriza sua recíproca. Na aplicação, ausência de registro implica ausência de alerta e de falha por duas contraposições. Os distratores violam regras distintas.',
 sets:'Pertencimento é separado de inclusão. União, interseção e inclusão própria são construídas por relações entre pessoas; ordem e repetição na representação não alteram o conjunto.',
 classification:'Os critérios de quadrado e primo são declarados, sem tratar uma sequência finita como extensão única. O texto pede comparar a mesma dimensão em palavras, posições e figuras.',
 'classify-apply':'A definição de crítico é bicondicional. R tem responsável e não está vencido: é o contraexemplo que refuta a suficiência isolada do responsável. S não satisfaz a hipótese simplificada; T é um caso favorável que não prova a regra.',
 'counting-sets':'18+15−7=26 e o complemento em 30 é 4. As regiões exclusivas 11/8, a interseção 7 e o complemento 4 recompõem 30; a subtração corrige dupla contagem.',
 equation:'No primeiro exemplo x+2x+x+6=42 dá 9/18/15. No segundo perfil, distingue estados antes/depois da transferência; x+4=2(44−x) dá 28/20, que viram 32/16. O total e a relação final são conferidos separadamente.',
 ratio:'Taxas e unidades são explícitas, com hipóteses de constância, equivalência e divisibilidade. 24/3=8 itens/hora e 40/8=5 horas; o exemplo inverso não generaliza produtividade humana sem hipótese.',
 percentage:'A base muda após o aumento: 200×1,10×0,90=198, e não 200. O texto final distingue percentual relativo de pontos percentuais e os retornos identificam ignorar aumento ou usar bases iguais.',
 counting:'O produto conta combinações permitidas de etapas. Cargos distintos produzem 5×4=20 arranjos; dupla sem cargos produz 10. A decisão sobre ordem/repetição precede a fórmula.',
 'math-check':'A restrição liga capa e fecho: quatro capas aceitam quatro fechos e C3 aceita só F4, total 17. Os distratores correspondem a eliminar C3 inteira, subtrair só um par ou ignorar a restrição.',
 sequences:'Diferença e razão constantes são distinguidas; n−1 conta atualizações desde o primeiro termo. No segundo perfil, entre posições 2 e 5 há três atualizações; incremento 4 e início 7, não 8 ou 11.',
 alternation:'O primeiro perfil separa subsequências e obtém 7/14. O segundo distingue operações sucessivas de posições intercaladas e desfaz quatro atualizações em ordem inversa: 60→20→18→6→4.',
 space:'Referencial corporal e mapa fixo são distintos: de frente ao sul, a direita é oeste. O trajeto 3 leste+2 norte termina em (3,2), percorre 5 e tem distância direta √13.',
 'space-apply':'Desde (2,1), os deslocamentos norte/oeste/sul/leste levam a (0,3). O percurso soma 4+3+2+1=10, enquanto (−2,2) representa deslocamento, não posição final.',
 rotation:'Rotação e reflexão são distinguidas pela orientação de uma marca assimétrica, além do contorno. Uma seta para cima girada 90° no sentido horário aponta à direita.',
 'rotation-apply':'As regras são deduzidas dos eixos: giro anti-horário (−y,x) e reflexão no eixo x (x,−y). A composição indicada envia P/Q/R a (0,1)/(0,2)/(2,1); o determinante da ordem passa de +2 a −2, portanto fica horária.',
 time:'Ordem de eventos não implica durações iguais. 22h40+2h35=1h15 do dia seguinte; dias nomeados inclusivamente e tempo decorrido têm contagens diferentes.',
 calendar:'17 dias deslocam três posições na semana. No ciclo A/B/C/D numerado desde 1, 18=4×4+2 corresponde a B. O texto explicita a convenção de contagem.',
 integrated:'A versão revisada inicial integra ordem, duração e intervalo: X 9h10–9h30, pausa até 9h40, Z até 9h55, Y até 10h20. No segundo perfil A–C–B é a única ordem com saldo 24 e dura 55 minutos, terminando às 00h30.',
 'sql-table':'Linhas, colunas, identificador, projeção e origem são relacionados à pergunta. SELECT não altera a fonte e o resultado não tem ordem garantida sem ORDER BY; os limites entre sistemas são explicitados.',
 'sql-where':'A atividade combina seleção de linhas e projeção: ids 1 e 3 têm Aurora e SELECT nome devolve Logica/Algebra. Aurora/Aurora confunde coluna do filtro com a do resultado; Dados/Redes não passam.',
 'sql-null':'NULL é ausência, não string. Comparação ordinária produz desconhecido; desconhecido OR verdadeiro é verdadeiro. Assim só B conserva a linha ausente; os retornos não equiparam desconhecido a falso em toda a lógica.',
 'sql-order':'O filtro conserva ids 1/3, DESC coloca 3 antes de 1 e o resultado é Algebra/Logica. A ordenação não elimina duplicatas; desempate por outra chave é explicado.',
 'sql-recall':'Tela sem explicação anterior; título neutro. SELECT/FROM/WHERE/ORDER BY são opções plausíveis, sem marca de correção na interface antes da tentativa; retorno distingue todas as funções.',
};
const links=[
 'Modela relações arbitrárias, enumera ou elimina soluções e explicita a condição que permite a dedução.',
 'Interpreta o alcance de afirmações e conectivos; distingue uma frase original de sua negação ou consequência.',
 'Traduz relações entre quantidades, controla bases/unidades e confere o resultado nas condições do problema.',
 'Descreve a regra de atualização, posição ou ciclo e verifica o efeito da transformação indicada.',
 'Fixa referencial, ordem, intervalo ou transformação espacial e confere o resultado sem confundir posição com percurso.',
 'Define a propriedade relevante e distingue categorias ou operações por um caso que separa seus efeitos.',
 'Explicita hipóteses e usa dedução, verificação ou contraexemplo para sustentar a conclusão.',
];
export function pilotReport(read:any,keys:Record<string,string>,findings:any[]){
 const screens=read.items.map((item:any)=>{const key=keys[item.id];if(!lessonAssessments[key])throw Error('Tela sem parecer manual: '+key);const s=item.body;return {screenId:item.id,hash:item.hash,assessment:lessonAssessments[key],evidence:s.activity?`${s.activity.prompt} | opções: ${s.activity.options.map((o:any)=>o.id+': '+o.text).join('; ')} | gabarito salvo: ${s.activity.correctOptionId}`:s.blocks.map((b:any)=>b.text??b.expression??JSON.stringify(b)).join('\n')};});
 return {
  dimensions:{curricular:'Os sete trechos da disciplina literal são relacionados abaixo às telas que efetivamente os desenvolvem. No outro curso, o escopo é apenas o assunto de consultas SQL dentro de Conhecimentos Específicos.',conceptual:'As inferências, operações e limites estão examinados por tela. Achados prevalecem sobre os juízos da versão corrigida quando esta inspeção registra defeitos.',pedagogical:'Perfil inicial parte de agendas/relações concretas; perfil com programação declarada recebe análise de estados, busca por restrições e reconstrução de processos. O diploma não constitui diagnóstico. As versões têm percurso e atividades próprios.',editorial:'Índice deve preservar a ordem pedagógica salva. Explicações, exemplos, perguntas e retornos são internos ao percurso; não há chat auxiliar necessário.',activities:'Gabaritos e distratores foram calculados e comparados por tela. Aplicação combina condições novas; recuperação tem tela sem antecipação de informação. O acerto também recebe distinções completas.',representation:'Tabelas, código e notação expressam as relações examinadas. A prova visual e de acessibilidade é separada desta inspeção de conteúdo.',sources_privacy:'Perfis, cenários e questões são sintéticos e próprios. Notas originais são identificadas como tal; o registro FCC identifica edital, cargo e retificação. A fonte de cada passagem deve corresponder à revisão corrente.'},
  screens,
  requirements:read.plan.requirements.map((r:any,i:number)=>({requirementId:r.id,screens:r.screenIds.map((screenId:string)=>({screenId,relationship:read.plan.requirements.length===1?'Consulta básica: relaciona origem, projeção, filtro e resultado, incluindo ausência de valor e ordenação.':links[i],evidence:lessonAssessments[keys[screenId]]}))})),
  sources:Object.entries(read.inputs.sourceRevisions).map(([sourceId,revision])=>({sourceId,revision,evidence:sourceId===Object.keys(read.inputs.sourceRevisions).find(id=>id===read.noticeSourceId)?'Registro de conferência do edital FCC 01/2026, cargo Q Sistemas, p.40 e p.58–59; retificação 03/2026 altera cronograma, não ementa.':'Fonte original de sustentação: explicações, exemplos, tabelas e distinções dos retornos. Comparação de conteúdo e referências registrada por tela; não é questão oficial nem dado real.'})),
  findings,globalConsistency:findings.some(f=>f.blocking)?'Edição recusada até correção dos achados registrados; o percurso salvo ainda contém impedimentos.':'Comparadas todas as telas, a ordem do índice, os vínculos com o edital, as representações e as opções/retornos. Os achados anteriores têm correção e releitura vinculadas; o aceite de interface/ambiente continua separado.',
 };
}
