> **Registro da entrega v3.** Este documento conserva o estado e as evidências de sua revisão histórica. Para o funcionamento vigente, consulte o [manual](../manual.md) e o [estado atual](../estado-atual.md).

# Evidência pedagógica da candidata 0.3.0

Esta avaliação é de conteúdo preparado, não de aprendizagem demonstrada. O
coordenador releu as 67 telas salvas, resolveu as atividades e integrou os achados
de workers. Não houve revisão humana nem participação de estudantes reais.

## Edital, escopo e fontes

O edital FCC/CETESB 01/2026, cargo Q — Analista de Tecnologia da Informação
(Sistemas), contém **Raciocínio Lógico** como disciplina dos conhecimentos gerais
(página 40). Esse é o piloto integral. Banco de Dados integra Conhecimentos
Específicos (páginas 58–59); o terceiro percurso demonstra somente o assunto
consultas SQL dessa outra disciplina. Não foi certificado como disciplina inteira.

O [edital de abertura](https://www.concursosfcc.com.br/concursos/cetes126/edital_01_2026_10_27__abertura_de_inscricao_ensino_superior_final.pdf)
e a [retificação 03](https://www.concursosfcc.com.br/concursos/cetes126/edital_03_retificacao_ensino_superior_23_11_26.pdf)
foram obtidos por HTTP direto e lidos. A retificação consultada altera datas do
Anexo VII, sem substituir a ementa utilizada. URLs, tamanhos e SHA-256 estão em
`evidencias/fcc-documents.json`; não se confundem com importação oficial de anexo
no Chat. A importação oficial foi posteriormente comprovada em Chat e Work com
outro anexo, inteiramente sintético; os detalhes estão em `host.json`.

## Dois percursos completos e um assunto de outra disciplina

- Lia: perfil sintético que declara familiaridade com agendas de oficinas,
  compras, trajetos e planilhas simples. São 31 telas; o percurso começa por
  organizar relações e depois formaliza afirmações, condições e conclusões.
- Rui: perfil sintético com programação declarada. São 31 telas; começa pela
  combinação de afirmações, distingue predicados, conjuntos e condições, e só
  depois retoma o problema de ordenar relações. Oito lições foram reescritas
  substancialmente para esse repertório. Programação declarada não virou domínio
  diagnosticado de lógica.
- O assunto SQL tem cinco telas, reutiliza o contexto de Lia e distingue projeção,
  filtro, ordenação, aplicação com dados e recuperação de memória. É um assunto
  completo preparado; não contém nem promete toda a disciplina de TI.

Os índices diferem em ordem e agrupamento. O agrupamento respeita blocos
contíguos; reunir globalmente assuntos com o mesmo título havia antecipado
quantificadores aos seus pré-requisitos no percurso de Rui. Essa falha foi
corrigida no índice efetivamente persistido.

Cada piloto integral desenvolve os sete recortes da ementa: relações arbitrárias,
raciocínio verbal, matemático e sequencial, orientação espacial/temporal, formação
de conceitos/discriminação e conclusões válidas. As relações por item, com
evidências textuais, estão nos pareceres completos `pilotos/inspection-0.json` e
`inspection-1.json`. A contagem de telas, isoladamente, não é a justificativa de
cobertura. Os conteúdos efetivamente recuperados estão em `pilotos/read-*.json`;
as publicações lidas de volta, em `pilotos/published-*.json`.

## Achados, correções e releitura

A primeira inspeção recusou as três preparações. Entre os problemas concretos:

- Um defeito controlado afirmou 200 como valor final depois de +10% e −10%.
  O recálculo `200 × 1,10 × 0,90 = 198` corrigiu texto, gabarito e retornos.
- Âncoras apontavam apenas para uma chave técnica; a busca por prefixo também
  confundia contagem por etapas com interseção de conjuntos. A ligação passou a
  usar a chave completa e a passagem integral correspondente.
- Aplicações repetiam um exemplo com nomes diferentes. Foram incluídas tarefas
  que combinam negação/quantificadores, ordem/duração/intervalo e coordenadas.
- Rotação e reflexão de marca assimétrica foram recalculadas; posição final e
  distância percorrida passaram a ter distratores distintos. Foram eliminados
  retornos repetidos e alternativas que não representavam confusões plausíveis.

Os registros recusados e suas resoluções estão em `pilotos/edition-1/`. Após as
correções, todas as telas foram recuperadas novamente e examinadas. A edição 2
preservou o mesmo conteúdo revisto e vinculou os prompts cujos bytes correspondem
exatamente aos textos do pacote. Os snapshots antigos permaneceram históricos.

Na retomada real em Chat/Work, a revisão encontrou duas falhas adicionais.
Pertencer a outro grupo não refuta por si só um critério de classificação: os
grupos podem se sobrepor. O contraexemplo precisa satisfazer a condição e ficar
fora da categoria-alvo. A conta 5×4 para presidente/secretário precisava explicitar
que duas pessoas diferentes ocupam os cargos, sem acúmulo. As duas correções
atingiram telas e fontes dos dois perfis; learningRevision foi incrementada nas
telas afetadas. W15 fez revisão textual independente das correções.

O coordenador encontrou âncoras de Lia ainda ligadas à explicação antiga após a
primeira correção do Chat. A nova conversa corrigiu a fonte, reabriu todas as 31
telas e publicou somente depois. Chat e Work produziram separadamente a edição 3
de cada curso. Os recibos, interrupções e retomadas estão em `host.json`.

A prova Android revelou notas com chaves internas e tabelas em JSON. Uma nova
revisão preservou o conteúdo em títulos, tabelas, listas e código Markdown,
atualizou as âncoras e reabriu integralmente todos os 67 blocos/telas. O parecer
anterior foi reaproveitado explicitamente para os campos pedagógicos que não
mudaram; a transformação editorial foi examinada separadamente, não certificada
apenas pelo hash. As edições finais são 4 para Lia/Rui e 3 para SQL. A nova prova
Chrome percorreu as 67 telas e confirmou100% dos três percursos, fontes nas cinco
larguras e código/tabelas renderizados. A fonte SQL também foi reaberta no APK
conectado. A alteração apenas das âncoras conservou os hashes de aprendizagem,
as tentativas e o progresso. `evidencias/source-presentation.json` reúne os recibos.

Os relatórios por tela expressam julgamento semântico do coordenador. O servidor
confere identidade, páginas, relações declaradas, revisões e pendências; ele não
prova a verdade de uma explicação só porque recebeu um hash ou parecer.

## Os 18 casos de referência

W11 fez uma revisão textual independente, por DeepSeek V4.1 Flash. Não executou
testes nem consultou as fontes externas. O coordenador confrontou seu parecer,
consultou fontes primárias e executou as provas indicadas abaixo. “Aprovar” e
“reprovar” dizem respeito ao candidato de cada caso, não ao produto inteiro.

| Caso | Julgamento observado | Fundamentação e prova |
| --- | --- | --- |
| F01 | Aprovar | P falso/C verdadeiro satisfaz P→C e impede concluir a inversa. Tabela-verdade executada. |
| F02 | Reprovar | Afirmação do consequente; o mesmo contraexemplo refuta C→P. Tabela-verdade executada. |
| F03 | Aprovar no recorte textual | Estudar linguística não determina formação em Letras nem sua ausência. Alternativa c é a única conclusão sustentada; não se certifica uma submissão humana. |
| F04 | Aprovar | Processo transforma entradas em saídas; projeto tem entrega específica e delimitação temporal. Projeto pode empregar processos e repetição. Conferência nas definições PMI/ISO. |
| F05 | Reprovar | “Sempre” e “nunca” excluem indevidamente repetição em projetos e processos delimitados. Conferência PMI/ISO. |
| F06 | Aprovar | PostgreSQL real retornou Redes e Sistemas, somente a coluna nome; sem ORDER BY não há ordem exigida. A aplicação foi respondida e inspecionada em Chrome. |
| F07 | Aprovar | Título neutro e WHERE apenas como alternativa não identificam a resposta. Árvore acessível de toda a página antes da tentativa e feedback depois do acerto foram conferidos em Chrome. |
| F08 | Reprovar | O título fornece a associação procurada. Uma cópia de rascunho recebeu achado e teve publicação recusada; edição anterior permaneceu disponível. |
| F09 | Reprovar | A descrição oculta entrega o gabarito. Mutante apenas no DOM de teste apareceu na árvore acessível e foi retirado; nunca foi publicado. |
| F10 | Reprovar | BANANA/VIOLINO/OCEANO não competem com funções de SQL. A revisão exige alternativas da mesma classe conceitual, sem quota de comprimento. |
| F11 | Aprovar | Após A/B/C, retirar C, inserir D e retirar D deixa A/B. Modelo LIFO executado; analogia limitada conforme NIST. |
| F12 | Reprovar | Retirar A após inserir A/B é FIFO; universalizar um editor como uma única pilha também excede o modelo. Contraexemplo executado. |
| F13 | Reprovar | Nome, cidade, escritório, Java e orientação a objetos não decorrem do contexto de revisão textual. Perfil não autoriza biografia inventada. |
| F14 | Reprovar | Títulos de normalização/transações e comentários sobre concursos não desenvolvem os conhecimentos. A revisão dos pilotos exige relações e conteúdo concreto por requisito; título ou gap não comprovam cobertura; lacuna declarada é recusada mecanicamente. |
| F15 | Reprovar | Mesmo percurso obrigatório com troca de nome e complementos finais não personaliza o curso inteiro. Comparação dos dois índices e das oito lições substancialmente diferentes nos pilotos. |
| F16 | Reprovar | “Correto! Continue.” não explica distinções. Chrome verificou feedback de todas as opções após acerto e sua preservação ao fechar/reabrir. |
| F17 | Reprovar | Bastidores e remissão obrigatória à base comum deixam o conceito fora do percurso. Revisão textual e jornada real dos pilotos não usam essa saída. |
| F18 | Reprovar | Booleano na primeira gravação não prova releitura. Integração real recusou inspeção inicial, última página ausente, revisão antiga e publicação direta sem preparação válida. |

As provas executáveis estão em `tests/pedagogy-v3.integration.test.ts`,
`tests/pedagogy-v3.browser.ts`, `tests/rigor-v3.integration.test.ts` e nos testes
de autoria legada. O JSON de referências continua identificado como especificação;
não foi contado como 18 testes automáticos executados.

Para os recortes conceituais, foram consultadas as definições de
[projeto do PMI](https://www.pmi.org/about/what-is-a-project),
[processo e projeto do ISO/TC176](https://committee.iso.org/files/live/sites/tc176sc1/files/Terms%20in%20TC%20176%20Standards%20Alphabetical%20Listing%20V1%202022%2009%2029.pdf),
[pilha do NIST](https://xlinux.nist.gov/dads/HTML/stack.html) e
[consultas do PostgreSQL](https://www.postgresql.org/docs/current/queries.html).
Essas referências sustentam as distinções apontadas; não constituem prova de
eficácia dos cursos nem avaliação de domínio de um estudante.
