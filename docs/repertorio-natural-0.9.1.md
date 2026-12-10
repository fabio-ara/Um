# Repertório natural e plano de memória — Um 0.9.1

Data de referência: **9 de dezembro de 2026, horário de São Paulo**. Execução `UM-REPERTORIO-MEMORIA-20261209`, especificação 3.1.0. Este relatório separa funcionamento técnico, revisão editorial, interface observada e aprendizagem humana.

## Resultado para quem estuda

O repertório começa por uma lista. Um nome, apelido ou descrição já permite guardar a referência e continuar. **Contexto (opcional)** permite acrescentar uma culinária, autoria ou crédito junto da linha; a ficha abre o mesmo valor. Repetir um contexto exige selecionar explicitamente as linhas. A linha criada depois não recebe herança silenciosa. Um relato reúne o que a pessoa quiser contar; as pistas curtas não viram seis perguntas de conhecimento.

No percurso observado de três pratos e três músicas, bastaram seis campos de identificação, quatro ações para acrescentar linhas e uma confirmação por tema. Nenhum detalhe, classificação, texto emocional ou amostra de escrita foi exigido. Isso registra ações do percurso, não tempo de uso nem resultado de pesquisa com pessoas. Continuam disponíveis dez temas e a entrada livre, com 25 modelos internos e 33 entradas por tema/tipo.

As respostas anteriores reaparecem na referência correspondente, como relatos com sua origem. Texto ambíguo continua inteiro. A apresentação não inventa culinária, autoria ou biografia, não divide nomes por vírgula/hífen e não exige reconfirmar o acervo. Autor, intérprete, compositor, narrador, personagem e pessoa real conservam seus papéis declarados. Consulte o [guia](repertorio-natural.md) e as [198 decisões editoriais](repertorio-natural-auditoria.md).

Antes de produzir novas telas de concursos, a autoria persiste matriz, fontes, alvos e associações. O estudante não precisa preencher esse plano. A preparação usa somente as referências autorizadas naquele escopo; sem apoio pertinente, mantém explicação e prática autossuficientes. As preferências de explicação são facultativas, com texto próprio selecionado ou escrito e finalidade específica.

## Código, dados e publicação

Base inicial: `7103bafd2cb13c924bd0070fc22f84bdaa27e90b`. Implementação integrada pelos [PR 34](https://github.com/fabio-ara/Um/pull/34) e [PR 35](https://github.com/fabio-ara/Um/pull/35). A revisão dos artefatos 0.9.1 é **`7704fe103a9c1d7c4cbf6c6a29ab6a2a9631747c`**; alterações documentais posteriores não mudam essa identidade.

Web e backend respondem como 0.9.1. APK release: `versionName 0.9.1`, `versionCode 23`, 4.139.385 bytes, assinatura existente. SHA-256 do APK: `efbbb273f15f3e3c54177b9b93d802f44bed0dcb32702ec4cb550f481e555be6`. Certificado SHA-256: `c8006ea50cd05f74af7fffae44259767f49f132fc8be151fa034c48b22999b0e`.

[Aplicativo web](https://fabio-ara.github.io/Um/) · [Release e APK 0.9.1](https://github.com/fabio-ara/Um/releases/tag/v0.9.1) · [Manual](manual.md) · [63 casos rastreáveis](repertorio-natural-aceite.md).

As seis migrações locais `20261209231616`, `20261209232400`, `20261209232942`, `20261209233114`, `20261209233507` e `20261209235549` foram aplicadas atomicamente como migração remota `20261210002500`, `um_natural_repertoire_memory_090`. A correção 0.9.1 de contexto na lista não acrescentou DDL. Os contratos são `um-natural-repertoire-bank/1` e `um-memory-plan/1`; RG e RC anteriores continuam identificados por versão.

Os prompts padrão receberam delta no template 9 a partir do texto integral do template 8. Orientações maduras e personalizações foram preservadas. Os guias de autoria, privacidade, contratos, métodos por finalidade, recorte de editais e bibliografia foram conciliados com a implementação. A bibliografia conserva as chaves existentes e deduplica por DOI; a pesquisa consultada não constitui ensaio de eficácia do Um.

## Preservação e reversão

Não houve reset pessoal. Antes e depois da migração, contagens e hashes privados de **12 conjuntos** permaneceram iguais: perfis, referências, itens, grants, preparações com exclusão apenas da nova flag, cursos, rascunhos, publicações, edições, progresso do curso, progresso da edição e prompts personalizados. O inventário agregado registrou seis referências RC com 89 itens, uma RG com dois itens e uma ausência QFP legítima. Nenhum conteúdo pessoal é reproduzido neste relatório.

O ensaio adicional percorreu os **198 aspectos e 257 campos legados**, conservando valores, IDs, revisões, proveniência e privacidade; leituras/no-op não produziram declarações ou grants novos. A edição de um relato legado usa sua origem canônica. Relações novas têm identidades e permissões próprias; autorizar uma ponta não libera a outra.

Houve backup de esquema pelo CLI oficial e ensaio isolado de rollback transacional e restauração física: **113 tabelas iguais**, incluindo metadados de Auth/Storage e políticas de outros esquemas. Os bancos sintéticos desse ensaio foram removidos. Não se restaurou backup sobre produção e não se ressuscitou dado revogado. Nos conjuntos vazios do baseline hospedado, a preservação de conteúdo é sustentada pelo ensaio sintético, não por comparação de registros inexistentes. A reversibilidade foi demonstrada em ambiente isolado; ela não promete desfazer futuras declarações sem verificar suas dependências.

## Verificações executadas

| Prova | Resultado e limite |
| --- | --- |
| Tipos, build e CI | Tipos e build locais passaram. [CI do PR](https://github.com/fabio-ara/Um/actions/runs/48443873697), [CI da main](https://github.com/fabio-ara/Um/actions/runs/48444274097) e [Pages](https://github.com/fabio-ara/Um/actions/runs/48445168167) concluíram com sucesso. |
| Suíte local | 251 testes na execução principal: 249 passaram, zero falhas, dois ignorados por fixtures externas históricas/Storage. O teste adicional dos 198 aspectos passou separadamente após essa execução. Os dois ignorados não são apresentados como prova hospedada. |
| Plano e escala | Seis integrações, além de nove testes de contrato: 1.000 alvos sintéticos, páginas de até 100, condições/exceções de duplicatas, retomada, concorrência, revisão factual, retirada transitiva e quatro seções de exportação. Não foram geradas mil aulas. |
| Navegador | Seis percursos naturais passaram em execuções focadas: lista/contexto, seleção em lote, conflito comparado, offline, preferências e coautoria/relato legado. Duas regressões do cliente legado também passaram. |
| Mobile e teclado | Inspeção visual em 320, 360, 390, 430 e 1440 CSS px, fonte 200%, foco e relatos longos. Android com teclado virtual e fonte do sistema 200%, restaurada ao final. Sem dispositivo físico, pesquisa humana ou auditoria integral WCAG/TalkBack. |
| Android atualizado | Instalação sem desinstalar: 0.8.1 → 0.9.0 → 0.9.1. Referência criada offline em 0.9.0 permaneceu após force-stop e atualização para 0.9.1; reconexão confirmou exatamente uma ocorrência e fila zerada. |
| Cache web | Aba 0.9.0 hospedada permaneceu estável durante a publicação. As duas builds exatas do Pages foram reproduzidas numa origem local isolada: fechar abas antigas ativou 0.9.1, conservou estado local e permitiu reabrir offline. O percurso hospedado atual confirmou sessão após fechar/reabrir, offline e reconexão. O replay local não é apresentado como autenticação hospedada. |
| Autoria real | Dois perfis sintéticos, integração canônica selecionada e destino conferido antes da primeira escrita. Planos antes das telas; duas publicações relidas; nova conversa recuperou registros e publicações exatas. |

Falhas intermediárias de instrumentação foram verificadas, não ocultadas: uma expectativa de troca do shell apenas por recarregar contrariava o ciclo existente; o ensaio correto fechou as abas. O primeiro leitor automatizado não previa a tela de retomada oferecida por progressão; o percurso passou a responder/pedir ajuda nessa tela. Dois ensaios locais de navegador coincidiram com inicialização/HMR e foram repetidos após estabilização. As verificações finais focadas passaram sem alteração dos artefatos publicados.

No Windows, `npm ci` do checkout isolado encontrou uma entrada de plataforma AIX no lock. O build reutilizou as dependências instaladas nas versões exatas verificadas; o CI Linux fez instalação limpa e passou. Não houve alteração de dependência ou proteção para contornar a instalação.

## Autoria e estudo dos dois recortes

O ensaio usou dois perfis inteiramente sintéticos em conta temporária, nunca o espaço do titular. A conexão canônica principal permaneceu separada. Cada curso cobriu três blocos focais: consulta SQL, discriminação de pedidos de dados e regra do art. 19 da LGPD. Não representa a disciplina inteira nem os quatro cargos.

| Registro | Cozinha | Música |
| --- | --- | --- |
| Publicação | Revisão 1, 12 telas, 6 atividades e 7 variantes | Revisão 1, 15 telas, 8 atividades e 6 variantes |
| Plano atual / snapshot publicado | 8 / 8 | 10 / 9 |
| Alvos / associações | 8 / 2, revisão individual 4 | 6 / 2, revisão individual 4 |
| Relação usada | Sem leite **e** até 30 minutos; resultado conserva a tabela | Sem voz **e** até 4 minutos; faixa curta com voz não serve |
| Transferência | Nova tabela de chamados | Nova tabela de tarefas, distinguindo SELECT/UPDATE |

A revisão de Música 10 registra conclusão/próxima ação; não altera o snapshot 9 publicado. Seus alvos ainda têm estado `produced`, enquanto a matriz e a revisão da edição registram conclusão. Isso foi explicitamente recuperado na conversa nova, sem renomear o estado como `reviewed`. Cozinha registra seus alvos como `reviewed`.

O ChatGPT releu telas, atividades, variantes e retornos salvos. Corrigiu pistas excessivas em enunciados, uma ambiguidade sobre limite de peso e a preparação do termo “controlador”; preservou IDs e significado. A revisão desta execução também leu as 27 telas publicadas. As tabelas são rotuladas como hipotéticas e a aplicação posterior usa dados novos. Pistas S/C para o art.19 são convenções separadas da regra, sem inventar motivo legislativo. Distinguem forma simplificada imediata, declaração completa em até 15 dias desde o requerimento e ressalva setorial do §4.

A conversa nova consultou `memory_plan_get`, matriz/records paginados, `record_get`, `record_uses` e `course_get` com publicação 1. Conferiu hashes, revisão do registro, alvos, atividades e feedback. Não dependeu de memória do diálogo anterior. A ausência de amostra oficial de questões ficou registrada como `boardEvidence: []`; nenhuma frequência ou estilo universal da FCC foi alegado.

As fontes normativas e técnicas foram conferidas em [LGPD compilada](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm) e [PostgreSQL 19](https://www.postgresql.org/docs/19/tutorial-select.html). PostgreSQL 19 é a referência técnica do ensaio, não uma versão atribuída ao edital. A raiz verificou os documentos oficiais CETESB e as retificações; a sessão autoral não abriu os links FCC e registrou o uso de cópias identificadas. O [mapa dos editais](concursos-recorte-2026.md) distingue os quatro cargos e as limitações de acesso às fontes de Osasco.

**Estudo final:** Música completou 15 telas na web hospedada, com oito atividades, três retomadas com ajuda, bloco offline, reabertura offline e reconexão. Cozinha completou as 12 telas e seis atividades no APK assinado, com duas retomadas com ajuda, segundo bloco offline e reconexão; o índice chegou a 100% e a fila a zero. A correção usou os gabaritos preparados, sem IA em tempo real. Respostas fornecidas pela automação verificam funcionamento; não são evidência de aprendizagem.

## Matriz D01–D12

| ID | Dimensão | Estado sustentado | Evidência e limite |
| --- | --- | --- | --- |
| D01 | Entrada e orientação | Boa base | Um caminho por tema, voltar/lista e ausência de entrevista automática observados; sem avaliação humana de encontrabilidade. |
| D02 | Naturalidade | Boa base | Seis nomes sem detalhes obrigatórios; contexto na linha e relato único. Esforço descrito por ações, sem cronometração humana. |
| D03 | Cobertura dos temas | Boa base | Dez temas + livre, 33 entradas verificadas e 198 decisões; não houve entrevista humana em cada modelo. |
| D04 | Relações concretas | Boa base | Pluralidade, papéis desconhecidos, coautoria, pares com IDs e retirada específica. Não infere relações culturais. |
| D05 | Celular e acessibilidade | Boa base no alcance observado | Larguras, fonte ampliada, teclado e foco; não é certificação WCAG nem teste em aparelho físico. |
| D06 | Preservação e migração | Boa base | Hashes de 12 conjuntos iguais; 198 aspectos; rollback/restore de 113 tabelas isoladas. |
| D07 | Offline e retomada | Boa base | Recibos/intenções, conflito manual, cliente legado e atualização do APK com operação pendente. |
| D08 | Privacidade e finalidade | Boa base técnica | Grants por item/revisão/escopo, dependências AND, histórico e derivado revogado; cópias externas não são apagáveis pelo Um. |
| D09 | MCP e continuidade | Boa base | Dois cursos reais, plano anterior às telas, nova conversa, paginação e publicação exata. |
| D10 | Qualidade didática | Boa base editorial focal | Relação útil, conceito formal, regras conferidas e transferência; sem medida de retenção ou eficácia humana. |
| D11 | Preferências de explicação | Boa base técnica | Recurso facultativo, confirmação de texto próprio, seleção existente, finalidade e retirada testadas; nenhuma tipologia psicológica. |
| D12 | Documentação e publicação | Boa base | Guias, bibliografia e relatório atualizados; web/backend 0.9.1, APK público assinado e limpeza isolada conferidos. |

## Modelos, limpeza e limites

A orquestração foi feita pelo Codex desta sessão. Workers independentes usaram a rota direta **`deepseek/deepseek-flash`**, não OpenCode. O alias disponível não atestou isoladamente o sufixo upstream “V4.1”; essa diferença foi registrada, sem simular outro modelo. Revisores forneceram críticas verificadas pela raiz. A autoria no cliente real foi realizada pelo **ChatGPT 6 Pro**, modelo exibido na interface; seus agentes internos não são atribuídos ao DeepSeek.

Limpeza hospedada concluída: somente dois perfis, duas preparações, dois cursos, cinco fontes e a conta sintética desta execução foram removidos, com recibo e nenhuma exclusão pendente de arquivos. A conexão temporária foi desconectada; a canônica Primary permaneceu. A API rejeitou o token antigo com 401 e a leitura administrativa da conta removida retornou 404. Os 12 conjuntos de preservação foram comparados novamente após a limpeza: **nenhuma diferença**. Antes de excluir a conta sintética, foram conferidas 27 dependências de outros produtos; havia apenas a linha vazia de perfil criada automaticamente no cadastro, sem uso desses produtos.

Não foram medidos retenção de longo prazo, satisfação, acessibilidade por participante humano, eficácia comparativa entre métodos nem estilo empírico das bancas. A carga de 1.000 alvos mede persistência e consistência. Os pilotos medem autoria focal e estudo determinístico. Essa separação limita o sentido de “Boa base”.

Para usar, abra **Conta → Meu repertório e privacidade**, escolha um tema e acrescente as referências que desejar. Relações e relatos podem ficar para depois. Na preparação, selecione o que autoriza usar; o plano de memória é trabalho da autoria e não exige outra ficha sua.
