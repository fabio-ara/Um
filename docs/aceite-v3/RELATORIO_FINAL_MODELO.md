# Um — relatório final da implementação rigorosa v3

## 1. Resultado

**Candidata implementada no Um original e verificada localmente; aceite integral bloqueado.** A meta de “Boa base” nas 12 dimensões não foi atingida: oito dimensões têm as provas necessárias no escopo local identificado; quatro permanecem com aceite pendente. Não há média entre dimensões.

Base preservada: `346028340bc4657965f5f195761159c902820b6b`. Código da candidata C1: **`995edd5db14f3be8fa52c2288e2c9c0f2341789c`**, branch `feat/rigor-v3`, versão 0.3.0. O commit posterior contém documentação e provas adicionais, sem alteração do código da aplicação compilada. Os artefatos e as sessões carregadas usam C1; não se apresenta o HEAD documental posterior como um novo build.

Implementados cursos individuais desde o início, perfis/procedências duráveis, questionários finitos, prompts versionados, inspeção integral vinculada à revisão, publicação atômica, código de estudo, transferência com aceite, índice/abas e conservação independente de progresso, erros e marcas. Os controles de leitura e inspeção também alcançam a publicação legada. O estudante usa conteúdo previamente preparado, sem chamada a modelos durante o estudo.

Foram executados 99 testes de integração/domínio, provas em Chrome real, APK instalado em Android 15/API35, cliente MCP HTTP/OAuth real local, runtime Deno e ensaio de migração/restauração. Dois percursos integrais de Raciocínio Lógico e um assunto SQL, totalizando 67 telas, foram produzidos, corrigidos, relidos, publicados no banco de teste e percorridos no navegador.

**Publicado:** somente as três edições sintéticas no banco local. **Implantado em produção:** não. **Homologado integralmente:** não. Permanecem bloqueados T08, T22, T23, T40, T45 e T46; os subitens já exercitados desses testes não encobrem a camada que falta. A matriz registra 40 testes de aceite aprovados e seis bloqueados; 69 requisitos aprovados e dez bloqueados. Esses totais não são a contagem de testes automatizados.

## 2. Identidade da entrega e da execução

| Item | Valor verificado | Evidência |
| --- | --- | --- |
| Repositório/código | `fabio-ara/Um`, C1 `995edd5db14f3be8fa52c2288e2c9c0f2341789c`, 0.3.0 | [Identidades](candidata.json) |
| Frontend carregado | ZIP de C1 limpo; `dist` servido por Vite preview em `http://127.0.0.1:4419/Um/`; API local 4417 | [Build](evidencias/web-build-candidate.log), [Chrome compilado](evidencias/browser-built-candidate.log) |
| Backend Node | Código C1, processo local/API 4417, PostgreSQL 17.11, GoTrue 4418 e Storage 4422 | [99 testes](evidencias/integration-candidate-final.log) |
| Backend Edge | Staging C1, Deno real em 4424; saúde, leitura, autorização, escrita/CAS e recibos exercitados por HTTP | [Runtime](evidencias/edge-runtime.json), [checagem](evidencias/edge-check-candidate.log) |
| Contrato | `um-course/2`, evolução `UM-20261128-rigor-v3`; catálogo MCP descoberto por cliente real local | [Catálogo completo](evidencias/contrato-mcp-local.json) |
| Banco | Migrações 27–29 aplicadas localmente; três SHA-256 registrados; nenhum SQL aplicado foi reescrito | [Identidades](candidata.json), [ensaio](evidencias/migration.json), [reexecução sem mudança](evidencias/migrations-candidate.log) |
| Android | 0.3.0/code5, `com.fabioara.um.debug`, C1 limpo; emulator-5554, Android 15/API35 | [Build](evidencias/android-build-candidate.log), [sessão instalada](evidencias/android-runtime.json) |
| MCP no host | Registro exposto retorna `UM-20261101-v1`, sem tarefas da candidata; endpoint/ID do registro não expostos | [Inventário observado](host.json) |
| Segundo registro Um | Não identificável com os instrumentos disponíveis; nenhum foi removido por nome | [Bloqueio T45](host.json) |
| Coordenador | `gpt-6-astra`, esforço `ultra`; configuração e contexto efetivo conferidos | [Modelos e metadados](evidencias/modelos.json) |
| Workers | `deepseek/deepseek-flash`, nome no catálogo DeepSeek V4.1 Flash, esforço `high`; papéis abaixo | [IDs/contextos e retornos](evidencias/modelos.json) |

A consulta remota anterior à edição confirmou `main` em `f88c77efd42514cd45be800190c25a0052fba698`, PR17 ainda draft/aberto em `47c93db83fec3c679fff45064171351e1bead4a4` e identidade do site em `2a4bb8dc62fab20a6d7a09beaafe102458f39885`. São estados remotos observados, distintos desta candidata local. O CI histórico do PR17 não foi usado como prova de navegador, integração ou APK desta entrega. Não houve push nem publicação nesta execução.

Os arquivos abaixo estão no workspace, fora do Git por serem artefatos de build. Os hashes foram recalculados sobre os bytes finais. O ZIP Edge foi empacotado novamente após a resolução real de dependências no Deno; o hash anterior foi descartado.

| Artefato local | Bytes | SHA-256 |
| --- | ---: | --- |
| [Um-web-0.3.0-995edd5.zip](../../.local/artifacts/v3/Um-web-0.3.0-995edd5.zip) | 2067430 | `2105d310fba5b36d99e4dfd8cd28f0505164ff2b9f3f6d66fc8208e22dedc8ca` |
| [Um-backend-0.3.0-995edd5.zip](../../.local/artifacts/v3/Um-backend-0.3.0-995edd5.zip) | 134514 | `049480e5eb8376e8f59e0c64871d2272d457929222a8ee2111e1abc8eae0f0ca` |
| [Um-0.3.0-995edd5-debug.apk](../../.local/artifacts/v3/Um-0.3.0-995edd5-debug.apk) | 4760512 | `4557e209f19225d0dd260a9453171c20321cc35de54f4c2a129bd6d3da1815f8` |

Os três artefatos apontam para o ambiente local. O APK é debug e depende da API local/encaminhamento ADB; não é instalador de produção autossuficiente. O [manifesto das evidências](manifesto.json) contém os hashes dos logs, recibos, textos e capturas sanitizados. Credenciais, dumps, códigos de estudo e tokens não estão nesses documentos nem no Git.

A coordenação distribuiu tarefas em ondas de até dois workers. Todos os retornos foram propostas textuais; o coordenador integrou, confrontou e testou o código. Nenhum worker foi creditado por testes que não executou.

| Workers | Frente e avaliação efetivamente aproveitadas |
| --- | --- |
| W0, W7, W12 | Revisão adversarial de autorização, concorrência, revisão e publicação. W12 foi confrontado com três regressões reais; suas suspeitas não foram tratadas como falhas comprovadas. |
| W1 | Dados/domínio e questionários, origem de respostas, rascunho e concorrência. |
| W2 | Interface web/Android, abas, geometria e acessibilidade; implementação e uso real pelo coordenador. |
| W3, W10 | MCP/autoria e revisão documental dos contratos; nomes/campos sugeridos sem correspondência no código foram rejeitados. |
| W4, W6, W8, W9, W11 | Pedagogia, diferenças entre perfis, revisão independente das lições alteradas e julgamento dos 18 casos. |
| W5 | Execução encerrou por limite de saída, sem resultado aproveitado; não conta como revisão concluída. |

A rota `opencode-go/deepseek-v4.1-flash` retornou 403 por assinatura indisponível e não executou trabalho. A rota DeepSeek acima foi confirmada no catálogo/configuração real antes da delegação. Na retomada de W4, o host mudou o contexto para `gpt-6-astra`/`ultra`; esse trecho está identificado como GPT, não como DeepSeek. O recorte foi revisado independentemente por W6 em DeepSeek confirmado. A divergência e os IDs completos permanecem no registro; não se certifica que toda chamada do histórico de W4 tenha usado DeepSeek. A configuração exigida foi comprovada nas tarefas efetivamente atribuídas e revisadas por esses modelos, sem dependência deles no produto final.

## 3. Mudanças e migração

O detalhamento revisável está em [mudanças e reprodução](mudancas.md). A evolução reutiliza app, Auth, RLS, Storage privado, persistência, sincronização e recibos existentes. Não cria uma base comum obrigatória seguida de complementos, nem um segundo aplicativo. Cursos são da disciplina e do perfil; fontes e componentes continuam reutilizáveis. O legado continua protegido e legível, com o portão de autoria novo nas rotas que publicam.

A inspeção não é um booleano no primeiro salvamento: exige produção encerrada, recuperação de todas as páginas da revisão exata, apreciação de telas/cobertura/fontes e resolução rastreável de achados. A publicação revalida conteúdo, metadados, contexto, fontes e permissões na transação. Hash e recibo provam identidade/entrega, não a verdade ou qualidade semântica do parecer. Mudança após parecer ou última página não lida bloqueiam o portão; edição anterior continua disponível durante correção.

Os prompts exatos do pacote foram persistidos em revisão canônica 2. O ensaio encontrou diferença CRLF/LF no hash inicial; preservou os bytes da migração já aplicada e corrigiu a identidade histórica por uma nova migração, sem reescrever snapshots publicados. A restauração comparou todas as 90 tabelas do banco migrado; a compatibilidade preservou 88 tabelas e 5.651 linhas normalizadas do clone pré-v3. Esse clone foi reconstruído de snapshot sintético local, não apresentado como backup histórico de produção.

Os testes antigos incompatíveis com a regra de produto foram explicitamente substituídos: `gap` deixou de ser cobertura aceitável; publicação legada e fixtures agora percorrem preparação/leitura/parecer. As proteções de autorização e isolamento permaneceram. Duas provas antigas de navegador que importam `/src` foram mantidas; novas provas de aceitação exercitam o build sem esse requisito do servidor de desenvolvimento. Não houve remoção de assertivas nem ocultação de skips.

## 4. Resultados de testes

A [matriz dos 79 requisitos e T01–T46](matriz.json) identifica arquivos, testes existentes e ampliados, camadas, procedimentos, evidências e bloqueios. O resumo abaixo mantém separadas as execuções e não soma casos JSON como testes executados.

| Camada/execução | Resultado observado | Limite e evidência |
| --- | --- | --- |
| TypeScript final | Passou | [Log](evidencias/typecheck-delivery.log); não equivale a uso real. |
| Integração/domínio C1 | **99/99**, zero falhas, cancelamentos ou skips | [Log integral](evidencias/integration-candidate-final.log); PostgreSQL/Auth/Storage locais reais, concorrência e autorização. |
| Chrome completo em desenvolvimento | **39/39** | [Log](evidencias/browser-full.log); app/backend reais, servidor Vite de desenvolvimento. |
| Chrome após correção de tabela | **3/3** recortes pertinentes | [Log](evidencias/renderer-regression.log); alteração não invalida provas independentes. |
| Chrome sobre `dist` C1 | **11 passaram / 2 falharam no harness** | [Log preservado](evidencias/browser-built-candidate.log): dois testes antigos importavam `/src/web/offline.ts`, inexistente no servidor de build. Não se declara 13/13 nessa execução. |
| Aceite equivalente no build | **2/2 passaram** | [Log](evidencias/browser-built-account.log): dois links reais de recuperação, login com nova senha, IndexedDB preservado; envio pendente após reload com uma operação e um novo efeito. Testes antigos mantidos. |
| Android instalado C1 | Passou a jornada e persistência/sincronização | [Runtime](evidencias/android-runtime.json), [log](evidencias/android-candidate-final.log), [capturas](manifesto.json). API35, fonte 16→32px, teclado real reduz viewport 839→527px e mantém ação visível. |
| Edge/Deno C1 | Passou por HTTP | [Resultado](evidencias/edge-runtime.json): 31 telas lidas, 401 sem autenticação, perfil criado/editado/lido, CAS409 e repetição sem segundo efeito. Sem gateway Supabase hospedado. |
| Migração/restauração | Passou | [Prova](evidencias/migration.json); somente clones locais e dados sintéticos. |
| MCP local real | Catálogo, OAuth/PKCE, gravação/leitura/recibos e retomada em novos processos passaram | [Sessões](evidencias/mcp-sessoes.json); não substitui Chat/Work, anexo oficial do host ou nova conversa. |
| Casos pedagógicos | 18 referências julgadas; modelos executáveis e navegador nos recortes pertinentes | [Pareceres](pedagogia.md). Não são 18 testes automáticos nem demonstração de aprendizagem humana. |

No Android, `bookmarkPreserved` no JSON original contém o **valor final da marca**, não um resultado de assertiva: `false` significa que a desmarcação foi conservada. A igualdade antes/depois do reinício foi verificada no script. A tentativa offline só aumentou a contagem no servidor de 17 para 18 após reconectar; repetir o evento online não duplicou. Capturas e árvore acessível foram examinadas; o áudio do TalkBack não foi examinado, portanto T22 continua bloqueado nesse subitem.

As regressões incluem Q1/Q2 com conhecimentos distintos, acerto só de Q1 mantendo Q2, novo erro reabrindo pendência, tentativa de edição antiga sem resolver erro novo, salto sem inflar progresso, última tela concluída, título/árvore sem resposta antes da tentativa e abas do mesmo tipo distinguíveis. Falha injetada entre inserção e ativação reverte pacote e recibo; leitores paralelos recebem uma edição inteira. Canários pessoais e segredos foram buscados em erros/recibos e saída capturada do servidor local; não se afirma auditoria dos logs de produção.

Todas as linhas seguintes se referem a C1 no ambiente discriminado acima; os caminhos de prova de cada linha estão na matriz. “Bloqueado parcialmente” conserva o subitem ausente e não concede aprovação integral.

| Teste | Resultado | Evidência | Observação observada |
| --- | --- | --- | --- |
| T01 — Identificar produto, base e fronteiras | Aprovado | [prova 1](candidata.json), [prova 2](evidencias/contrato-mcp-local.json), [prova 3](evidencias/edge-runtime.json) | Um original; estudo servido por API/IndexedDB, sem gerador. Identidades históricas e candidata separadas. |
| T02 — Disciplina e agrupamento reais | Aprovado | [prova 1](pilotos/published-0.json), [prova 2](pilotos/published-2.json), [prova 3](evidencias/mcp-sessoes.json) | Raciocínio Lógico integral e assunto SQL em Conhecimentos Específicos, agrupados por CETESB/cargo Q. Recibos e retomada sem duplicação. |
| T03 — Múltiplos perfis e isolamento normal | Aprovado | [prova 1](evidencias/integration-candidate-final.log), [prova 2](evidencias/browser-full.log) | Dois perfis próprios e terceiro na mesma conta; contexto/diagnóstico/tentativas isolados. UI alterna perfis e pagina a biblioteca. |
| T04 — Reutilização de evidências | Aprovado | [prova 1](pilotos/context.json), [prova 2](pedagogia.md), [prova 3](evidencias/integration-candidate-final.log) | Contexto, conhecimento declarado, diagnóstico, erro e percurso recuperados separadamente; diploma/conclusão não convertidos em domínio. Nova disciplina reutiliza repertório pertinente. |
| T05 — Editar e excluir campo concorrente | Aprovado | [prova 1](evidencias/integration-candidate-final.log) | CAS de perfil, remoção de campo/procedência, conflito de revisão e opção explícita de apagar cursos/questionários derivados; fontes independentes preservadas. |
| T06 — Questionário geral e diagnóstico finito | Aprovado | [prova 1](evidencias/integration-candidate-final.log), [prova 2](evidencias/browser-full.log) | Questionário sem curso, diagnóstico vinculado, ramo finito/maxQuestions e submissões reais das fixtures. Texto livre opcional preservado. |
| T07 — Rascunho e submissão real | Aprovado | [prova 1](evidencias/browser-full.log) | Chrome: rascunho, reinício, ramo alterado, resposta perdida após commit e recibo recuperado; nenhuma submissão duplicada. |
| T08 — Resposta do titular no Chat | Bloqueado | [prova 1](host.json) | BLOQUEADO: titular respondendo no Chat real da candidata não disponível. Origem holder_chat só foi exercitada em integração sintética, sem alegar conversa real. |
| T09 — Origem do relato de terceiro | Aprovado | [prova 1](evidencias/integration-candidate-final.log), [prova 2](evidencias/browser-full.log) | Relato administrativo distinto de resposta; forjar titular rejeitado por API/SQL. Código responde no app sob identidade limitada. |
| T10 — Entrada por código sem conta | Aprovado | [prova 1](evidencias/browser-full.log), [prova 2](evidencias/transfer-browser.log) | Entrada por código sem login/ChatGPT, formulário e curso no mesmo perfil; código não oferece administração. |
| T11 — Ciclo de vida do código | Aprovado | [prova 1](evidencias/transfer-prompts.log), [prova 2](evidencias/integration-candidate-final.log) | Códigos expirado/inválido/revogado; segredo fora da listagem/recibo. Limitador SQL real: 61 tentativas e rejeição posterior de código válido em transação local revertida. |
| T12 — Matriz de autorização negativa | Aprovado | [prova 1](evidencias/integration-candidate-final.log), [prova 2](evidencias/independent-review.log) | Identidades contaA/contaB/código, revisão/recibo/anexo/exportação e Storage/RLS reais. W12: convite cruzado negado e FK de curso/perfil preservada. |
| T13 — Transferência íntegra para conta com perfil | Aprovado | [prova 1](evidencias/transfer-browser.log), [prova 2](evidencias/transfer.json) | Aceite no app por conta que já tem perfil: IDs, respostas, tentativas, marca e progresso preservados; antigo administrador/código negados. |
| T14 — Revogação e reconexão | Aprovado | [prova 1](evidencias/renderer-regression.log), [prova 2](evidencias/browser-full.log) | Revogar código com aba/cache ativos: reconexão remove acesso e não trata falha de transporte como revogação. Isolamento entre contas/perfis. |
| T15 — Transferência com falha e repetição | Aprovado | [prova 1](evidencias/transfer-prompts.log) | Recusa, falha injetada antes do commit e repetição com mesmo operationId; nenhuma transferência parcial ou segundo efeito. |
| T16 — Percurso sem bastidores | Aprovado | [prova 1](evidencias/browser-full.log), [prova 2](evidencias/browser-pilots.json), [prova 3](evidencias/pedagogy.json) | Entrada, conta, recuperação, formulários, biblioteca, índice, abas, revisão, marcas e fontes percorridos. Árvore acessível examinada em recortes; não é scanner lexical de termos legítimos. |
| T17 — Índice primeiro e retomada por assunto | Aprovado | [prova 1](evidencias/browser-pilots.json), [prova 2](evidencias/renderer-regression.log) | Curso sempre abre índice; assunto retoma posição. Pilotos integralmente percorridos, sem impor sequência de navegação. |
| T18 — Abas de cursos e fontes | Aprovado | [prova 1](evidencias/browser-pilots.json), [prova 2](evidencias/renderer-regression.log) | Assuntos de cursos distintos e fontes coexistem; fechar/reabrir, última aba, persistência e nomes diferenciados por curso/ordinal. |
| T19 — Geometria com conteúdo variável | Aprovado | [prova 1](evidencias/browser-pilots.json) | Retângulos antes/depois de conteúdo, fonte e feedback; cinco larguras. Tolerância máxima 1 CSS px, mesma viewport. |
| T20 — Títulos extensos, muitas abas e teclado | Aprovado | [prova 1](evidencias/browser-pilots.json), [prova 2](evidencias/renderer.json), [prova 3](evidencias/android-runtime.json) | 320/360/390/480 e desktop; muitas abas, títulos longos, tabela/código largos, teclado real Android e áreas seguras. Reflow ampliado pode alterar altura das abas. |
| T21 — Renderização rica segura | Aprovado | [prova 1](evidencias/renderer.json), [prova 2](evidencias/renderer-regression.log) | Chrome renderizou texto/lista/tabela/código/fórmula e dois SVGs por HTTPS local real. Imagens decodificadas; rolagem local; 100%/200% em cinco larguras. Fórmulas em notação textual acessível, não TeX executável. |
| T22 — Acesso por teclado e tecnologia assistiva | Bloqueado | [prova 1](evidencias/browser-pilots.json), [prova 2](evidencias/android-runtime.json) | BLOQUEADO parcialmente: teclado, foco/nomes, zoom200, fonte200 e árvore real com TalkBack ativo testados. Leitura auditiva do TalkBack não foi examinada; não certificar esse subitem por árvore acessível. |
| T23 — Conteúdo hostil tratado como dado | Bloqueado | [prova 1](evidencias/renderer-regression.log), [prova 2](evidencias/integration-candidate-final.log), [prova 3](host.json) | BLOQUEADO parcialmente: app/API recusam conteúdo executável, URLs perigosas e acesso cruzado. Falta transcrição do cliente Chat da candidata ignorando instrução hostil de fonte/anexo; backend local não substitui esse comportamento. |
| T24 — Revisão semântica dos exemplos | Aprovado | [prova 1](pedagogia.md), [prova 2](pilotos/inspection-0.json), [prova 3](pilotos/inspection-1.json), [prova 4](pilotos/inspection-2.json) | 18 referências julgadas semanticamente por W11 e root; fontes conferidas por root; 67 telas e atividades relidas. Não contabilizar JSON como execução automática. |
| T25 — Estudo sem geração nem bloqueio | Aprovado | [prova 1](evidencias/browser-full.log), [prova 2](evidencias/browser-pilots.json) | Exposição sem pergunta, erro com avanço e revisão de conteúdo previamente publicado; nenhuma chamada a modelo no runtime de estudo. |
| T26 — Aplicação versus memória | Aprovado | [prova 1](evidencias/pedagogy.json), [prova 2](pedagogia.md) | SQL executado em PostgreSQL; memória sem pista no título/árvore inteira; alternativas plausíveis e feedback após acerto. Série dos pilotos revista sem quotas de letras/comprimento. |
| T27 — Fila de erros persistente | Aprovado | [prova 1](evidencias/atomic-history.log), [prova 2](evidencias/renderer-regression.log) | Q1/Q2 distintos em banco real; acertar só Q1 mantém Q2, sem duplicação, resolução pertinente e reabertura; tentativa velha não resolve erro da edição nova. UI percorre revisão/feedback. |
| T28 — Progresso e marcações independentes | Aprovado | [prova 1](evidencias/atomic-history.log), [prova 2](evidencias/browser-pilots.json) | Só IDs visitados contam; posição/salto não visita intermediárias, repetição não duplica e última tela conclui. Marcações independentes. |
| T29 — Produção invisível até conclusão | Aprovado | [prova 1](evidencias/integration-candidate-final.log), [prova 2](evidencias/pedagogy.json) | Rascunho novo sem pacote estudável; atualização/reprovação preservam edição ativa completa. Conteúdo só muda após ativação válida. |
| T30 — Contrato realmente descoberto | Aprovado | [prova 1](evidencias/contrato-mcp-local.json), [prova 2](pilotos/context.json) | Catálogo tipado descoberto via HTTP/OAuth/PKCE real local; capabilities/guidance v3. Não equivale ao catálogo histórico ainda exposto no host Chat/Work. |
| T31 — Portão de inspeção adversarial | Aprovado | [prova 1](evidencias/integration-candidate-final.log), [prova 2](evidencias/atomic-history.log), [prova 3](pilotos/edition-1/inspection-blocked-0.json) | Inspeção inicial, página final ausente, parecer antigo, hash incorreto, gap e bypass legado recusados. Achados semânticos concretos corrigidos/reabertos nos pilotos. |
| T32 — Prompts persistentes e versionados | Aprovado | [prova 1](evidencias/transfer-prompts.log), [prova 2](pilotos/context.json) | Prompts exatos persistidos, histórico dos templates/conta, edição/restauração e snapshots antigos conservados. Prompt tentando dispensar portões não altera autorização/publicação. |
| T33 — Retomada, paginação e idempotência | Aprovado | [prova 1](evidencias/mcp-sessoes.json), [prova 2](evidencias/integration-candidate-final.log) | Processos/sessões OAuth novos retomam lotes e revisão paginada; recibos repetidos sem segunda publicação. Nova conversa Chat continua exclusivamente bloqueada em T40. |
| T34 — Revisões concorrentes e fonte alterada | Aprovado | [prova 1](evidencias/integration-candidate-final.log), [prova 2](evidencias/atomic-history.log) | Mudança de tela, feedback/fonte/permissão e corrida de metadados invalidam/revalidam inspeção em cursos e rotas legadas; leitura de revisão exata obrigatória. |
| T35 — Publicação atômica e recuperação | Aprovado | [prova 1](evidencias/atomic-history.log) | Trigger local direcionado à fixture falha entre inserção e ativação: pacote/recibo revertidos. Leitor paralelo vê edição anterior, depois nova inteira; replay gera uma ativação. |
| T36 — Edição localizada e histórico | Aprovado | [prova 1](evidencias/atomic-history.log), [prova 2](evidencias/integration-candidate-final.log) | Alteração localizada, tela removida, tela nova e histórico exportável. Hash de aprendizagem muda com conteúdo; título sozinho conserva; marca antiga não inventa novo alvo. |
| T37 — Offline, reenvio e troca de perfil | Aprovado | [prova 1](evidencias/browser-full.log), [prova 2](evidencias/renderer-regression.log), [prova 3](evidencias/android-runtime.json) | Fila real, recibos e isolamento em Chrome. Android: tentativa/marca sem transporte, force-stop, retomada e reconexão duplicada com um único evento no servidor. |
| T38 — Exportação e exclusão delimitada | Aprovado | [prova 1](evidencias/http-canaries.json), [prova 2](evidencias/integration-candidate-final.log), [prova 3](evidencias/transfer-prompts.log) | Exportação e exclusões delimitadas; canários por API HTTP real ausentes de recibos, erro409 e saída capturada do servidor local. Não se afirma varredura de logs de produção. |
| T39 — Migração representativa e recuperação | Aprovado | [prova 1](evidencias/migration.json), [prova 2](evidencias/migration-run.log) | Snapshot local sintético reconstruído na forma pré-v3;88tabelas5651linhas preservadas,90tabelas restauradas. Auth/Storage/controles vizinhos preservados. Não é backup histórico de produção. |
| T40 — Jornada real do cliente Chat e Work | Bloqueado | [prova 1](host.json) | BLOQUEADO Chat obrigatório: host de navegador indisponível e controle encerrado por URL não verificável. Work disponível com conector histórico, sem candidata. Nenhum anexo oficial/nova conversa homologado. |
| T41 — Piloto curricular completo e generalidade | Aprovado | [prova 1](pedagogia.md), [prova 2](pilotos/read-0.json), [prova 3](pilotos/read-1.json), [prova 4](pilotos/read-2.json), [prova 5](evidencias/browser-pilots.json) | Disciplina integral Raciocínio Lógico para dois perfis31+31; assunto SQL5 em outra disciplina; editais/fontes, achados e67telas integralmente recuperados e percorridos. |
| T42 — Regressão e artefatos da revisão final | Aprovado | [prova 1](candidata.json), [prova 2](evidencias/integration-candidate-final.log), [prova 3](evidencias/browser-full.log), [prova 4](evidencias/browser-built-candidate.log), [prova 5](evidencias/browser-built-account.log), [prova 6](evidencias/typecheck-delivery.log) | C1 limpo identificado nos três artefatos; 99/99 integração, zero skips. Chrome dev39/39; build11/13, duas falhas de harness /src preservadas, provas equivalentes build2/2. Alterações documentadas em mudancas.md. |
| T43 — Jornada Web real de ponta a ponta | Aprovado | [prova 1](evidencias/browser-full.log), [prova 2](evidencias/browser-built-candidate.log), [prova 3](evidencias/browser-built-account.log), [prova 4](evidencias/browser-pilots.json), [prova 5](evidencias/transfer-browser.log) | Chrome real com backend/Auth/PostgreSQL local: entrada, perfis, formulário, cursos, fontes, erro, revisão, marcas, transferência e retomada. |
| T44 — Jornada Android real | Aprovado | [prova 1](evidencias/android-runtime.json), [prova 2](evidencias/android-candidate-final.log) | APK instalado, emulador Android15/API35, teclado/back do sistema, áreas seguras, fonte200 e escrita offline/restart/sync. Não é dispositivo físico nem release assinado. |
| T45 — Um canônico e duplicação MCP | Bloqueado | [prova 1](host.json) | BLOQUEADO: IDs/endpoints dos dois registros não expostos pelos instrumentos; CUA bloqueado. Nenhuma remoção por nome nem consolidação simulada no repositório. |
| T46 — Revisão final adversarial | Bloqueado | [prova 1](evidencias/modelos.json), [prova 2](mudancas.md), [prova 3](host.json) | Revisões independentes W0/W7/W12, pedagogia W6/W9/W11 e conferência root. T08/T22/T23/T40/T45 impedem fechar o aceite integral; modelos reais e divergência W4 documentados. |

**T40:** Chat é obrigatório e está bloqueado; não houve importação oficial de anexo nem retomada em nova conversa da candidata. Work está disponível como conector, mas expõe o contrato histórico sem os cursos v3, portanto também não foi homologado. O cliente MCP local não recebe o nome de nenhum desses canais. **T46:** revisões independentes e metadados de modelos estão preservados, mas o encerramento global continua bloqueado pelos aceites obrigatórios ausentes.

## 5. Evidência pedagógica

Foi conferido o edital FCC/CETESB 01/2026, cargo Q — Analista de Tecnologia da Informação (Sistemas), e a retificação 03 de 23/11/2026. A disciplina integral escolhida é **Raciocínio Lógico**, página 40 do edital. Banco de Dados está dentro de Conhecimentos Específicos, páginas 58–59, e não foi tratado como disciplina autônoma. A retificação examinada altera datas do Anexo VII, sem mudar essa ementa. URLs oficiais, hashes e passagens estão em [fontes](evidencias/fcc-documents.json) e [análise pedagógica](pedagogia.md).

| Piloto sintético | Personalização e alcance | Conteúdo recuperado / parecer / edição |
| --- | --- | --- |
| Lia — Raciocínio Lógico | 31 telas; repertório declarado de agendas/oficinas/planilhas; relações concretas precedem formalização. Sete recortes curriculares completos. | [Leitura](pilotos/read-0.json), [inspeção](pilotos/inspection-0.json), [publicação](pilotos/published-0.json) |
| Rui — Raciocínio Lógico | 31 telas; programação declarada, sem domínio inferido; outra ordem de pré-requisitos e oito lições substancialmente reescritas. Mesma ementa integral. | [Leitura](pilotos/read-1.json), [inspeção](pilotos/inspection-1.json), [publicação](pilotos/published-1.json) |
| Lia — Conhecimentos Específicos, consultas SQL | Cinco telas; assunto completo de outra disciplina, projeção/filtro/ordem, aplicação em dados e memória. Não é curso integral de toda TI. | [Leitura](pilotos/read-2.json), [inspeção](pilotos/inspection-2.json), [publicação](pilotos/published-2.json) |

As três primeiras preparações foram recusadas. Um defeito controlado de porcentagem (+10% e −10% sobre 200) foi corrigido de 200 para 198 em explicação, gabarito e feedback. Também foram corrigidos âncoras com passagens incompletas, prefixo de fonte ambíguo, pré-requisitos desordenados no índice, aplicações mecânicas e distratores de rotação/reflexão. As telas alteradas foram reabertas e todas as 67 relidas; os achados originais estão em `pilotos/edition-1/`. A edição 2 conserva o conteúdo revisto e o par exato de prompts.

SQL foi executado em PostgreSQL. Recuperação de memória foi observada antes da resposta na árvore acessível inteira; feedback posterior explica as distinções mesmo no acerto. Defeitos em título e descrição acessível foram introduzidos somente em cópia/DOM de teste, detectados e impedidos de virar edição estudável. O parecer semântico do coordenador e dos revisores foi confrontado com os casos F01–F18 e as fontes primárias, conforme [registro completo](pedagogia.md). Não houve alunos reais, diagnóstico humano fabricado ou avaliação de ganho de aprendizagem.

## 6. Avaliação geral

Consolidação operacional do pacote v3, sem média nem ajuste à nota desejada. “Boa base” abaixo se limita à candidata, aos requisitos da dimensão e às camadas efetivamente provadas. Não homologa a publicação em produção nem dispensa as pendências de outras dimensões.

| Dimensão | Resultado atual | Testes/evidências | Pendência para Boa base |
| --- | --- | --- | --- |
| D01 — Base existente, escopo e compatibilidade | **Boa base** | T01, T02, T12, T14, T25, T37, T38, T39, T41, T43; [mapeamento/evidências](matriz.json) | Nenhuma impeditiva observada nesse recorte local. |
| D02 — Simplicidade e clareza da interface | **Boa base** | T10, T16, T18, T22, T29, T38; [mapeamento/evidências](matriz.json) | Nenhuma impeditiva observada nesse recorte local. |
| D03 — Navegação, abas e geometria móvel | **Boa base** | T14, T17, T18, T19, T20, T22, T37, T44; [mapeamento/evidências](matriz.json) | Nenhuma impeditiva observada nesse recorte local. |
| D04 — Conteúdo renderizado e acessibilidade | **Aceite pendente** | T20, T21, T22, T23; [mapeamento/evidências](matriz.json) | REN-02, REN-03 |
| D05 — Personalização e qualidade das explicações | **Boa base** | T04, T24, T26, T31, T41; [mapeamento/evidências](matriz.json) | Nenhuma impeditiva observada nesse recorte local. |
| D06 — Atividades, memorização e feedback | **Boa base** | T25, T26, T27, T41; [mapeamento/evidências](matriz.json) | Nenhuma impeditiva observada nesse recorte local. |
| D07 — Progresso, revisão de erros e marcações | **Boa base** | T27, T28, T36; [mapeamento/evidências](matriz.json) | Nenhuma impeditiva observada nesse recorte local. |
| D08 — Perfis, diagnóstico e reaproveitamento de conhecimentos | **Aceite pendente** | T03, T04, T05, T06, T07, T08, T09, T12, T38, T41; [mapeamento/evidências](matriz.json) | PER-07 |
| D09 — Acesso por código, permissões e transferência | **Boa base** | T10, T11, T12, T13, T14, T15; [mapeamento/evidências](matriz.json) | Nenhuma impeditiva observada nesse recorte local. |
| D10 — MCP, prompts e continuidade da autoria | **Aceite pendente** | T30, T32, T33, T34, T36, T40, T45; [mapeamento/evidências](matriz.json) | MCP-01, MCP-02, MCP-03, MCP-05, MCP-06, MCP-09 |
| D11 — Produção integral, inspeção e publicação | **Boa base** | T29, T31, T33, T34, T35, T36, T41; [mapeamento/evidências](matriz.json) | Nenhuma impeditiva observada nesse recorte local. |
| D12 — Verificação integrada e entrega identificável | **Aceite pendente** | T01, T41, T42, T43, T44, T46; [mapeamento/evidências](matriz.json) | REL-05 |

As pendências concretas são: D04, leitura auditiva real e rejeição de instrução hostil no cliente Chat; D08, respostas reais do titular em Chat; D10, contrato/importação oficial/retomada nos clientes e identificação dos dois registros; D12, conclusão dos aceites integrados ainda bloqueados. Não há certificação “Boa base” nas 12 dimensões.

## 7. Situação de publicação e próximo passo concreto

Não houve implantação ou migração no Supabase compartilhado, alteração de outro produto, remoção de conector nem envio de mensagem externa. A candidata pode ser inspecionada pelos artefatos e pelo frontend local servido em `http://127.0.0.1:4419/Um/`. Código, migrações, testes, pilotos completos e evidências estão nesta branch. [Mudanças e reprodução](mudancas.md) registra comandos e pré-condições; `scripts/prove-edge-local.ts` reproduz o exercício HTTP do staging Deno. Os estados/credenciais exclusivamente sintéticos ficam nos arquivos privados ignorados pelo Git, para retomada sem nova produção.

O próximo passo depende de um host que exponha e permita operar a candidata: conectar um endpoint de teste v3 por mecanismo permitido, descobrir o contrato no Chat, importar o anexo pelo contrato oficial, realizar autoria/leitura/recibos, receber resposta real do titular e retomar em nova conversa; repetir separadamente no Work disponível. Identificar os dois registros por ID e endpoint antes de conservar a integração canônica. Examinar a leitura auditiva do TalkBack no APK instalado. Depois disso, reavaliar apenas T08/T22/T23/T40/T45/T46 e os requisitos afetados; mudanças de código exigirão repetir as provas correspondentes.

O controle de computador do host foi encerrado pelo instrumento porque não conseguiu verificar com segurança a URL ativa no Windows. Não foi contornado por outro controlador. O conector Work disponível continua histórico; trocar código local não atualiza essa configuração. A prova de áudio permanece ausente e não foi inferida da árvore acessível. Esses limites impediram o aceite integral após a conclusão do trabalho independente autorizado.

Uma futura implantação em produção exige autorização específica para o destino e a migração; ela não foi presumida. Essa restrição não foi usada para omitir implementação ou prova local. O checkpoint corrente em `Um_private/execucao/estado.json`, chave `rigor_v3_20261128`, conserva C1, o commit de entrega documental, hashes, serviços, modelos, evidências e as ações pendentes. Nenhum worker ficou ativo. A entrega permanece **candidata, não integralmente homologada**.
