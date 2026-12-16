# Experiência do Um 0.12.0

A revisão parte de `4cb129b6ac45901efb8946da8615f1db0a5e6df2`, preservando a distribuição 0.11.1 e os testes posteriores. A ficha continua guiada, sem IA no preenchimento. A entrega substitui a escolha extensa e os comandos repetidos por coleção, perguntas progressivas e edição no próprio lugar. A disponibilidade de cada canal e os recibos ficam no [registro de continuidade](continuidade-0.12.0.md).

## Percursos e regras atuais

| Superfície | Comportamento |
| --- | --- |
| Entrada e Conta | E-mail, Senha e Entrar; Criar conta e Usar código discretos. Recuperação, convite e destino recebido permanecem. Sessão válida abre Estudar. |
| Estudar | “O que você quer estudar?”, cursos e preparações pelo nome; Estudar para concurso e Relacionar assuntos levam finalidades explícitas. Sem área intermediária vazia. |
| Meu repertório — N01 | Um toque abre Minha coleção, inclusive na primeira sincronização e no perfil vazio. Adicionar abre a escolha compacta; Tudo, Pessoas e personagens e Lugares compartilham a área. |
| Cadastro | A família escolhida substitui a grade; Rotina cabe em 320 × 640. Experiência e rotina começam pela pergunta natural, sem título obrigatório. Até três perguntas sem resposta, depois Mais perguntas. |
| Leitura e edição | Identificação aparece uma vez no título. Lápis abre uma única resposta no lugar; opções secundárias ficam no menu contextual. Ocasiões vêm antes das perguntas adicionais. |
| Pergunta própria | Restrita à ficha por padrão; formato e alcance são editáveis. Salvar abre a pergunta imediatamente; responder é opcional. |
| Coleção e busca | Linhas inteiras acionáveis, identificação segura e metadados. Nenhum corpo privado na projeção de lista. Busca paginada procura também texto autorizado e pode abrir a ocasião ou resposta encontrada. |
| Referências | Buscar, conferir, criar e reutilizar no mesmo painel; retorno à seleção da frase. Nome compartilhado e papel local são distintos. Homônimos permanecem separados. |
| Relações | Relação manual entre referências, consultável de ambos os lados, com papel, período, origem e certeza. Correção, retirada e recuperação preservam registros e histórico. |
| Tempo | Expressão literal, desconhecido, data parcial, intervalo, idade e frequência podem coexistir. Fase e ocasião têm tipos distintos; ciclos são recusados. Retirar um marco conserva as palavras. |
| Retirada | Resposta, ocasião e ficha têm comandos e contagens distintos. O servidor confere impacto e revisão, incluindo dados antigos parcialmente adaptados. Cancelar, Escape e Enter não confirmam retirada. Desfazer não renova consentimento. |
| Preparação e MCP | Conteúdo abre somente por escolha explícita. Prévia exata por curso, versão adaptada, autoria e evidência de estudo autorizadas separadamente. Nenhum método novo de leitura privada para o MCP. |
| Rascunhos e conexão | Rascunho local, Envio pendente e Gravação confirmada; intenção e recibo permitem repetição sem duplicar. Conflitos preservam versões. Três formatos antigos continuam acessíveis. |

U01 passa a ser seletiva: decisões de destino, gravação, compartilhamento e retirada têm nome curto visível. Lápis ao lado do objeto, menu contextual e fechar podem usar só ícone com nome acessível. Setas ficam na navegação. O padrão compartilhado mantém foco, teclado, alvos de 44 px, contraste, rótulos de campos, nomes e conteúdo. Não depende de passar o mouse.

## Antes e depois

As capturas usam somente dados fictícios e o retorno nativo do instrumento. As medidas são coletadas antes de clicar no próximo alvo, sem rolagem automática para ocultar o problema.

| Medida | Antes | Depois |
| --- | ---: | ---: |
| Rotina em 320 × 640, topo / altura | 1.211,86 / 100,59 px, fora do visor | 471,13 / 44 px, dentro do visor |
| Rotina em 360 × 800, topo / altura | 1.121,05 / 100,59 px, fora do visor | 471,13 / 44 px, dentro do visor |
| Primeira linha da mesma coleção em 360 px, topo / altura | 570,33 / 158 px | 520,38 / 44,39 px |
| Separação entre Adicionar e filtros | 0 px | 12 px |
| Ficha antiga com 21 registros | 21 linhas; 63 comandos; identificação duplicada | 20 respostas no corpo e identificação no título; 40 comandos contextuais |
| Altura da mesma ficha antiga em 360 × 800 | 8.098 px | 4.098 px, sem cortar respostas |
| Corpo privado na resposta de listagem | Presente | Ausente; busca continua funcionando no servidor |
| Abertura após coleção rolada | Título em y = −281,81 px | Título visível; voltar restaura rolagem e foco |

Capturas comparáveis: cadastro [antes](evidencias/0.12.0/before-family-320.png) e [depois](evidencias/0.12.0/after-family-320.png); coleção [antes](evidencias/0.12.0/before-collection-360.png) e [depois](evidencias/0.12.0/after-collection-360.png); ficha antiga [antes](evidencias/0.12.0/before-legacy-top-360.png) e [depois](evidencias/0.12.0/after-legacy-360.png). [Oito itens em 320 px](evidencias/0.12.0/after-exact-eight-320.png) e [tema escuro com ampliação](evidencias/0.12.0/after-dark-200-390.png) completam a inspeção.

As medidas reais da fixture substituem números ilustrativos anteriores. O JSON de evidências registra altura total, posição, rolagem e contagens; nenhum dado é cortado para reduzir a página. A coleção comparativa contém nove itens; provas separadas exercitam exatamente oito e 28.

## Dados, compatibilidade e autoria

Não há migração SQL nesta versão. As tabelas existentes guardam respostas, relações e proveniência. Leitura compatível reúne respostas persistidas e projeções antigas; materialização ocorre na edição explícita, preservando IDs, original e histórico. A resposta complementar RGC-001 não vira uma segunda identificação. Retirada individual posterior não é anulada por uma recuperação mais antiga. Desfazer importação preserva referências reutilizadas posteriormente. Nenhum acervo real foi reclassificado, importado ou reiniciado nesta tarefa.

O apresentador usa metadados para traduzir somente valores gerados pelo sistema. Texto literal, inclusive `yes` e `{name}`, listas ordenadas e repetições permanecem. Valores desconhecidos têm recuperação legível sem despejar JSON ou identificadores técnicos. O catálogo preserva 25 modelos, 33 rotas, 19 variantes e 142 campos; assuntos adicionais entram por definição.

`scripts/prove-list-courses.ts` produz duas edições locais com o mesmo objetivo: posição, ordem e repetição em listas. Uma usa somente a frase musical autorizada; a outra é autossuficiente sem repertório. Ambas distinguem `[7,12,7]`, `[7,7,12]` e `[7,12]`, delimitam a comparação e testam comandos de um robô sem pista pessoal. A próxima atividade só consulta tentativas após autorização. Composição determinística declarada, transporte HTTP/OAuth e persistência reais; nenhum curso real é publicado. A prova anterior de SELECT DISTINCT permanece independente.

## Verificação reproduzível

Use ambiente local fictício conforme `tests/local-context.ts`, com PostgreSQL 57432, autenticação 4418, API 4417 e web 4419. Não use credenciais de produção. Execute `npm run check`, `npm run build` e `npm test`; os testes de navegador usam `node --env-file=.env node_modules/@playwright/test/cli.js test` com os arquivos pertinentes. `tests/experience.browser.ts` e `tests/experience.integration.test.ts` cobrem as novas jornadas, junto das regressões de ficha, navegação, perfis, rascunhos, consentimento e catálogo. `scripts/prove-simplified-android.ts` distingue teclado nativo, inspeção CDP e conferência no servidor.

Workers DeepSeek 4.1 Flash do provedor oficial receberam apenas código público e cenários inventados, sem ferramentas nem contexto herdado. O coordenador conferiu propostas e críticas antes da integração. Revisão estática independente e inspeção visual automatizada não são aceite humano. Participantes humanos, aparelho físico e auditoria integral de leitor de tela continuam sem evidência. Resultados finais, limites observados e canais efetivamente atualizados constam da continuidade.
