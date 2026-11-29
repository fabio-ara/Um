/** Original, synthetic learner demonstration. No personal data or official questions.
 * Syllabus: CETESB 01/2026, Annex III p.40; 03/2026 changes only the timetable.
 * These are fixture inputs to ordinary authoring, never a product curriculum. */
export const noticeUrl='https://www.concursosfcc.com.br/concursos/cetes126/edital_01_2026_10_27__abertura_de_inscricao_ensino_superior_final.pdf';
export const correctionUrl='https://www.concursosfcc.com.br/concursos/cetes126/edital_03_retificacao_ensino_superior_23_11_26.pdf';
export const logicRequirements=[
 'Estrutura lógica de relações arbitrárias entre pessoas, lugares, objetos ou eventos fictícios; deduzir informações e avaliar as condições dessas relações.',
 'Raciocínio verbal e compreensão de enunciados.',
 'Raciocínio matemático.',
 'Raciocínio sequencial.',
 'Orientação espacial e temporal.',
 'Formação de conceitos e discriminação de elementos.',
 'Processo lógico que conduz validamente de hipóteses a conclusões.'
];
export type Lesson={key:string;topic:string;title:string;text:string;requirements:number[];table?:{headers:string[];rows:string[][]};math?:{expression:string;description:string};question?:{kind:'application'|'recall';prompt:string;options:[string,string,string][];answer:string}};
export const logicLessons:Lesson[]=[
 {key:'constraints',topic:'Organizar relações',title:'Uma condição elimina possibilidades',requirements:[0,6],text:'Em uma situação hipotética, três oficinas — A, B e C — ocupam segunda, terça e quarta, uma por dia. A ocorre antes de B; C não ocorre na segunda. Não precisamos adivinhar a agenda: podemos listar as posições e eliminar as que violam uma condição.\n\nSe A fosse na terça, B teria de ficar na quarta e C na segunda, contrariando o enunciado. Logo, A fica na segunda. Ainda restam duas ordens: A–B–C ou A–C–B. A conclusão certa é a posição de A; a ordem completa permanece indeterminada.'},
 {key:'grid',topic:'Organizar relações',title:'Cruzar pistas sem inventar relações',requirements:[0,6],text:'Ana, Bia e Caio usam, cada qual, uma linguagem diferente: Java, Python e PHP. Ana não usa Java nem PHP; Bia não usa Java. Marque as impossibilidades e depois as associações necessárias. Ana usa Python; essa opção deixa de existir para os demais. Bia usa PHP; sobra Java para Caio.\n\nA exclusão funciona porque o enunciado estabeleceu uma associação de um para um. Sem a regra de linguagens distintas, duas pessoas poderiam usar Python. Uma conclusão depende também dessas condições globais.',table:{headers:['Pessoa','Java','Python','PHP'],rows:[['Ana','Não','Sim','Não'],['Bia','Não','Não','Sim'],['Caio','Sim','Não','Não']]}},
 {key:'possible',topic:'Organizar relações',title:'Possível, necessário e impossível',requirements:[0,1,6],text:'Uma afirmação é necessária se vale em todas as soluções permitidas; é possível se vale em pelo menos uma; é impossível se não vale em nenhuma. Encontrar uma solução não prova necessidade.\n\nNas agendas A–B–C e A–C–B, “A vem primeiro” é necessário, “B vem segundo” é apenas possível e “C vem primeiro” é impossível. Para refutar uma conclusão necessária, basta uma solução válida em que ela seja falsa. Esse caso recebe o nome de contraexemplo.',question:{kind:'application',prompt:'Duas ordens satisfazem todas as pistas: L–M–N e M–L–N. Qual conclusão é necessária?',options:[['a','L vem antes de M.','Só ocorre na primeira ordem.'],['b','N ocupa a última posição.','N termina as duas ordens permitidas.'],['c','M ocupa a primeira posição.','Só ocorre na segunda ordem.']],answer:'b'}},
 {key:'statements',topic:'Ler e combinar afirmações',title:'O que pode ser verdadeiro ou falso',requirements:[1,5],text:'“O relatório foi publicado” é uma afirmação à qual atribuímos verdadeiro ou falso. Na lógica clássica, isso é uma proposição. Uma pergunta, uma ordem ou “x é maior que 3” sem definição de x não determina uma proposição fechada.\n\nPodemos escrever p para a primeira afirmação. A letra substitui o enunciado inteiro; não indica uma pessoa ou um número. O valor lógico de p depende dos fatos considerados. A validade de uma inferência depende da forma como as proposições se relacionam.'},
 {key:'and-or',topic:'Ler e combinar afirmações',title:'Duas exigências ou pelo menos uma',requirements:[1,5,6],text:'“Há inscrição e pagamento” exige as duas condições. Escrevemos p ∧ q: a conjunção só é verdadeira quando p e q são verdadeiras.\n\n“Há documento digital ou impresso”, no sentido inclusivo, admite ambos: p ∨ q só é falsa quando os dois são falsos. Se o enunciado exigir exatamente um, temos uma disjunção exclusiva. O contexto deve decidir; não troque silenciosamente “ou” inclusivo por exclusivo.',table:{headers:['p','q','p ∧ q','p ∨ q'],rows:[['V','V','V','V'],['V','F','F','V'],['F','V','F','V'],['F','F','F','F']]}},
 {key:'negation',topic:'Ler e combinar afirmações',title:'Negar a afirmação inteira',requirements:[1,5,6],text:'Negar p produz ¬p: verdadeiro vira falso, e falso vira verdadeiro. Para negar “Ana e Bia chegaram”, basta que ao menos uma não tenha chegado: “Ana não chegou ou Bia não chegou”. Não é necessário que ambas faltem.\n\nPara negar “Ana ou Bia chegou”, no sentido inclusivo, nenhuma pode ter chegado: “Ana não chegou e Bia não chegou”. São as leis de De Morgan: ¬(p ∧ q) equivale a ¬p ∨ ¬q; ¬(p ∨ q) equivale a ¬p ∧ ¬q.'},
 {key:'quantifiers',topic:'Ler e combinar afirmações',title:'Todos, algum e nenhum',requirements:[1,5,6],text:'“Todos os arquivos estão assinados” afirma que não existe exceção no conjunto considerado. Sua negação é “Algum arquivo não está assinado”: uma única exceção basta. Não equivale a dizer que nenhum está assinado.\n\n“Algum” significa pelo menos um, podendo ser todos. “Nenhum arquivo está assinado” nega “Algum arquivo está assinado”. Em questões, explicite o conjunto e não suponha existência a partir de uma regra universal: “Todo dragão é verde” não prova que haja dragões.',question:{kind:'application',prompt:'Qual frase nega “Todos os pedidos foram analisados e algum foi deferido”?',options:[['a','Algum pedido não foi analisado e nenhum foi deferido.','Isso exigiria que as duas partes fossem falsas. Para negar a conjunção, basta falhar uma delas.'],['b','Algum pedido não foi analisado ou nenhum foi deferido.','Negamos cada parte e trocamos e por ou: uma exceção à análise universal ou a ausência de qualquer deferimento torna falsa a frase inteira.'],['c','Todos os pedidos foram analisados ou algum foi deferido.','Essa disjunção não nega as partes. Pode ser verdadeira quando a frase original também é verdadeira.']],answer:'b'}},
 {key:'conditional',topic:'Condições e conclusões',title:'O compromisso de uma regra condicional',requirements:[1,6],text:'Considere a regra hipotética: “Se a produção estiver concluída, o material será publicado”. Seja p a conclusão da produção e q a publicação. A regra p → q proíbe um caso: p verdadeira e q falsa.\n\nQuando p é falsa, a regra não determina q. O material pode ser publicado por outro motivo ou não ser publicado. Por isso, a implicação material é considerada verdadeira nos dois casos com antecedente falso; isso não afirma uma relação de causa. Em prova, distinga essa forma lógica dos usos cotidianos de “se”.',table:{headers:['Produção concluída (p)','Publicado (q)','p → q'],rows:[['V','V','V'],['V','F','F'],['F','V','V'],['F','F','V']]}},
 {key:'necessary',topic:'Condições e conclusões',title:'O que basta e o que é exigido',requirements:[1,6],text:'Em p → q, p é suficiente para q: quando p ocorre, q deve ocorrer. q é necessária para p: sem q, p não pode ocorrer sob a regra. Isso não significa que q baste para p.\n\n“Você entra somente se tem autorização” significa entrada → autorização. A expressão “somente se” introduz a condição necessária. Já “se tem autorização, você entra” expressa autorização → entrada. “Se e somente se” reúne as duas direções: p ↔ q, verdadeira quando p e q têm o mesmo valor.'},
 {key:'contrapositive',topic:'Condições e conclusões',title:'Inverter e negar preserva a regra',requirements:[1,6],text:'Se todo material produzido é publicado, um material não publicado não pode ter sido produzido, dentro da hipótese. A regra p → q equivale a ¬q → ¬p, chamada contrapositiva.\n\nA recíproca q → p não é equivalente: publicação pode ocorrer por outra via. Tampouco vale a inversa ¬p → ¬q. Uma forma útil da condicional é ¬p ∨ q; para negar a condicional, mantenha p e negue q: p ∧ ¬q.',math:{expression:'p → q ≡ ¬q → ¬p ≡ ¬p ∨ q',description:'Três formas logicamente equivalentes da condicional.'}},
 {key:'conditional-recall',topic:'Condições e conclusões',title:'Reconhecer a situação incompatível',requirements:[1,6],text:'',question:{kind:'recall',prompt:'Qual combinação torna falsa a condicional p → q?',options:[['a','p falsa e q verdadeira.','Antecedente falso não viola a implicação material.'],['b','p falsa e q falsa.','A regra não exige q quando p não ocorre.'],['c','p verdadeira e q falsa.','É precisamente o caso proibido pela condicional.'],['d','p verdadeira e q verdadeira.','O consequente foi cumprido quando exigido.']],answer:'c'}},
 {key:'validity',topic:'Condições e conclusões',title:'Concluir sem dar um salto',requirements:[1,6],text:'De “se há falha, o teste reprova” e “há falha”, concluímos que o teste reprova: p → q; p; logo q. É o modus ponens. De “se há falha, o teste reprova” e “o teste não reprovou”, concluímos “não há falha”: p → q; ¬q; logo ¬p. É o modus tollens.\n\nNão podemos concluir “há falha” apenas porque houve reprovação: outra condição pode reprovar o teste. Isso seria afirmar o consequente. Uma inferência válida não admite premissas verdadeiras com conclusão falsa; as premissas ainda podem não descrever a realidade.'},
 {key:'chain',topic:'Condições e conclusões',title:'Encadear regras e testar conclusões',requirements:[0,6],text:'Se A implica B e B implica C, então A implica C. A ligação precisa usar o mesmo B com o mesmo sentido. “Toda analista é servidora” e “Toda servidora tem matrícula” permitem concluir que toda analista tem matrícula; não que toda pessoa com matrícula é analista.\n\nPara conferir um argumento, procure uma situação em que todas as premissas sejam verdadeiras e a conclusão falsa. Se encontrar, o argumento é inválido. Uma tabela-verdade enumera 2ⁿ combinações para n proposições independentes; examinam-se apenas as linhas em que todas as premissas são verdadeiras.',question:{kind:'application',prompt:'Se um serviço falha, emite alerta. Se emite alerta, gera registro. Não houve registro. O que decorre das regras?',options:[['a','O serviço falhou sem emitir alerta.','Isso violaria a primeira regra.'],['b','Não houve falha nem alerta.','Sem registro, não houve alerta; sem alerta, não houve falha.'],['c','Houve alerta, mas ele não foi registrado.','Isso violaria a segunda regra.']],answer:'b'}},
 {key:'sets',topic:'Classificar e discriminar',title:'Pertencer e estar contido',requirements:[1,5],text:'Uma coleção de pessoas distintas pode ser representada como um conjunto; uma pessoa pode pertencer a ele. Repetir um nome ou mudar a ordem da lista usada para representá-lo não altera o conjunto. A relação “todo A é B” coloca o conjunto A dentro de B. Ela não afirma igualdade: B pode conter elementos fora de A.\n\nA interseção reúne quem pertence a A e B; a união reúne quem pertence a pelo menos um. Se nenhum A é B, a interseção é vazia. Se algum A é B, há pelo menos um elemento na interseção. Desenhar regiões ajuda a enxergar quais conclusões são necessárias e quais apenas possíveis.'},
 {key:'classification',topic:'Classificar e discriminar',title:'Escolher o critério de uma classificação',requirements:[3,5],text:'Os elementos 4, 9, 16 e 25 são quadrados de inteiros consecutivos. Já 2, 3, 5 e 7 são números primos. Uma classificação útil precisa dizer qual propriedade reúne os elementos; sem um critério, várias respostas podem parecer possíveis.\n\nEm séries de palavras ou figuras, compare primeiro a mesma dimensão: categoria, posição, forma, quantidade ou transformação. Um elemento pode destoar em mais de um aspecto. Use as condições e alternativas da questão para selecionar a regra, sem tratá-la como a única regra matematicamente possível.'},
 {key:'counting-sets',topic:'Raciocinar com quantidades',title:'Evitar contar duas vezes',requirements:[2,5],text:'Em um grupo de 30 pessoas, 18 estudam lógica, 15 estudam programação e 7 estudam as duas. Somar 18 e 15 conta essas 7 pessoas duas vezes. A união tem 18 + 15 − 7 = 26 pessoas; as outras 4 não estudam nenhuma dessas duas matérias.\n\n“Só lógica” tem 18 − 7 = 11 pessoas; “só programação”, 15 − 7 = 8. Confira o total pelas regiões separadas: 11 + 8 + 7 + 4 = 30.',math:{expression:'|A ∪ B| = |A| + |B| − |A ∩ B|',description:'A interseção é subtraída uma vez para corrigir a contagem duplicada.'}},
 {key:'equation',topic:'Raciocinar com quantidades',title:'Transformar relações em equações',requirements:[2,6],text:'Três pastas têm juntas 42 documentos. A segunda tem o dobro da primeira; a terceira tem 6 documentos a mais que a primeira. Se a primeira tem x, as outras têm 2x e x + 6. Então x + 2x + x + 6 = 42, ou 4x = 36. As quantidades são 9, 18 e 15.\n\nDefina a incógnita antes da conta e substitua a resposta no enunciado. Uma igualdade conserva seu valor quando aplicamos a mesma operação nos dois lados; divisão exige divisor diferente de zero. Não confunda “o dobro” com “dois a mais”.'},
 {key:'ratio',topic:'Raciocinar com quantidades',title:'Comparar taxas com a mesma base',requirements:[2],text:'Uma equipe revisa 24 itens em 3 horas, a uma taxa constante de 8 itens por hora. Mantidas as condições, 40 itens exigem 5 horas. A proporcionalidade depende dessas condições; não se conclui que dobrar pessoas sempre dobra produtividade.\n\nEm uma relação direta, dobrar uma grandeza dobra a outra; em uma inversa, o produto permanece constante. Para uma tarefa divisível de 24 horas-pessoa, 3 pessoas equivalentes levariam 8 horas. Verifique se a hipótese é aplicável e mantenha as unidades: itens/hora é diferente de horas/item.'},
 {key:'percentage',topic:'Raciocinar com quantidades',title:'A porcentagem depende do total',requirements:[2],text:'Vinte por cento de 150 itens são 30 itens: 0,20 × 150. Se o total cresce 20%, multiplicamos por 1,20. Uma queda posterior de 20% atua sobre o novo total: 150 × 1,20 × 0,80 = 144. Aumentos e quedas de mesma porcentagem não se anulam.\n\nPassar de 20% para 25% representa aumento de 5 pontos percentuais e aumento relativo de 25%, pois 5/20 = 0,25. Identifique sempre qual é a base da comparação.',question:{kind:'application',prompt:'Um valor de 200 aumenta 10% e depois diminui 10%. Qual é o valor final?',options:[['a','200','As bases das duas porcentagens são diferentes.'],['b','198','200 × 1,10 × 0,90 = 198.'],['c','180','A redução de 10% é aplicada após o aumento.']],answer:'b'}},
 {key:'counting',topic:'Raciocinar com quantidades',title:'Contar escolhas em etapas',requirements:[0,2],text:'Para escolher um turno entre 3 e uma sala entre 4, há 3 × 4 = 12 pares, se todas as combinações forem permitidas. Esse é o princípio multiplicativo. Se uma restrição retirar combinações, conte-as separadamente ou divida em casos.\n\nPara escolher presidente e secretário entre 5 pessoas distintas, sem que uma mesma pessoa ocupe os dois cargos, há 5 × 4 = 20 resultados: trocar os cargos muda o resultado. Para escolher apenas uma dupla, cada par foi contado duas vezes; há 20/2 = 10 duplas. Antes de usar uma fórmula, decida se a ordem importa e se pode haver repetição.'},
 {key:'sequences',topic:'Identificar sequências',title:'Comparar termos e diferenças',requirements:[2,3,5],text:'Na sequência 3, 7, 11, 15, a diferença entre vizinhos é 4. Mantida essa regra, o próximo termo é 19. Essa progressão aritmética tem termo aₙ = 3 + (n − 1) × 4.\n\nEm 2, 6, 18, 54, a razão entre vizinhos é 3: multiplicamos por 3 a cada passo, obtendo 162. É uma progressão geométrica, aₙ = 2 × 3ⁿ⁻¹. Uma lista finita admite muitas extensões; a questão precisa indicar a regra ou fornecer contexto e alternativas que a delimitem.'},
 {key:'alternation',topic:'Identificar sequências',title:'Separar padrões intercalados',requirements:[3,5],text:'Na sequência 2, 10, 4, 20, 6, 30, olhe as posições ímpares: 2, 4, 6; depois as pares: 10, 20, 30. Duas progressões estão intercaladas. Seguindo essa regra, os próximos termos são 8 e 40.\n\nEm figuras, acompanhe atributos separadamente: uma seta pode girar 90° por passo enquanto a cor alterna. Descrever cada transformação é mais seguro do que reconhecer apenas uma aparência parecida.',question:{kind:'application',prompt:'Em 1, 20, 3, 18, 5, 16, as posições ímpares aumentam 2 e as pares diminuem 2. Quais são os próximos dois termos?',options:[['a','7 e 14','As duas subsequências mantêm suas regras.'],['b','7 e 18','O segundo valor precisaria diminuir de 16 para 14.'],['c','6 e 14','A subsequência ímpar aumenta 2, de 5 para 7.']],answer:'a'}},
 {key:'space',topic:'Localizar no espaço e no tempo',title:'Escolher um referencial espacial',requirements:[4],text:'Em um mapa com norte para cima, leste fica à direita e oeste à esquerda. Mas “à direita de uma pessoa” depende de para onde ela olha. Quem está voltado ao sul tem oeste à sua direita.\n\nUma forma de conferir deslocamentos é fixar eixos: leste aumenta x, norte aumenta y. Partindo de (0, 0), caminhar 3 unidades a leste e 2 ao norte termina em (3, 2). A distância percorrida é 5 unidades; a distância em linha reta é √13. Posição, percurso e distância direta são grandezas distintas.'},
 {key:'rotation',topic:'Localizar no espaço e no tempo',title:'Distinguir rotação de reflexão',requirements:[4,5],text:'Uma rotação gira a figura em torno de um ponto sem inverter sua orientação interna. Uma reflexão produz uma imagem espelhada e troca essa orientação. Uma seta virada para cima, girada 90° no sentido horário, aponta para a direita.\n\nPara comparar figuras, acompanhe uma marca assimétrica, como um ponto à esquerda de uma seta. Conferir apenas o contorno pode ocultar a diferença. Em dobraduras e planificações, imagine cada dobra ou face adjacente sem permitir atravessamentos; faça uma etapa por vez.'},
 {key:'time',topic:'Localizar no espaço e no tempo',title:'Ordenar eventos e medir intervalos',requirements:[0,4,6],text:'“A reunião termina antes da entrega” cria uma relação de ordem, não um horário exato. Se a revisão vem depois da reunião e antes da entrega, a ordem é reunião → revisão → entrega. Não deduza intervalos iguais.\n\nUma atividade começa às 22h40 e dura 2h35: 1h20 leva à meia-noite; faltam 1h15, terminando às 1h15 do dia seguinte. Em contagem inclusiva, segunda a quarta são três dias nomeados; entre o início de segunda e o início de quarta decorrem dois dias.'},
 {key:'calendar',topic:'Localizar no espaço e no tempo',title:'Usar ciclos sem recontar tudo',requirements:[2,3,4],text:'Os dias da semana se repetem a cada 7 dias. Após 17 dias, avançamos duas semanas completas e mais 3 dias. Se hoje é terça, 17 dias depois será sexta. O resto da divisão por 7 indica o deslocamento dentro do ciclo.\n\nDefina a convenção: “daqui a 1 dia” é amanhã; contar hoje como o primeiro dia muda o cálculo. Em calendários, respeite o número de dias dos meses e a regra de anos bissextos quando isso fizer parte da questão.',question:{kind:'application',prompt:'Um rodízio repete A, B, C, D. A primeira posição é A. Qual letra ocupa a posição 18?',options:[['a','A','A ocupa posições de resto 1 na divisão por 4.'],['b','B','18 = 4 × 4 + 2; a segunda posição do ciclo é B.'],['c','C','C corresponde ao resto 3.'],['d','D','D ocupa posições múltiplas de 4.']],answer:'b'}},
 {key:'integrated',topic:'Conferir a solução',title:'Conferir todas as condições',requirements:[0,1,2,3,4,5,6],text:'Um procedimento útil é: traduzir cada condição sem ampliar seu alcance; escolher uma representação; deduzir consequências; testar a resposta no enunciado inteiro. Tabelas ajudam em associações, linhas do tempo em ordem, equações em quantidades e contraexemplos na avaliação de conclusões.\n\nSe duas soluções continuam válidas, não escolha uma por preferência. Observe se a pergunta pede algo possível ou necessário. Se nenhuma solução serve, procure erro de tradução ou uma hipótese adicionada sem autorização. A conclusão vale dentro das hipóteses efetivamente dadas.',question:{kind:'application',prompt:'Três oficinas X, Y e Z começam às 9h10 e acontecem uma por vez. X dura 20 minutos, Y dura 25 e Z dura 15. Há um único intervalo de 10 minutos entre a primeira e a segunda oficina; não há intervalo entre a segunda e a terceira. X ocorre antes de Y; Z não é a primeira; Y começa às 9h55. Qual ordem e término atendem a tudo?',options:[['a','X–Y–Z; término às 10h20.','O total de duração está correto, mas Y começaria às 9h40: 20 minutos de X e 10 de intervalo após 9h10.'],['b','X–Z–Y; término às 10h10.','A ordem permite Y às 9h55, mas o término omite o intervalo. São 60 minutos de oficinas e mais 10 de intervalo.'],['c','X–Z–Y; término às 10h20.','X vai de 9h10 a 9h30; o intervalo termina às 9h40; Z termina às 9h55 e Y, 25 minutos depois, às 10h20. X–Y–Z é a outra ordem estruturalmente permitida e falha no início de Y.']],answer:'c'}}
];
export const supplementalLogicLessons:Lesson[]=[
// Posição: imediatamente depois do objeto {key:'counting', ...}.
{
  key: 'math-check',
  topic: 'Raciocinar com quantidades',
  title: 'Contar primeiro sem restrição',
  requirements: [0, 2, 6],
  text: 'O princípio multiplicativo combina escolhas em etapas: se a primeira tem a opções e, para cada uma delas, a segunda tem b opções, há a × b pares. A conta pressupõe que todas as combinações estejam disponíveis. Quando o enunciado proíbe algumas, o produto ainda descreve o espaço irrestrito, mas não a resposta: é preciso retirar as combinações proibidas ou separar o cálculo em casos permitidos.\n\nFaça três verificações. Primeiro, identifique quantas etapas compõem cada resultado e se trocar a ordem das escolhas cria outro resultado. Depois, localize restrições que ligam opções de etapas diferentes, como “a opção X não pode acompanhar Y”. Por fim, confira se alguma combinação foi excluída mais de uma vez. Em vez de tentar várias correções sem controle, pequenos casos podem ser listados para confirmar a contagem.\n\nUma restrição pode transformar o problema em escolhas condicionais: conte uma etapa e ramifique conforme a escolha anterior. Se houver duas listas de proibições, use inclusão-exclusão ao somar exclusões que se sobrepõem. A resposta deve representar exatamente os arranjos permitidos; multiplicar o total ingênuo por um fator arbitrário não corrige uma restrição específica.',
  question: {
    kind: 'application',
    prompt: 'Um kit combina uma entre cinco capas com um entre quatro fechos. Todas as combinações são permitidas, exceto para a capa C3, que exige F4 e rejeita os demais fechos. Quantos pares válidos existem?',
    options: [
      ['b', '17 pares', 'As outras quatro capas aceitam quatro fechos; C3 forma o par C3–F4.'],
      ['a', '16 pares', 'Isso retira C3 inteira, mas C3 ainda admite F4.'],
      ['c', '19 pares', '19 retira somente um par proibido; C3 rejeita F1, F2 e F3. Retirar esses três pares de 20 deixa 17.'],
      ['d', '20 pares', 'O produto irrestrito ignora a exigência da capa C3.']
    ],
    answer: 'b'
  }
},

// Posição: imediatamente depois do objeto {key:'classification', ...}.
{
  key: 'classify-apply',
  topic: 'Classificar e discriminar',
  title: 'Testar o critério com um contraexemplo',
  requirements: [1, 5, 6],
  text: 'Classificar exige um critério que diga quais traços são necessários, suficientes ou ambos e que permita decidir casos de fronteira. Um exemplo que satisfaz o critério apoia a categoria, mas não prova que o critério baste. Para testar se um critério é suficiente, procure um caso que satisfaça esse critério, mas não pertença à categoria que ele deveria identificar. Esse caso é um contraexemplo e mostra que o critério não basta. Pertencer também a outro grupo não é suficiente para refutar a regra, pois categorias podem se sobrepor.\n\nRelações verbais precisam ser tratadas como regras, não como semelhança de palavras. “Todo X que tenha Y é Z” não autoriza “todo Z tem Y”; a recíproca não foi afirmada. Ao avaliar uma classificação, separe condições de inclusão das de exclusão e verifique cada item nos dois sentidos. Uma diferença irrelevante não derruba o critério; uma diferença que muda a categoria pretendida derruba.\n\nDiante de casos concretos, marque primeiro os que cumprem todas as exigências e depois examine um caso limítrofe. A justificativa deve citar o traço decisivo e o efeito da regra. Assim, classificar deixa de ser associar aparências e passa a ser testar uma definição com evidência.',
  question: {
    kind: 'application',
    prompt: 'Num arquivo fictício, um registro é crítico se e somente se tem responsável designado e prazo vencido. R tem responsável e prazo vigente; S não tem responsável e está vencido; T tem responsável e está vencido. Qual registro refuta a simplificação “ter responsável basta para ser crítico”?',
    options: [
      ['a', 'O registro S.', 'S não é crítico, mas também não tem responsável. Portanto, não apresenta responsável sem criticidade, que seria o contraexemplo pedido.'],
      ['b', 'O registro T.', 'T tem responsável e é crítico: confirma esse caso, sem refutar a suficiência proposta. Um caso favorável não prova uma regra universal.'],
      ['c', 'O registro R.', 'R tem responsável, mas o prazo vigente o deixa fora da categoria crítica. Ele satisfaz a condição simplificada sem satisfazer a conclusão, refutando a suficiência.']
    ],
    answer: 'c'
  }
},

// Posição: imediatamente depois do objeto {key:'space', ...}.
{
  key: 'space-apply',
  topic: 'Localizar no espaço e no tempo',
  title: 'Separar posição de percurso',
  requirements: [4, 6],
  text: 'Em qualquer descrição espacial, fixe origem, eixos e unidade antes de interpretar comandos. “Dois passos à direita” depende de quem observa e de sua frente; converter para um referencial fixo exige atualizar as direções após cada giro. Uma posição é um ponto relativo a essa origem. Um deslocamento é a mudança entre posição inicial e final, enquanto percurso é a soma dos trechos efetivamente percorridos.\n\nEssa distinção importa quando há desvios. Duas rotas podem terminar no mesmo ponto e ter comprimentos diferentes; uma volta que retorna à partida pode ter percurso positivo e deslocamento nulo. Registre cada trecho com sinal conforme os eixos, some separadamente x e y e só então compare com outro ponto. Para a posição de B em relação a A, subtraia as coordenadas de A das de B na ordem correta. Para a distância em linha reta entre A e B, use as diferenças finais; para o percurso, use os módulos dos trechos.\n\nUm esboço de pontos e setas reduz erros de sinal. Se a questão pedir posição, não responda com trajeto; se pedir trajeto, não devolva apenas o ponto alcançado.',
  question: {
    kind: 'application',
    prompt: 'Um carrinho parte do ponto (2, 1) em uma grade com +x para leste e +y para norte. Ele percorre, nesta ordem, 4 unidades ao norte, 3 a oeste, 2 ao sul e 1 a leste. Qual resultado está correto?',
    options: [
      ['c', 'Posição (0, 3), percurso 10.', 'Os deslocamentos somam (−2, +2) ao ponto de partida, e os trechos totalizam 10.'],
      ['b', 'Posição (3, 3), percurso 10.', 'O x final é 2−3+1=0; (3,3) resulta de ignorar as 3 unidades para oeste.'],
      ['a', 'Posição (0, 3), percurso 8.', 'A posição está certa, mas 4+3+2+1=10; 8 não soma todos os trechos.'],
      ['d', 'Posição (−2, 2), percurso 4.', '(−2,2) é o deslocamento desde o início, não a posição no eixo fixo.']
    ],
    answer: 'c'
  }
},

// Posição: imediatamente depois do objeto {key:'rotation', ...}.
{
  key: 'rotation-apply',
  topic: 'Localizar no espaço e no tempo',
  title: 'Compor giro e espelhamento por coordenadas',
  requirements: [4, 5, 6],
  text: 'Fixe x positivo para a direita e y positivo para cima. Ao girar um ponto um quarto de volta no sentido anti-horário, um deslocamento para a direita passa a apontar para cima; um deslocamento para cima passa a apontar para a esquerda. Assim, (a,0) vai para (0,a), e (0,b) vai para (−b,0). Combinando as duas componentes, o giro em torno da origem transforma (x,y) em (−y,x). Na reflexão no eixo x, a distância horizontal permanece e a vertical muda de lado: (x,y) vai para (x,−y). Aplique as regras na ordem escrita e a cada ponto; trocar a ordem pode mudar o resultado.\n\nRotações preservam a orientação de uma marca assimétrica; reflexões a invertem. Numa marca com três pontos nomeados, observe se a sequência P→Q→R percorre o contorno no sentido anti-horário ou horário. Se esse sentido muda, há espelhamento, ainda que o contorno pareça apenas girado. Um único ponto não mostra a marca. Com uma reflexão e uma rotação na sequência, a transformação composta também inverte a orientação.\n\nAntes de calcular, confirme o sentido do giro e se o eixo de reflexão passa pela origem. Depois, confira um ponto fora dos eixos e outro sobre um eixo. Isso evita aplicar duas vezes a mesma etapa. Coordenadas finais e ordem dos pontos permitem distinguir giro puro de imagem espelhada sem depender de desenho externo.',
  question: {
    kind: 'application',
    prompt: 'Uma marca tem P=(1,0), Q=(2,0) e R=(1,2). Primeiro, reflexão no eixo x: (x,y)→(x,−y). Depois, rotação de 90° anti-horária em torno da origem: (x,y)→(−y,x). Qual resultado e diagnóstico são corretos?',
    options: [
      ['d', 'P′(0,1), Q′(0,2), R′(2,1); ordem final horária.', 'As duas regras na ordem dada produzem esses pontos, e a ordem inicial anti-horária passa a horária.'],
      ['b', 'P′(0,−1), Q′(0,−2), R′(−2,−1); ordem final horária.', 'O giro anti-horário usa (−y,x); esses pontos vêm de aplicar o sentido oposto.'],
      ['c', 'P′(0,1), Q′(0,2), R′(2,−1); ordem final anti-horária.', 'R′ não resulta da reflexão indicada seguida do giro; a ordem obtida também difere.'],
      ['a', 'P′(0,1), Q′(0,2), R′(2,1); ordem final anti-horária.', 'As coordenadas finais estão certas, mas a reflexão inverte o sentido da ordem.']
    ],
    answer: 'd'
  }
}

];

export const programmerReplacements: Lesson[] = [
  {
    key: 'conditional',
    topic: 'Condições e conclusões',
    title: 'Relacionar estados sem confundir com execução',
    requirements: [1, 6],
    text: `Considere um estado: uma descrição dos valores observados no mesmo instante. A regra “Se uma tarefa está em execução, ela tem autorização” relaciona duas proposições desse estado. Escrevemos p para “a tarefa está em execução” e q para “a tarefa tem autorização”. A regra p → q é violada somente quando a tarefa executa sem autorização: p verdadeira e q falsa.

Se a tarefa não está em execução, essa regra isolada admite tanto autorização presente quanto ausente. Se ela tem autorização, também não podemos concluir que executa. A autorização pode existir antes de a tarefa começar.

Um comando if escolhe uma instrução a executar conforme uma condição. A implicação material descreve combinações de valores permitidas por uma regra; não especifica uma sequência de instruções nem uma causa. Ao combinar regras, procure um mesmo estado que respeite todas: satisfazer uma delas não compensa violar outra.`,
    table: {
      headers: ['Em execução (p)', 'Autorizada (q)', 'p → q'],
      rows: [
        ['V', 'V', 'V'],
        ['V', 'F', 'F'],
        ['F', 'V', 'V'],
        ['F', 'F', 'V']
      ]
    },
    question: {
      kind: 'application',
      prompt: 'Duas regras devem valer no mesmo estado: se um arquivo está pronto, tem selo; se tem selo, está disponível. O arquivo está pronto e indisponível. Algum valor para “tem selo” preserva as duas regras?',
      options: [
        [
          'a',
          'Sim, se o selo estiver ausente.',
          'Sem selo, a primeira regra é violada: o arquivo está pronto, mas não tem selo.'
        ],
        [
          'b',
          'Não, nenhum dos dois valores serve.',
          'Com selo, a segunda regra é violada pela indisponibilidade. Sem selo, a primeira é violada porque o arquivo está pronto. Nenhum dos dois valores para o selo satisfaz ambas as regras.'
        ],
        [
          'c',
          'Sim, se o selo estiver presente.',
          'Com selo, a primeira regra é respeitada, mas a segunda é violada: o arquivo com selo deveria estar disponível.'
        ]
      ],
      answer: 'b'
    }
  },
  {
    key: 'quantifiers',
    topic: 'Ler e combinar afirmações',
    title: 'Uma regra para todos não cria um caso',
    requirements: [1, 5, 6],
    text: `Considere uma coleção de registros e a regra “Todo registro aprovado tem assinatura”. Ela exige que, para cada registro, aprovação implique assinatura. Um registro não aprovado pode ter assinatura ou não: a regra não decide esses casos. Na representação por conjuntos, os registros aprovados ficam dentro do conjunto dos assinados.

Para negar a regra, precisamos de pelo menos um registro aprovado sem assinatura. Um registro não aprovado e sem assinatura não serve como contraexemplo, porque não reúne a condição de aprovação. Também não é preciso que todos os aprovados estejam sem assinatura: uma exceção basta.

“Existe um registro aprovado” acrescenta uma informação que a regra universal não fornece. Se não houver registros aprovados, não haverá exceção à regra, mas isso não cria um registro aprovado. “Algum” significa pelo menos um, podendo ser todos; “nenhum” significa que não existe sequer um. Ao concluir algo, separe a regra sobre uma classe da informação de que essa classe tem elementos.`,
    question: {
      kind: 'application',
      prompt: 'Todo teste marcado como crítico possui registro de resultado. Há pelo menos um teste sem registro de resultado. Qual conclusão é necessária?',
      options: [
        [
          'a',
          'Nenhum teste é crítico.',
          'O teste sem registro não pode ser crítico, mas outros testes podem ser críticos e possuir registro.'
        ],
        [
          'b',
          'Algum teste crítico tem registro.',
          'A regra não garante que exista um teste crítico. É possível que nenhum teste tenha essa marcação.'
        ],
        [
          'c',
          'Algum teste não é crítico.',
          'Existe um teste sem registro. Se ele fosse crítico, violaria a regra. Portanto, esse teste fornece um caso de teste não crítico.'
        ]
      ],
      answer: 'c'
    }
  },
  {
    key: 'constraints',
    topic: 'Organizar relações',
    title: 'Reduzir a busca pelas restrições',
    requirements: [0, 6],
    text: `Quatro tarefas A, B, C e D ocupam as posições 1, 2, 3 e 4 de uma fila, uma tarefa por posição. A deve ocorrer antes de B, e B antes de D. Além disso, C não pode ocupar a posição 4. Trata-se de uma fila sequencial; não há execução simultânea neste problema.

As duas primeiras pistas fixam a ordem relativa A–B–D. Podemos inserir C antes de A, entre A e B, entre B e D ou depois de D. A última inserção é proibida, porque colocaria C na posição 4. Restam exatamente C–A–B–D, A–C–B–D e A–B–C–D. Assim, D ocupa a posição 4 em toda fila permitida, mas a posição de C ainda varia.

Essa representação reduz a busca: preservamos a cadeia já obrigatória e examinamos apenas onde a tarefa restante cabe. Quando uma nova pista é acrescentada, ela elimina filas da lista; não autoriza recuperar uma fila que já contrariava as pistas anteriores.`,
    question: {
      kind: 'application',
      prompt: 'Mantendo todas essas pistas, acrescenta-se que C e D não podem ocupar posições consecutivas. Qual tarefa passa a ocupar necessariamente a posição 3?',
      options: [
        [
          'a',
          'A tarefa A.',
          'As filas restantes são C–A–B–D e A–C–B–D. Nelas, A ocupa respectivamente as posições 2 e 1.'
        ],
        [
          'b',
          'A tarefa C.',
          'Como D está na posição 4, a nova pista impede C de ocupar a posição 3. C fica na posição 1 ou 2.'
        ],
        [
          'c',
          'A tarefa B.',
          'A nova pista elimina A–B–C–D. Nas duas filas restantes, C–A–B–D e A–C–B–D, B ocupa a posição 3.'
        ]
      ],
      answer: 'c'
    }
  },
  {
    key: 'possible',
    topic: 'Organizar relações',
    title: 'Distinguir um exemplo de uma garantia',
    requirements: [0, 1, 6],
    text: `Em um conjunto com pelo menos um estado permitido, uma afirmação é necessária quando vale em todos os estados; é possível quando vale em pelo menos um; é impossível quando não vale em nenhum. Uma afirmação necessária também é possível. Dizemos “possível, mas não necessária” quando há tanto um estado em que ela vale quanto outro em que não vale.

Considere três opções X, Y e Z, cada uma ativa (1) ou inativa (0). Valem as regras X → Y e Y → Z. Se X está ativa, as três precisam estar ativas. Se X está inativa e Y ativa, Z precisa estar ativa. Se X e Y estão inativas, Z pode assumir qualquer valor. Isso produz os quatro estados da tabela. Cada linha descreve valores simultâneos, não uma etapa de execução.

Uma observação nova restringe quais linhas continuam compatíveis com o problema. A conclusão deve considerar todas essas linhas restantes. Um estado que contradiga a observação não pode servir de contraexemplo; um estado válido que torne a conclusão falsa pode.`,
    table: {
      headers: ['X', 'Y', 'Z'],
      rows: [
        ['0', '0', '0'],
        ['0', '0', '1'],
        ['0', '1', '1'],
        ['1', '1', '1']
      ]
    },
    question: {
      kind: 'application',
      prompt: 'Observa-se agora Z = 1. Na ordem (X, Y, Z), qual par de estados prova que Y = 1 é possível, mas não necessário, entre os estados compatíveis com essa observação?',
      options: [
        [
          'a',
          '(0, 0, 1) e (0, 1, 1).',
          'Ambos respeitam as regras e a observação Z = 1. No primeiro, Y = 0; no segundo, Y = 1. Há um caso favorável e um contraexemplo à necessidade.'
        ],
        [
          'b',
          '(0, 0, 0) e (0, 1, 1).',
          'O primeiro estado respeita as regras gerais, mas contradiz a nova observação Z = 1. Ele não pode ser usado nesta comparação.'
        ],
        [
          'c',
          '(0, 1, 1) e (1, 1, 1).',
          'Os dois estados são compatíveis, mas ambos têm Y = 1. Eles mostram possibilidade, sem fornecer um contraexemplo à necessidade.'
        ]
      ],
      answer: 'a'
    }
  },
  {
    key: 'equation',
    topic: 'Raciocinar com quantidades',
    title: 'Representar quantidades antes e depois',
    requirements: [2, 6],
    text: `Duas filas P e Q contêm juntas 30 itens. Q tem 6 itens a mais que P. Se x representa a quantidade inicial de P, a quantidade inicial de Q é x + 6. Portanto, x + (x + 6) = 30. Subtraindo 6 dos dois lados e dividindo ambos por 2, obtemos x = 12. As quantidades iniciais são 12 e 18.

Agora transferimos 3 itens de Q para P, sem criar nem remover itens. P passa a ter 12 + 3 = 15, e Q passa a ter 18 − 3 = 15. O total permanece 30. A igualdade final das filas não significa que elas já eram iguais antes da transferência.

Em geral, transferir t itens de Q para P soma t à primeira quantidade e subtrai t da segunda. O valor de t precisa ser um inteiro não negativo e não pode superar a quantidade disponível em Q. Antes de escrever uma equação, identifique se cada relação descreve o estado inicial ou o final. Depois, confira tanto o total quanto a relação pedida no estado correto.`,
    question: {
      kind: 'application',
      prompt: 'Duas filas P e Q têm 48 itens ao todo. Depois de transferir 4 itens de Q para P, P fica com o dobro de Q. Quantos itens havia inicialmente em cada fila?',
      options: [
        [
          'a',
          'P tinha 32; Q tinha 16.',
          '32 e 16 seriam as quantidades finais da solução correta. Se fossem iniciais, a transferência produziria 36 e 12: P teria o triplo de Q.'
        ],
        [
          'b',
          'P tinha 28; Q tinha 20.',
          'Se P começa com x, Q começa com 48 − x. A condição final é x + 4 = 2(44 − x), que dá x = 28. Depois da transferência ficam 32 e 16, preservando o total e a relação de dobro.'
        ],
        [
          'c',
          'P tinha 20; Q tinha 28.',
          'Depois da transferência, as duas filas teriam 24 itens. O total estaria correto, mas P não teria o dobro de Q.'
        ]
      ],
      answer: 'b'
    }
  },
  {
    key: 'sequences',
    topic: 'Identificar sequências',
    title: 'Relacionar a atualização à posição do termo',
    requirements: [2, 3, 5],
    text: `Um acumulador registra primeiro o valor 5 e, a cada atualização, soma 3. Os valores são 5, 8, 11, 14 e assim por diante. Chamamos o valor na posição n de aₙ. A regra de atualização é aₙ₊₁ = aₙ + 3: para obter o próximo valor, usamos o atual.

O primeiro valor vem antes de qualquer atualização. Para chegar ao segundo, fazemos uma atualização; para chegar ao terceiro, fazemos duas. Por isso, aₙ = 5 + 3(n − 1). A quantidade de atualizações entre duas posições é a diferença entre seus índices, não a quantidade de termos que contamos incluindo as duas pontas.

Outra regra produz outro crescimento. Começando em 4 e dobrando a cada atualização, obtemos 4, 8, 16, 32. Agora a razão entre termos consecutivos é constante, e bₙ = 4 × 2^(n − 1). Somar uma quantidade fixa e multiplicar por um fator fixo não são operações intercambiáveis.

Uma lista finita, sozinha, admite várias regras. Use uma regra explicitamente dada ou justificada pelas condições do problema antes de prever ou reconstruir valores.`,
    question: {
      kind: 'application',
      prompt: 'Um acumulador soma sempre a mesma quantidade a cada atualização. O segundo valor registrado é 11 e o quinto é 23. Qual era o primeiro valor?',
      options: [
        [
          'a',
          '7.',
          'Entre as posições 2 e 5 há três atualizações. O aumento total é 23 − 11 = 12, portanto cada atualização soma 4. O primeiro valor era 11 − 4 = 7.'
        ],
        [
          'b',
          '8.',
          'Esse resultado surge ao dividir o aumento por quatro, contando os termos das posições 2 a 5. Entre esses quatro termos existem apenas três atualizações.'
        ],
        [
          'c',
          '11.',
          'O enunciado informa 11 como segundo valor. Como o incremento é 4, o primeiro precisa ser 4 unidades menor.'
        ]
      ],
      answer: 'a'
    }
  },
  {
    key: 'alternation',
    topic: 'Identificar sequências',
    title: 'Distinguir posições intercaladas de operações alternadas',
    requirements: [3, 5],
    text: `Na sequência 1, 10, 3, 20, 5, 30, podemos separar as posições ímpares, que contêm 1, 3, 5, das posições pares, que contêm 10, 20, 30. Mantendo essas regras, cada subsequência tem sua própria atualização: somar 2 ou somar 10. Os próximos termos são 7 e 40.

Outra situação ocorre quando um único valor recebe operações alternadas. Começando em 2, somar 3 e depois multiplicar por 2 produz 2 → 5 → 10. Inverter a ordem produz 2 → 4 → 7. A segunda operação atua sobre o resultado da primeira; por isso, as duas ordens não são equivalentes. Em símbolos, 2(x + 3) é diferente de 2x + 3.

Antes de separar uma sequência em posições pares e ímpares, verifique o que a regra descreve: duas subsequências ou atualizações sucessivas do mesmo valor. Para recuperar o valor inicial de uma série de atualizações, desfaça primeiro a última operação e prossiga de trás para a frente, usando as operações inversas.`,
    question: {
      kind: 'application',
      prompt: 'Um número passa por quatro atualizações, nesta ordem: somar 2, multiplicar por 3, somar 2 e multiplicar por 3. O resultado é 60. Qual era o número inicial?',
      options: [
        [
          'a',
          '6.',
          'Ao voltar de 60, dividir por 3, subtrair 2 e dividir por 3 leva a 6. Ainda falta desfazer a primeira soma de 2.'
        ],
        [
          'b',
          '4.',
          'Desfazendo as operações na ordem inversa: 60 ÷ 3 = 20; 20 − 2 = 18; 18 ÷ 3 = 6; 6 − 2 = 4. No sentido original, 4 → 6 → 18 → 20 → 60.'
        ],
        [
          'c',
          '18.',
          'Esse é o valor depois das duas primeiras atualizações. Ele aparece ao desfazer somente as duas últimas, não todas as quatro.'
        ]
      ],
      answer: 'b'
    }
  },
  {
    key: 'integrated',
    topic: 'Conferir a solução',
    title: 'Conferir ordem, valores e horários juntos',
    requirements: [0, 1, 2, 4, 6],
    text: `Uma proposta de execução precisa respeitar simultaneamente as restrições de ordem, as mudanças de quantidade e os intervalos de tempo. Uma ordem permitida ainda pode produzir um valor final incompatível com a observação. Um valor correto, por sua vez, não torna válido um horário calculado com uma etapa esquecida.

Considere um saldo inicial de 10 unidades. A tarefa P acrescenta 4 unidades e dura 2 minutos; a tarefa E retira 5 e dura 3 minutos. P deve terminar antes de E começar. Começando às 9h, sem pausas, P termina às 9h02 com saldo 14; E termina às 9h05 com saldo 9. Registrar os resultados intermediários permite conferir de onde vieram tanto o saldo quanto o horário final.

Para resolver um caso com várias ordens possíveis, liste primeiro as ordens que respeitam as pistas. Calcule depois as consequências de cada uma, mantendo a mesma situação inicial. Compare os resultados com todas as observações. Uma solução compatível demonstra possibilidade; só há determinação da ordem quando as demais possibilidades foram excluídas pelas condições.`,
    question: {
      kind: 'application',
      prompt: 'Uma simulação começa às 23h35 com saldo de 10 unidades. Cada tarefa ocorre uma vez, sem pausas nem sobreposições. A acrescenta 6 unidades e dura 20 minutos; B dobra o saldo e dura 15 minutos; C retira 4 unidades e dura 20 minutos. A ocorre antes de B, e C não pode ser a primeira. O saldo final observado é 24. Qual ordem e horário de término satisfazem todas as condições? Os horários após meia-noite referem-se ao dia seguinte.',
      options: [
        [
          'a',
          'A–B–C; término às 00h30.',
          'A duração está correta, mas os saldos seriam 10 → 16 → 32 → 28. Essa ordem contradiz o saldo final observado.'
        ],
        [
          'b',
          'A–C–B; término às 00h10.',
          'A ordem produz o saldo 24, mas as três tarefas somam 55 minutos. O horário indicado corresponde a somente 35 minutos e deixa de contabilizar 20 minutos.'
        ],
        [
          'c',
          'A–C–B; término às 00h30.',
          'As pistas permitem apenas A–B–C e A–C–B. A segunda produz 10 → 16 → 12 → 24. A duração total é 55 minutos: 25 até meia-noite e mais 30, terminando às 00h30 do dia seguinte.'
        ]
      ],
      answer: 'c'
    }
  }
];

export const programmerOrder = [
  'statements',
  'and-or',
  'negation',
  'conditional',
  'necessary',
  'contrapositive',
  'conditional-recall',
  'validity',
  'chain',
  'sets',
  'quantifiers',
  'constraints',
  'grid',
  'possible',
  'classification',
  'counting-sets',
  'equation',
  'ratio',
  'percentage',
  'counting',
  'sequences',
  'alternation',
  'space',
  'rotation',
  'time',
  'calendar',
  'integrated'
];

export const sqlLessons:Lesson[]=[
 {key:'sql-table',topic:'Consultas SQL',title:'A tabela e a pergunta',requirements:[0],text:'Imagine um catálogo de cursos. Cada linha descreve um curso; as colunas id, nome e instituicao registram atributos. A coluna id distingue linhas mesmo quando dois cursos têm o mesmo nome. SELECT nome, instituicao FROM cursos devolve essas duas colunas para cada linha. SELECT define o que aparece; FROM, de onde vêm os dados. Essa escolha de colunas é chamada projeção. A consulta não altera a tabela de origem.\n\nO resultado é tabular e pode estar vazio. Sem ORDER BY, a ordem das linhas não é garantida. Os exemplos usam a forma comum dessas cláusulas; tipos e extensões variam entre sistemas gerenciadores.',table:{headers:['id','nome','instituicao'],rows:[['1','Logica','Aurora'],['2','Dados','Horizonte'],['3','Algebra','Aurora'],['4','Redes','NULL (ausência de valor)']]}},
 {key:'sql-where',topic:'Consultas SQL',title:'Aplicar uma condição a cada linha',requirements:[0],text:"Para obter nomes de cursos de uma instituição, combinamos projeção e seleção de linhas: SELECT nome FROM cursos WHERE instituicao = 'Horizonte'. WHERE avalia a condição por linha; ficam apenas aquelas em que o resultado é verdadeiro. SELECT conserva somente a coluna nome. O texto entre aspas simples é um valor, e instituicao é o nome da coluna.\n\nNa tabela abaixo, examine primeiro a instituição de cada linha, decida quais passam e só então projete a coluna solicitada. A sequência escrita das cláusulas não é uma instrução para percorrer manualmente a tabela.",table:{headers:['id','nome','instituicao'],rows:[['1','Logica','Aurora'],['2','Dados','Horizonte'],['3','Algebra','Aurora'],['4','Redes','NULL']]},question:{kind:'application',prompt:"Qual conjunto de valores é devolvido por SELECT nome FROM cursos WHERE instituicao = 'Aurora', sem considerar a ordem?",options:[['a','Aurora e Aurora','Esses valores pertencem à coluna instituicao. O filtro usa essa coluna, mas SELECT pede nome.'],['b','Logica e Algebra','As linhas 1 e 3 atendem ao filtro; projetar nome devolve Logica e Algebra. A ordem não foi especificada.'],['c','Dados e Redes','Dados pertence a Horizonte e Redes tem instituição ausente. Nenhuma dessas linhas satisfaz a igualdade com Aurora.']],answer:'b'}},
 {key:'sql-null',topic:'Consultas SQL',title:'Distinguir ausência de valor de diferença',requirements:[0],text:"NULL representa ausência de valor; não é uma instituição chamada NULL nem uma string vazia. As comparações usuais com NULL produzem desconhecido. Como WHERE só mantém verdadeiro, instituicao <> 'Aurora' não inclui automaticamente as linhas de instituição ausente. Para testá-las, use instituicao IS NULL.\n\nAND exige duas condições verdadeiras; OR aceita pelo menos uma verdadeira. Para incluir instituições diferentes de Aurora ou ausentes, a condição é instituicao <> 'Aurora' OR instituicao IS NULL. Os parênteses tornam explícito o agrupamento quando misturamos AND e OR.",question:{kind:'application',prompt:"Uma linha tem instituicao NULL. Compare A: instituicao <> 'Aurora' e B: instituicao <> 'Aurora' OR instituicao IS NULL. Em quais filtros essa linha permanece?",options:[['a','Somente em A','A comparação com NULL é desconhecida; sozinha, não passa por WHERE.'],['b','Em A e em B','B é verdadeiro porque IS NULL é verdadeiro. Isso não transforma A, isoladamente, em verdadeiro.'],['c','Somente em B','Em A, o resultado é desconhecido. Em B, desconhecido OR verdadeiro é verdadeiro, portanto a linha permanece.']],answer:'c'}},
 {key:'sql-order',topic:'Consultas SQL',title:'Definir a ordem que será utilizada',requirements:[0],text:'Uma consulta pode devolver as linhas certas em ordens diferentes. Se a apresentação exige ordem, declare ORDER BY. Por exemplo: SELECT nome FROM cursos WHERE instituicao IS NOT NULL ORDER BY id DESC. O filtro elimina a instituição ausente; a projeção mostra nomes; a ordenação usa id decrescente, mesmo que id não apareça no resultado.\n\nASC indica ordem crescente e é o padrão; DESC indica decrescente. Empates em uma coluna exigem outra chave quando a ordem total importa, como ORDER BY instituicao ASC, id ASC. ORDER BY não elimina duplicatas: ordenação e eliminação de repetições são operações diferentes.',table:{headers:['id','nome','instituicao'],rows:[['1','Logica','Aurora'],['2','Dados','Horizonte'],['3','Algebra','Aurora'],['4','Redes','NULL']]},question:{kind:'application',prompt:"Na tabela, qual lista resulta de SELECT nome FROM cursos WHERE instituicao = 'Aurora' ORDER BY id DESC?",options:[['a','Algebra, Logica','O filtro conserva ids 1 e 3. Em ordem decrescente de id, 3 vem antes de 1; SELECT mostra os nomes.'],['b','Logica, Algebra','São os nomes corretos, mas esta é a ordem crescente dos ids, contrária a DESC.'],['c','Redes, Algebra','O id 4 seria o primeiro em uma ordenação geral, mas sua instituição ausente não atende ao filtro.']],answer:'a'}},
 {key:'sql-recall',topic:'Consultas SQL',title:'Retomar uma ideia',requirements:[0],text:'',question:{kind:'recall',prompt:'Qual cláusula filtra linhas segundo uma condição?',options:[['a','SELECT','Escolhe expressões e colunas do resultado.'],['b','FROM','Define as tabelas ou relações de origem.'],['c','WHERE','Mantém as linhas cuja condição é verdadeira.'],['d','ORDER BY','Ordena as linhas do resultado.']],answer:'c'}}
];

export function contestLessons(index:number):Lesson[]{
 if(index===2)return sqlLessons;
 const base=index===1?programmerOrder.map(key=>programmerReplacements.find(l=>l.key===key)??logicLessons.find(l=>l.key===key)!):logicLessons;
 const after:Record<string,string>={counting:'math-check',classification:'classify-apply',space:'space-apply',rotation:'rotation-apply'};
 return base.flatMap(l=>[l,...supplementalLogicLessons.filter(x=>x.key===after[l.key])]).map(l=>({...l,...(l.question?{question:{...l.question,options:l.question.options.toSorted(([a],[b])=>a.localeCompare(b))}}:{})}));
}
