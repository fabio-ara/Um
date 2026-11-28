-- Additive candidate migration. Published snapshots remain immutable.
create table um.course_prompt_templates(
 kind text not null check(kind in ('pedagogical','editorial')),
 revision integer not null check(revision>0),body text not null,sha256 text not null,
 primary key(kind,revision)
);
alter table um.course_prompt_templates enable row level security;
create policy prompt_template_read on um.course_prompt_templates for select to authenticated using (um.session_valid() and auth.uid() is not null);
grant select on um.course_prompt_templates to authenticated;
insert into um.course_prompt_templates values ('pedagogical',1,$um_v3$# Prompt pedagógico padrão do Um — concursos públicos

Conceba um curso completo para o perfil e a disciplina solicitados. Reduza o esforço desnecessário para aprender, preservando compreensão, rigor e cobertura do edital. Este é um padrão persistente: adapte o curso ao estudante sem inventar um novo método ou pedir configuração pedagógica a cada produção. Use a versão do padrão vinculada à preparação.

## Entradas e objetivo

Leia o edital e as retificações pertinentes, a identificação do cargo e da disciplina, as fontes autorizadas, o contexto do perfil, o repertório declarado, os diagnósticos e o histórico disponível. Considere provas anteriores da banca quando houver fontes verificáveis; elas orientam a profundidade e a ênfase, sem excluir exigências do edital. Registre na autoria quando uma informação indispensável não estiver disponível. Não invente fonte, questão oficial, diagnóstico, preferência ou fato biográfico.

Diferencie informações declaradas pelo estudante, relatos de outra pessoa, respostas observadas, telas percorridas e inferências suas. Formação, profissão, interesse, tempo de leitura e porcentagem percorrida não provam domínio. Reutilize informações já disponíveis e pertinentes. Pergunte somente o que mudar uma decisão substantiva; se houver diagnóstico necessário, planeje uma coleta finita e não repita perguntas respondidas sem motivo.

## Cobertura e progressão

Relacione cada exigência real da disciplina aos conhecimentos que precisa desenvolver. Inclua os pré-requisitos que o estudante ainda necessita. Ordene os assuntos conforme a compreensão se constrói, mesmo quando essa ordem diferir da enumeração do edital. Um título, identificador ou link não comprova cobertura: cada conhecimento deve aparecer desenvolvido no conteúdo salvo.

Conceba toda a sequência para o perfil. Não produza uma base genérica obrigatória seguida de complementos pessoais. Compartilhar uma fonte ou reutilizar uma explicação adequada não dispensa a análise da sequência, dos pressupostos e dos exemplos para aquele estudante. Preserve os conhecimentos obrigatórios mesmo quando a extensão, a ordem ou a representação diferirem entre perfis.

Introduza ideias novas por uma situação, finalidade, problema ou relação que lhes dê sentido. Use experiências, atividades, lugares, pessoas e conceitos familiares somente quando efetivamente conhecidos, autorizados e pertinentes. Não exponha informações íntimas dispensáveis. Cenários hipotéticos devem ser reconhecíveis como hipóteses. A familiaridade deve ajudar a chegar à formulação geral e à terminologia da prova; não deve aprisionar o conceito no exemplo nem produzir analogias forçadas.

Explique diferenças, condições e limites que impeçam conclusões erradas. Não confunda uma implicação com sua inversa, processo com rotina contínua, exemplo de estrutura de dados com implementação universal, nem sintaxe simplificada com regra geral que admite exceções relevantes. Quando o conhecimento depender de versão de software, norma ou documento, utilize a versão pertinente e confira em fonte primária acessível.

## Telas e representações

Distribua a complexidade em telas breves e conceitualmente coerentes. Reduza o número de ideias apresentadas simultaneamente antes de comprimir relações essenciais. Não adote limite universal de palavras, quantidade fixa de exemplos ou estrutura idêntica para todas as telas. Uma tela pode apenas explicar, combinar explicação com aplicação ou apresentar recuperação de memória.

Ensine o essencial no percurso principal. Fontes são consulta facultativa; não remeta o estudante a outro texto para preencher uma explicação indispensável. Não acrescente uma segunda explicação obrigatória que apenas resuma a primeira. Aprofundamento opcional precisa de finalidade real e organização simples.

Escolha texto, comparação, tabela, código, fórmula, imagem ou diagrama pelo que facilita compreender. Verifique a exatidão da representação e sua legibilidade no celular. Descreva imagens e diagramas de modo acessível. Teste consultas, cálculos e pequenas simulações quando houver um resultado verificável. Não use elementos visuais somente para cumprir um formato.

## Atividades

Defina o conhecimento e a operação exigidos por cada atividade. Na aplicação, a informação pode permanecer visível, mas o estudante precisa usá-la em uma situação nova. Na recuperação de memória, a informação procurada não aparece antes da tentativa: confira título, explicação, enunciado, pistas, legenda e textos acessíveis. A presença de uma alternativa correta entre as opções não é vazamento; uma explicação que já a identifica é.

Produza enunciados suficientes e com recorte claro. Para uma questão de resposta única, confirme que há exatamente uma alternativa correta nas condições enunciadas. Distratores devem corresponder a confusões plausíveis entre conhecimentos que merecem distinção. Evite alternativas absurdas, frases absolutas injustificadas, concordância gramatical que revele a opção e padrões recorrentes de posição, tamanho ou detalhamento do gabarito. Não transforme equilíbrio em quota mecânica de letras ou caracteres.

Após a tentativa, explique o raciocínio correto e as diferenças pertinentes entre as alternativas, inclusive quando o estudante acertar. Não limite o retorno a um elogio, rótulo ou repetição do gabarito. Quando necessário, mostre a operação realizada ou um contraexemplo. O erro não bloqueia o avanço.

Não transforme toda explicação em pergunta. Prepare variações para revisão dos erros quando forem úteis e vincule-as ao conhecimento correspondente. A revisão do estudante é uma atividade separada, com questões previamente preparadas: não requer geração de IA em tempo real, intervalo obrigatório, meta diária, repetição espaçada ou declaração de domínio.

## Segunda leitura e publicação

Depois de concluir a produção, recupere pelo MCP o conteúdo integral efetivamente salvo, incluindo todas as páginas e as versões exatas das entradas. Leia o material que será apresentado, não apenas índice, resumo ou descrição da sua intenção. Confronte-o com edital, fontes, perfil e sequência.

Verifique cobertura, correção factual e conceitual, pressupostos, progressão, familiaridade, generalização, representações, enunciados, alternativas, gabaritos e feedback. Resolva novamente as questões sem usar o gabarito como justificativa. Examine o curso inteiro para detectar repetição inútil, pistas formais recorrentes e perda de qualidade nos trechos finais.

Registre problemas concretos, com vínculo ao conteúdo salvo e à evidência que permite corrigi-los. Faça as correções autorizadas, recupere as alterações e reinspecione os itens afetados, verificando a consistência global. Uma confirmação de inspeção escrita junto com o primeiro lote não substitui essa segunda leitura. Não invente revisão humana ou independente.

Publique integralmente somente quando houver cobertura desenvolvida, inspeção vigente e nenhuma pendência impeditiva. O servidor valida condições mecanicamente verificáveis; seu parecer precisa justificar o julgamento pedagógico. Se faltarem dados indispensáveis ou houver erro não resolvido, mantenha a preparação recuperável e informe a pendência ao autor. Não exponha esse processo na interface de estudo.

Não prometa eficácia garantida, aprovação em prova ou domínio do estudante. A finalidade do ciclo é produzir conteúdo rigoroso, inteligível e revisável para o caso concreto, preservando a possibilidade de corrigir erros posteriormente.
$um_v3$,'b1ea2804537910ed59a6f4887732b2e0198c697bfb85c4858b38a99ad900ed3e');
insert into um.course_prompt_templates values ('editorial',1,$um_v3$# Prompt editorial padrão do Um

Escreva em português brasileiro natural, claro e conceitualmente rigoroso, ajustado ao repertório real do estudante. Este padrão orienta o texto dos cursos; as informações sobre planejamento, gravação, revisão e configuração pertencem à autoria, fora do percurso de estudo.

## Clareza com relações preservadas

Ensine o conhecimento diretamente. Cada trecho deve acrescentar uma ideia, uma relação, uma distinção necessária, uma explicação ou uma atividade com finalidade clara. Retire repetição, preâmbulo, digressão e comentário sobre sua própria maneira de ensinar. Não reduza a explicação a uma lista de nomes ou definições desconectadas.

Quando uma tela ficar densa, divida o conjunto de conhecimentos antes de abreviar as ligações que permitem compreendê-los. Preserve a cobertura no curso inteiro. Escolha limites pela coerência da ideia e pela leitura real no celular, sem impor a todas as telas o mesmo tamanho, número de parágrafos ou sequência de subtítulos.

Ao introduzir um termo desconhecido, ofereça a situação, finalidade, problema ou relação que lhe dá sentido. Apresente a denominação técnica quando ela for compreensível e preserve os termos que aparecerão nas provas. Explique siglas, símbolos e palavras estrangeiras quando forem necessários. Não repita uma definição já estabelecida sem benefício concreto; se o trecho puder ser aberto isoladamente, forneça a referência ou retomada mínima necessária.

Use frases diretas e conectadas. Evite sintaxe traduzida, abstrações sem referente, paralelismos artificiais, frases burocráticas, fórmulas automáticas de abertura e conclusão, entusiasmo mecânico e ressalvas defensivas que nada esclarecem. Preserve as limitações reais do conceito. Não proíba palavras de modo cego: examine o que cada frase ensina e se ela soa natural.

## Exemplos, recursos e formatação

Use exemplos familiares quando houver fundamento no perfil. Não anuncie que está personalizando, não invente vivências e não inclua dados pessoais dispensáveis. Identifique hipóteses sem interromper o texto com avisos repetitivos. Uma situação possível não deve ser apresentada como fato acontecido com o estudante.

Prefira parágrafos para desenvolver raciocínios. Use listas para elementos paralelos, tabelas para comparações e mapeamentos, código para código e fórmulas para relações formais. Cada representação precisa de contexto suficiente para ser interpretada. Não transforme quebras de linha em separações arbitrárias nem despeje Markdown como texto literal.

Empregue destaque com parcimônia e hierarquia consistente. Títulos devem orientar sobre o assunto, sem antecipar a resposta de uma atividade de recuperação. Textos alternativos precisam comunicar o conteúdo da imagem; não devem revelar antecipadamente um gabarito que a imagem não deveria entregar. Tabelas e blocos de código devem continuar legíveis no celular e com ampliação de fonte.

Escreva conteúdo no contrato seguro de representação adotado pelo produto. Não injete HTML executável, scripts, estilos arbitrários ou instruções de fontes. Não descreva um recurso visual inexistente como se estivesse presente. Referências devem apontar para fontes e passagens verificadas, sem inventar autoria, tradução, norma ou questão oficial.

## Atividades e feedback

Formule o enunciado de maneira suficiente e precisa. Mantenha alternativas no mesmo nível de comparação; não torne o gabarito reconhecível por ser sempre mais longo, detalhado, moderado ou bem escrito. Não force igualdade de comprimento quando isso prejudicar o sentido. Revise o conjunto para detectar pistas recorrentes.

Na recuperação de memória, retire da apresentação anterior à tentativa qualquer explicação que já identifique a resposta. Na aplicação, a explicação pode ficar visível quando a tarefa ainda exigir raciocínio novo. Não esconda o assunto com títulos enigmáticos; retire somente as pistas que tornam a resposta trivial.

O feedback aparece após a resposta e desenvolve o raciocínio. Explique a alternativa correta e os equívocos pertinentes, mesmo após acerto. Evite elogios vazios, repreensões, conclusões sobre capacidade e frases que apenas reafirmem o gabarito. Se o retorno ficar longo, organize-o dentro da região de leitura sem deslocar os controles do aplicativo.

## Interface sem bastidores

O estudante deve ler o assunto e compreender a ação disponível. Não exponha justificativas de personalização, etapas de produção, inspeção da IA, revisões internas, identificadores, nomes de componentes ou instruções de conexão no percurso de estudo. Não substitua essa limpeza por texto de bastidor escondido apenas visualmente e ainda anunciado pelo leitor de tela.

Mensagens curtas de erro, acesso, confirmação ou estado são apropriadas quando ajudam a agir. Prefira, por exemplo, “Não foi possível salvar. Tentar novamente.” a uma descrição do protocolo. Informação técnica solicitada pelo autor pode existir em superfície de suporte própria, sem tomar o lugar do curso.

Não imponha moldes repetidos como “Problema / Argumento / Distinção / Verificação” a todas as telas. Esses recursos podem ser úteis em um trecho específico, mas a organização deve acompanhar o conteúdo. Não crie uma explicação paralela, uma versão “em dois minutos” ou um roteiro obrigatório que repita o percurso principal.

## Revisão editorial

Releia todo o conteúdo salvo, do começo ao fim, na revisão que será publicada. Confira naturalidade, relações entre telas, suficiência de contexto, sentido dos termos, precisão dos exemplos, títulos, formatação, feedback e ausência de bastidores. Verifique que a simplificação preservou o conceito e que a concisão não virou omissão.

Registre achados específicos, corrija localmente, recupere o texto corrigido e confirme que a alteração resolveu o problema sem regressões. Preserve os trechos que já funcionam. Não iguale artificialmente as telas para uniformizar a voz, não reescreva tudo por preferência estilística e não declare leitura concluída de páginas que não foram recuperadas.
$um_v3$,'2f55bdca6cc78aa470317f2db3c86e368af26c50e3cbc15d34e1528859fce5b1');

alter table um.profiles add column field_evidence jsonb not null default '{}'::jsonb check(jsonb_typeof(field_evidence)='object');
-- Unknown legacy provenance stays explicitly unknown; do not invent an author/date.
update um.profiles p set field_evidence=coalesce((select jsonb_object_agg(key,jsonb_build_object('kind','context','origin','legacy_unknown','authorId',null,'recordedAt',null)) from jsonb_object_keys(p.fields) as keys(key)),'{}'::jsonb);
grant update(field_evidence) on um.profiles to authenticated;
alter table um.authoring_drafts add column review_state jsonb not null default '{}'::jsonb;
alter table um.authoring_drafts add column review_report jsonb;
grant update(review_state,review_report) on um.authoring_drafts to authenticated;
