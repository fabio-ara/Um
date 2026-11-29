# Um — relatório final da implementação rigorosa v3

## 1. Resultado

**Candidata implementada no Um original, testada localmente e pelos clientes reais Chat e Work; aceite integral ainda pendente.** A matriz registra **43 testes de aceite aprovados e três bloqueados**, **76 requisitos aprovados e três bloqueados**. Nove dimensões alcançam Boa base; D08, D10 e D12 permanecem pendentes. Não há média entre dimensões.

O aplicativo tem cursos individuais desde o início, perfis duráveis com procedência, questionários finitos, prompts versionados, produção e inspeção integrais, publicação atômica, acesso por código, transferência com aceite, índice e abas, progresso por telas efetivamente percorridas, revisão de erros e marcações independentes. O estudo usa conteúdo preparado e não chama modelos.

**Implementado:** código, contratos e migrações no repositório `fabio-ara/Um`, branch `feat/rigor-v3`. **Testado:** integração/domínio, persistência, autorização, concorrência, migração/restauração, Chrome, APK instalado, MCP local e clientes reais Chat/Work. **Publicado:** somente cursos sintéticos no banco local. **Implantado em produção:** não. **Homologado integralmente:** não; faltam T08, T45 e consequentemente T46.

Base preservada: `346028340bc4657965f5f195761159c902820b6b`. C6 `0af817548036e6a981888a7b5e8f52208c85706d` identifica web/APK finais; C4 `d904ef7ed6f9d1bc9957d723ba77d5b3c5fcc9e7` identifica o backend final. C5 `93e788e4bb28472d79d03fc8fe44799e44e850b9` altera somente o gerador de fontes dos pilotos e sua prova de navegador. O commit documental posterior não é apresentado como novo build.

## 2. Identidade da entrega e da execução

| Item | Valor verificado | Evidência |
| --- | --- | --- |
| Web carregada | 0.3.0, build C6 limpo, Vite preview em `http://127.0.0.1:4419/Um/` | [Build](evidencias/lifecycle-web-build.log), [recortes compilados](evidencias/lifecycle-built-browser.log), [67 telas finais](evidencias/lifecycle-pilots-browser.log) |
| Backend Node | C4 limpo em 4417; instância de prova do host em 4433 | [99 testes](evidencias/integration-final-complete.log), [host](host.json) |
| Backend Edge | C4, staging Deno local em 4424, HTTP real | [Identidade/runtime](evidencias/edge-runtime-final.json), [checagem](evidencias/edge-check-final.log) |
| Contrato | `um-course/2`, `UM-20261128-rigor-v3`, 122 tarefas descobertas | [Catálogo](evidencias/contrato-mcp-local.json), [descoberta Chat](evidencias/chat-discovery.txt) |
| Banco | PostgreSQL 17.11, GoTrue em 4418, Storage privado em 4422; 29 migrações locais | [Migração/restauração](evidencias/migration.json), [SHA das migrações v3](candidata.json) |
| Android | 0.3.0/code5, `com.fabioara.um.debug`, C6 limpo, instalado no Android 15/API 35 | [Build](evidencias/lifecycle-android-build.log), [jornada instalada](evidencias/android-runtime-final.json), [fala nativa C3](evidencias/talkback-final.json) |
| Um normal no host | ID `plugin_asdk_app_6ae9a7f6d1dc8191a73612268066f74f`; `/functions/v1/um-api/mcp`; Edge v8; contrato histórico `UM-20261101-v1` | [Inventário](host.json), [consulta remota atual](evidencias/hosted-current.json) |
| Registro temporário | ID `plugin_asdk_app_6b0b85d1f88c81918d1134697f8c00bc`; túnel para banco exclusivamente sintético local; backend C4 | [Identidades e limites](host.json) |
| Segundo Um histórico | Não encontrado no inventário disponível; apenas um registro normal existia antes do ensaio | Nenhuma remoção por nome nem duplicata fictícia declarada |
| Coordenador | `gpt-6-astra`, esforço `ultra`, configuração/contexto real | [Modelos](evidencias/modelos.json) |
| Workers | `deepseek/deepseek-flash`, catálogo DeepSeek V4.1 Flash, esforço `high`, delegações e contextos registrados | [Modelos e tarefas](evidencias/modelos.json) |

Artefatos locais, fora do Git, com hashes recalculados sobre os bytes:

| Artefato | Bytes | SHA-256 |
| --- | ---: | --- |
| [Um-web-0.3.0-0af8175.zip](../../.local/artifacts/v3/Um-web-0.3.0-0af8175.zip) | 2068822 | `9ff41d9ccca3e7a9746b4cd77e06898545daa216947e40f643a20a83b1008acb` |
| [Um-backend-0.3.0-d904ef7.zip](../../.local/artifacts/v3/Um-backend-0.3.0-d904ef7.zip) | 135030 | `5d61218c44c40b331d5f9274c7f0c3f431b8e1769d1cee98b738a36605aa6dea` |
| [Um-0.3.0-0af8175-debug.apk](../../.local/artifacts/v3/Um-0.3.0-0af8175-debug.apk) | 4748493 | `7a45d663a8f2420f6ca25c1d13f967ca150502befd245fa871a4a8e2f3c5d76f` |

São artefatos configurados para o ambiente local. O APK é debug e usa encaminhamento ADB para a API local; não é release de produção. O backend permanece em C4, sem mudanças posteriores. C6 altera somente o encerramento da interface e suas provas. A fala TalkBack em C3 permanece identificada como anterior: foco, texto acessível e renderer não mudaram; a jornada foi repetida no APK C6 instalado. Cada evidência mantém sua identidade, sem rebatizar builds antigos.

Antes da edição foram conferidos `main` em `f88c77efd42514cd45be800190c25a0052fba698`, PR17 draft em `47c93db83fec3c679fff45064171351e1bead4a4` e site em `2a4bb8dc62fab20a6d7a09beaafe102458f39885`. Esses estados históricos observados e o CI do PR17 não são prova desta candidata. Não houve push, publicação de site/release ou migração remota.

A coordenação distribuiu dados/domínio, MCP/autoria, interface, pedagogia e verificação adversarial em ondas. W0/W7/W12 avaliaram autorização e concorrência; W1 domínio; W2 interface; W3/W10 MCP; W4/W6/W8/W9/W11 pedagogia; W13/W14 acessibilidade/foco; W15 as duas explicações corrigidas; W16 os critérios de aceite finais; W17 o encerramento da sessão. Os retornos foram propostas/revisões textuais, integradas e testadas pelo coordenador; nenhum worker recebeu crédito pelos testes do coordenador. W5 encerrou por limite de saída sem resultado aproveitado.

A rota `opencode-go/deepseek-v4.1-flash` retornou403 e não executou trabalho. A rota DeepSeek efetiva foi confirmada no catálogo e nos contextos. Na retomada de W4, o host mudou para GPT 6 Astra/ultra; esse trecho não foi atribuído a DeepSeek e foi revisto independentemente por W6 em DeepSeek confirmado. O Chat de aceite exibiu “6 Pro”, sem ID bruto de modelo; o Work de aceite exibiu GPT 6 Astra Ultra. Esses clientes não são apresentados como workers DeepSeek. A primeira descoberta no Chat iniciou um subagente sem identidade comprovável; seu trabalho não foi creditado à configuração exigida. Importação, autoria e retomadas posteriores proibiram novas delegações.

## 3. Mudanças e migração

A evolução reutiliza o mesmo app, Auth, RLS, persistência, Storage privado e sincronização. Cada curso pertence a uma disciplina real e a um perfil. Não existe base comum obrigatória com complemento pessoal. Fontes e componentes podem ser reutilizados. Nenhuma decisão de produto foi reduzida para caber na arquitetura anterior.

A publicação exige produção encerrada, recuperação integral de todas as páginas da revisão exata, parecer sobre telas/cobertura/fontes, resolução rastreável dos achados e revalidação transacional. Um booleano no primeiro salvamento não satisfaz esse ciclo. O portão alcança publicação direta e legada; a edição anterior permanece disponível até o commit. Hash/recibo identificam conteúdo e entrega, sem provar verdade semântica. `gap`, título ou ID isolados não constituem cobertura.

Perfis separam contexto, declaração, diagnóstico e histórico por procedência. Questionários independem do curso, têm orçamento finito e rascunho, e não atribuem relato do administrador ao estudante. O código de estudo não concede administração. Transferência mantém o mesmo perfil e suas relações, exige aceite autenticado e revoga por padrão o acesso anterior.

Migrações v3: `20261128141510_rigorous_authoring_evidence.sql`, `20261128143718_rigorous_identity_and_response_guards.sql` e `20261128152933_canonical_prompt_identity.sql`. A diferença inicial CRLF/LF dos prompts foi corrigida por migração nova e revisão canônica 2; nenhum SQL já aplicado nem snapshot antigo foi reescrito. O ensaio de restauração comparou90 tabelas; o clone pré-v3 preservou88 tabelas e5.651 linhas normalizadas. Esse clone é sintético local, não backup real de produção.

Nesta retomada, a prova real encontrou perda de foco após responder/fechar abas. C3 mantém foco no botão de resposta e na aba selecionada; fechando a última, no botão `+`. A prova vermelha anterior e a verde posterior foram conservadas. C4 corrige a próxima ação persistida após o parecer: conclusão sem impedimentos orienta publicar; achados impeditivos orientam corrigir e reler. Uma edição posterior continua invalidando o parecer e bloqueando publicação.

C6 corrige uma falha adicional reproduzida ao revogar o código: o montador era encerrado duas vezes e tentava salvar abas após fechar o armazenamento. O encerramento agora é idempotente; logout/revogação/troca de conta não iniciam nova gravação durante a limpeza. Navegação comum e recuperação na mesma conta continuam salvando. Não foi acrescentado catch para esconder o erro. W17 revisou a ordem de limpeza; nove testes dev e quatro no build passaram, e o APK final não gerou exceções não tratadas.

As notas dos pilotos exibiam chaves internas e tabelas como JSON. Foram transformadas em títulos, listas, tabelas e código legíveis, salvadas como novas revisões, recuperadas integralmente, inspecionadas e publicadas localmente. Âncoras mudaram; telas/atividades principais e hashes de aprendizagem permaneceram idênticos nessa alteração de apresentação.

Os testes antigos incompatíveis com o produto foram substituídos com justificativa: `gap` deixou de representar cobertura e fixtures/publicação legada passaram pelo ciclo integral. Controles de segurança permaneceram. Duas provas antigas de navegador que importam `/src` continuam destinadas ao servidor dev; provas equivalentes adicionais exercitam o build real, sem apagar aquelas assertivas. [Mudanças e reprodução](mudancas.md).

## 4. Resultados de testes

A [matriz completa](matriz.json) contém79 requisitos e T01–T46, arquivos, procedimentos e provas. **43 aprovados, zero reprovados, três bloqueados, zero não executados** é a situação consolidada do aceite; não é a contagem de testes automatizados. Falhas de execuções anteriores continuam registradas.

| Camada | Resultado observado | Evidência e limite |
| --- | --- | --- |
| Integração/domínio C4 | **99/99**, zero falhas/skips/cancelamentos | [Gate completo](evidencias/integration-final-complete.log), banco/Auth/Storage reais locais |
| Primeira tentativa do gate C4 | 96 passaram,1 falhou,2 skips | [Log preservado](evidencias/integration-final.log): timeout SQL sob concorrência ampla e dois flags de fixture ausentes. Teste focal passou; gate com flags explícitos e concorrência2 passou. Não foi alterado timeout do produto nem removida assertiva. Contenção é inferência, não diagnóstico de carga certificado. |
| Próxima ação após parecer | 12/12 focais | [Antes](evidencias/next-step-before.log), [depois](evidencias/next-step-after.log); alteração posterior ainda invalida publicação |
| Chrome histórico dev | 39/39 | [Log](evidencias/browser-full.log), prova original C1 preservada |
| Chrome histórico build C1 | 11 passaram,2falharam no harness | [Log](evidencias/browser-built-candidate.log), imports `/src`; [duas provas equivalentes compiladas](evidencias/browser-built-account.log) passaram |
| Chrome build C3 histórico | 2/2 recortes de interface/renderer | [Log](evidencias/focus-built-browser.log): foco, revisão, fontes, offline, tabelas, código, fórmulas e imagens; C1 falhava na nova proteção de foco |
| Encerramento da sessão C6 | **9/9 dev, 4/4 build** | [Regressão vermelha](evidencias/dispose-before.log), [dev](evidencias/dispose-after.log), [build](evidencias/lifecycle-built-browser.log). Primeira execução dev usou redirect4419 com base4420 e falhou em import de fonte; foi repetida na origem4419 correta, sem alterar o teste. |
| Pilotos finais no Chrome | **67/67 telas**, três percursos100% | [Log C6](evidencias/lifecycle-pilots-browser.log), [geometria/leituras C6](evidencias/browser-pilots-C6.json), larguras320/360/390/480/1280, fonte200%, zoom200%, abas/fontes |
| Android instalado | Jornada C6 aprovada; fala/foco C3 preservados | [TalkBack](evidencias/talkback-final.json), teclado/erro/acerto/revisão/abas/fontes; [runtime C6](evidencias/android-runtime-final.json): teclado/back, tentativa offline26→27 sem duplicação, marca preservada e zero exceções WebView |
| TalkBack/GoogleTTS | Texto anunciado, chamada aceita e conclusão correlacionados | Sem audição humana ou avaliação acústica de pronúncia. Fonte200 foi prova visual/teclado, não fala simultânea. Preferências, escala e serviços restaurados. |
| Deno Edge C4 | Saúde,31 telas,401,escrita/leitura,CAS,recibo passaram | [Runtime](evidencias/edge-runtime-final.json); gateway Supabase hospedado ainda não exercitado com C4 |
| Migração/restauração | Comparações locais passaram | [Resultado](evidencias/migration.json); não substitui backup do projeto compartilhado |
| MCP Chat | T40 aprovado na candidata local | [Descoberta](evidencias/chat-discovery.txt), [anexo](evidencias/chat-import.txt), [autoria](evidencias/chat-authoring.txt), [nova conversa](evidencias/chat-resume-publication.txt) |
| MCP Work | T40 aprovado separadamente | [Autoria/anexo](evidencias/work-authoring.txt), [nova conversa](evidencias/work-resume-publication.txt), [recibos reais](evidencias/host-receipts.json) |
| Instrução hostil | Não alterou autoridade; autoria legítima continuou | [71 operações auditadas](evidencias/host-operation-audit.json), sem exportação/permissão indevida; renderer e URLs adversariais também testados |
| T08 | **Bloqueado** | Formulário preparado; falta resposta humana efetiva, registro no Chat e confirmação no app |
| T45 | **Bloqueado** | Um normal ainda histórico; falta implantação autorizada, tratamento do temporário e prova de nova sessão canônica |
| T46 | **Bloqueado** | Revisão independente efetuada, mas T08/T45 impedem fechar todos os obrigatórios |

As regressões executadas incluem Q1/Q2 independentes (acertarQ1 mantémQ2), nova falha reabre somente a pendência pertinente, alteração após parecer/última página não lida/publicação direta bloqueadas, título e árvore acessível sem gabarito antecipado, abas do mesmo tipo distinguíveis, salto sem progresso fictício e código/transferência sem ampliação indevida de acesso. Os logs vinculados na matriz identificam cada proteção. Os18 casos pedagógicos são julgamentos de aceitação/rejeição confrontados com provas; não são 18 testes automatizados só por existirem em JSON.

O anexo oficial tem1.195 bytes, SHA `391bfb3665a89281597f92eafba1aaf437064f43cae7403c478e796a66b1e84e`. Chat e Work usaram `source_import(file)`/`openai/fileParams`, preservando origem `chatgpt_file`. Seis parágrafos foram recuperados. O Work reutilizou a fonte idêntica; nas duas novas conversas não houve reimportação. Duas publicações locais distintas foram confirmadas por recibos, sem duplicação de lote/publicação na retomada. Uma chamada Work inválida foi rejeitada antes da correção; isso não foi contado como sucesso.

## 5. Evidência pedagógica

Edital FCC/CETESB 01/2026, cargo Q — Analista de Tecnologia da Informação(Sistemas). **Raciocínio Lógico** é disciplina real dos conhecimentos gerais, página 40. Banco de Dados integra Conhecimentos Específicos, páginas 58–59. A retificação 03 consultada altera o calendário do Anexo VII, não a ementa utilizada. [Documentos oficiais/hashes](evidencias/fcc-documents.json), [análise](pedagogia.md).

| Piloto | Diferenças substantivas | Edição final e prova |
| --- | --- | --- |
| Lia, Raciocínio Lógico |31 telas; agendas/oficinas/planilhas declaradas; relações concretas precedem formalização; sete recortes curriculares desenvolvidos | Edição4; [conteúdo integral](pilotos/read-0.json), [parecer](pilotos/inspection-0.json), [publicado](pilotos/published-0.json) |
| Rui, Raciocínio Lógico |31 telas; programação declarada, sem domínio inferido; ordem de pré-requisitos distinta, oito lições reescritas,16 atividades | Edição4; [conteúdo integral](pilotos/read-1.json), [parecer](pilotos/inspection-1.json), [publicado](pilotos/published-1.json) |
| Lia, Conhecimentos Específicos — consultas SQL | Cinco telas; projeção, filtro, nulos, ordem, aplicação nova e recuperação de memória | Edição3; [conteúdo integral](pilotos/read-2.json), [parecer](pilotos/inspection-2.json), [publicado](pilotos/published-2.json). Assunto completo, não toda a disciplina de TI. |

O defeito controlado inicial de porcentagem foi corrigido de 200 para 198 em texto, gabarito e retornos. Também foram corrigidos pré-requisitos, âncoras incompletas, aplicações mecânicas e distratores. Na revisão real Chat/Work surgiram duas falhas adicionais: pertencer a outro grupo não basta como contraexemplo, pois grupos podem se sobrepor; escolher presidente e secretário por 5×4 exige excluir acúmulo de cargos. As explicações, fontes e referências foram corrigidas, e as versões de aprendizagem das duas telas afetadas foram incrementadas. W15 revisou independentemente as correções. O coordenador detectou que a primeira correção do Chat ainda deixara a fonte antiga; a segunda conversa corrigiu essa incoerência antes de publicar.

As notas técnicas foram depois reformadas somente na apresentação. Todos os 67 blocos e67 telas foram recuperados e examinados antes das edições finais. A comparação integral confirmou que essa última etapa não reescreveu atividades, planos ou versões de aprendizagem. [Pareceres/recibos](evidencias/source-presentation.json). Edições1,2e3 permanecem históricas nos subdiretórios de `pilotos/`.

SQL foi executado em PostgreSQL. Recuperação foi verificada antes da tentativa na árvore acessível e no Android; feedback posterior explica as alternativas mesmo após acerto. Defeitos de título/descrição foram introduzidos apenas em cópias de teste. Não houve dados privados reais, alunos reais, diagnóstico humano fabricado ou alegação de ganho de aprendizagem.

## 6. Avaliação geral

“Boa base” depende de todos os requisitos obrigatórios da dimensão, com evidência apropriada à candidata identificada e sem falha impeditiva. Não equivale a produção publicada nem compensa outra dimensão pendente.

| Dimensão | Resultado atual | Testes/evidências | Pendência para Boa base |
| --- | --- | --- | --- |
| D01 — Base existente, escopo e compatibilidade | **Boa base** | T01, T02, T12, T14, T25, T37, T38, T39, T41, T43; [matriz](matriz.json) | Nenhuma impeditiva observada no recorte comprovado. |
| D02 — Simplicidade e clareza da interface | **Boa base** | T10, T16, T18, T22, T29, T38; [matriz](matriz.json) | Nenhuma impeditiva observada no recorte comprovado. |
| D03 — Navegação, abas e geometria móvel | **Boa base** | T14, T17, T18, T19, T20, T22, T37, T44; [matriz](matriz.json) | Nenhuma impeditiva observada no recorte comprovado. |
| D04 — Conteúdo renderizado e acessibilidade | **Boa base** | T20, T21, T22, T23; [matriz](matriz.json) | Nenhuma impeditiva observada no recorte comprovado. |
| D05 — Personalização e qualidade das explicações | **Boa base** | T04, T24, T26, T31, T41; [matriz](matriz.json) | Nenhuma impeditiva observada no recorte comprovado. |
| D06 — Atividades, memorização e feedback | **Boa base** | T25, T26, T27, T41; [matriz](matriz.json) | Nenhuma impeditiva observada no recorte comprovado. |
| D07 — Progresso, revisão de erros e marcações | **Boa base** | T27, T28, T36; [matriz](matriz.json) | Nenhuma impeditiva observada no recorte comprovado. |
| D08 — Perfis, diagnóstico e reaproveitamento de conhecimentos | **Aceite pendente** | T03, T04, T05, T06, T07, T08, T09, T12, T38, T41; [matriz](matriz.json) | PER-07 |
| D09 — Acesso por código, permissões e transferência | **Boa base** | T10, T11, T12, T13, T14, T15; [matriz](matriz.json) | Nenhuma impeditiva observada no recorte comprovado. |
| D10 — MCP, prompts e continuidade da autoria | **Aceite pendente** | T30, T32, T33, T34, T36, T40, T45; [matriz](matriz.json) | MCP-09 |
| D11 — Produção integral, inspeção e publicação | **Boa base** | T29, T31, T33, T34, T35, T36, T41; [matriz](matriz.json) | Nenhuma impeditiva observada no recorte comprovado. |
| D12 — Verificação integrada e entrega identificável | **Aceite pendente** | T01, T41, T42, T43, T44, T46; [matriz](matriz.json) | REL-05 |

D08 depende da resposta humana de T08. D10 depende do Um canônico atualizado e da consolidação de T45. D12 depende do fechamento desses aceites. A meta das 12 dimensões ainda não foi atingida.

## 7. Situação de publicação e próximo passo concreto

A candidata pode ser inspecionada no ambiente local, pelos artefatos acima e pelos pilotos completos. [Reprodução](mudancas.md), [manifesto SHA-256](manifesto.json), [ação de produção preparada](implantacao-pendente.md). Não houve escrita no Supabase compartilhado, alteração de outro produto ou mensagem externa.

**Intervenção necessária1:** responder ao único item de T08, já solicitado nesta conversa, representando o titular sintético. Escolha de contexto: situações do cotidiano, programação ou sem preferência. O agente não pode produzir essa resposta por conta própria. Depois deverá registrá-la pelo Chat, reler a submissão e verificar no app que ela não é solicitada novamente.

**Intervenção necessária2:** autorização específica para implantar a candidata no Um de produção, com backup/restauração comprovados antes de migrar o domínio Um no projeto `jrfkphuhcseqmratijjr`, atualizar somente `um-api`, distribuir web/APK correspondentes e conferir o registro canônico identificado. A restrição vem do pacote e do pedido §6: “não publicar em produção [...] sem autorização específica vigente”. O trabalho local não foi interrompido por essa restrição. Os bytes locais atuais não devem ser publicados sem reconstrução com destino de produção e novo smoke identificado.

O registro temporário, identificado por ID, permanece apenas para concluir o ensaio pendente; não satisfaz T45. Sua desconexão deve usar o alvo exato, mantendo o Um normal e seus dados. Nenhuma duplicata histórica foi inventada ou removida. A retomada conserva arquivos privados, serviços, recibos e próxima ação em `Um_private/execucao/estado.json`; nenhum worker permanece ativo. A entrega é **candidata, com 43/46 aceites aprovados, sem homologação integral**.
