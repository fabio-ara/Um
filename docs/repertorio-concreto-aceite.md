# Aceite focal — repertório concreto 0.8.1

7/12/2026. Matriz do pacote 2.0.0, execução `UM-REPERTORIO-CONCRETO-20261207-02`. Os 41 casos são critérios, não a contagem de testes automatizados. Resultados antigos não foram transferidos automaticamente.

Cliente web/APK: `5923f87385cd7accbfe29d0b5d8c703e56da866e`. Backend: `dd92f1d78850b4e7da6f0f4ad6ba797823ec6aa0`, runtime 0.8.0/v22. Banco concreto 2 e prompts pedagógico/editorial 8. O [relatório](repertorio-concreto-0.8.0.md) identifica publicação, preservação, autoria e limites.

## Provas por camada

| Código | Evidência e ambiente |
| --- | --- |
| B | [34 testes do banco](../tests/concrete-bank.test.ts), [sete de integração concreta](../tests/concrete-repertoire.integration.test.ts) e [sete de compatibilidade guiada](../tests/guided-repertoire.integration.test.ts), banco isolado. |
| N | [18 cenários no Chrome real](../tests/concrete-repertoire.browser.ts), dez temas, 33 coleções, rede/armazenamento falhando e offline. |
| M | Ensaio de [migração e restauração](../scripts/prove-concrete-migration.py): 113 tabelas locais; 15 conjuntos críticos hospedados comparados por contagem/hash; permissões dos outros esquemas inalteradas. |
| A | APK release 0.8.1 instalado sobre versão anterior no Android 15/API35 emulado, assinatura existente, formulário nativo, teclado, fonte ampliada, encerramento offline e reconexão; 21 telas percorridas. |
| H | ChatGPT real pelo conector canônico: descoberta, contexto autorizado, autoria, releitura, correções, pareceres e publicação. Três percursos web completos e retomada em conversa nova. |
| R | [Contexto da revisão](../tests/course-review-context.browser.ts), [moldura](../tests/frame.browser.ts), [navegação/progresso](../tests/navigation.browser.ts), [grupos](../tests/study-groups.browser.ts) e acessos anteriores. |
| D | Guias e fundamentação no próprio Um, conferência HTTP dos documentos e recibo sanitizado da retirada dos objetos sintéticos. |

Os logs, capturas, revisões salvas e recibos integrais permanecem no checkpoint privado desta execução. Os hashes abaixo permitem conferir esses artefatos sem publicar respostas, conversas ou credenciais. A publicação de software não é confundida com autoria; testes de navegador não são apresentados como teste humano.

**Situação: 41/41 critérios aprovados com evidência disponível.**

| Caso | Critério | Resultado observado | Prova |
| --- | --- | --- | --- |
| TEC-01 | Reproduzir e classificar o obstáculo antigo sem pressupor causa | **Aprovado.** Reproduzida mensagem stale Resposta confirmada com pergunta vazia; check ativo recusa vazio. Não se demonstrou check desativado da captura particular; não se atribui a cache sem prova. | Reprodução isolada 0.7.1 |
| TEC-02 | Retomar uma etapa confirmada permite navegar sem salvar novamente | **Aprovado.** Retorno confirmado e Continuar sem alteração navegam sem revisão/epoch/grants/progresso novos. | B, N |
| TEC-03 | Lote plural captura o último campo e confirma integralmente | **Aprovado.** Lote atômico, última linha, homônimos, vírgula, falha e recibo perdido sem duplicação. | B, N |
| TEC-04 | Identidade de referência não depende do texto nem atravessa perfil | **Aprovado.** UUID por referência; colisão entre perfis rejeitada; identidade imutável em UPDATE. | B, N |
| TEC-05 | Campos compostos são validados por aspecto, contexto e entidade no servidor | **Aprovado.** Servidor rejeita collection/aspect/field incompatíveis e MCP não responde pelo estudante. | B, N |
| TEC-06 | Aspecto marcado sem detalhe conserva lacuna e permite prosseguir | **Aprovado.** Aspecto vazio registra selected_without_detail, texto não inventado, navegação livre. | B, N |
| TEC-07 | Desmarcar aspecto não vaza rascunho nem perde silenciosamente edição | **Aprovado.** Desmarcar conserva draft local, retira projeção/grant; remover todos difere de vazio inicial. | B, N |
| TEC-08 | Persistência local precede avanço e falha mantém o texto | **Aprovado.** Falha injetada QuotaExceeded conserva texto, não avança nem anuncia salvamento; intenção durável antes de rede. | B, N |
| TEC-09 | Idempotência de lote e atualização composta resiste a clique duplo e retry | **Aprovado.** Mesmo operationId/payload recupera recibo; divergente conflita; lote não duplica. | B, N |
| TEC-10 | Fila offline de lote seguido de detalhes recupera recibo antes de replay | **Aprovado.** Lote+detalhes offline com payload imutável, rascunho posterior separado, recibo recuperado; APK reiniciado offline e reconectado. | B, N, A |
| TEC-11 | Revogação, exclusão e epoch impedem ressurreição por fila antiga | **Aprovado.** Exclusão remota retira cache; epoch recusa reenvio antigo; não recria identidade. | B, N |
| TEC-12 | Versões de banco, pergunta, variante e draft não trocam semântica | **Aprovado.** Namespace concrete-workspace:2 separado do RG; pendências imutáveis. DraftRG0.7.1 real preservado após updateweb/APK, sem conversão de resposta. | M, A |
| TEC-13 | Migração aditiva preserva QFP, RG, cursos e permissões existentes | **Aprovado.** 113 tabelas preservadas/restauradas em ensaio; 15 hashes críticos idênticos após migração hospedada; histórico explícito, nenhum reset. | M, A |
| TEC-14 | RLS e canal impedem outro perfil ou MCP de responder pelo estudante | **Aprovado.** Canal app-only, escopo de perfil/código e colisões recusados; código antigo não encerra sessão nova. | B, N |
| TEC-15 | Autorização de um aspecto não exporta outros nem nomes em metadados | **Aprovado.** Campos/revisões autorizados individualmente; canários de nomes/metadados ausentes no contexto real de executeMCP local; formulário hospedado exclui companhia privada. | B, N |
| TEC-16 | No-op preserva progresso e mudança retira somente derivados pertinentes | **Aprovado.** Teste com dois cursos publicados: no-op conserva ambos e progresso; mudança suspende somente edição dependente. | B, N |
| TEC-17 | Entrevista funciona sem IA, rede externa ou interpretação do texto | **Aprovado.** Banco empacotado determinístico; nenhuma IA/NLP na entrevista. Campos usados offline no APK. | B, N, A |
| TEC-18 | Banco rejeita campos órfãos, ciclos e relações incompatíveis | **Aprovado.** 34 testes do banco rejeitam IDs/contextos/tipos incompatíveis, órfãos e flagsIA; 33 coleções persistidas e renderizadas. | B, N |
| TEC-19 | Sessão expirada ou rede inacessível não apaga rascunho nem confirma falsamente | **Aprovado.** 401, rede/recibo perdido e armazenamento não apagam draft nem confirmam falsamente; escopo preservado. | B, N |
| TEC-20 | Web e APK publicados carregam o build novo sem apagar dados | **Aprovado.** Web 0.8.1 carregada após atualização do Service Worker, sem apagar sessão. APK assinado código 21 instalado e usado, com bytes públicos idênticos; backend 0.8.0/v22 compatível. | A, H |
| TEC-21 | Regressão focal conserva leitor, prompts, abas, edições e estudo por blocos | **Aprovado.** 4 regressões leitor; código,QFP e grupo3alunos; RG offline passou após corrigir onExit. Prompts maduros sem diff. Não é reexecução integral de campanhas antigas. | R |
| TEC-22 | Autoria recebe IDs exatos e não promove lacuna a experiência | **Aprovado.** O ChatGPT real usou os IDs e revisões autorizados dos três contextos. Nome apenas e seleção sem detalhe permaneceram lacunas. Informação privada de companhia não entrou no contexto. | H, B |
| UXC-01 | Encontrar o repertório antes da autoria, sem caminhos de tema duplicados | **Aprovado.** Conta e preparação abrem o mesmo repertório. Dez temas conduzem às listas, com troca secundária de coleção; só Concursos continua ativo. | N, A |
| UXC-02 | Listar várias referências e incluir a última linha ainda em edição | **Aprovado.** A última linha preenchida é incluída no Continuar; nomes com vírgula e homônimos permanecem registros independentes. Lote conferido no servidor. | N, A |
| UXC-03 | Checkboxes concretos revelam campos próprios no mesmo lugar | **Aprovado.** Os aspectos revelam um ou dois campos próprios abaixo do checkbox; seleção coexistente, sem avanço automático nem formulário de outra referência. | N, A |
| UXC-04 | Etapa vazia, parcial ou já confirmada sempre tem saída clara | **Aprovado.** Vazio inicial, parcial e confirmado sem mudança permitem continuar. Remover todos os aspectos antes confirmados retira a projeção ativa, sem confundir os estados. | N, A |
| UXC-05 | Identificação livre, ausência de quota e opção de não responder | **Aprovado.** Nome, apelido ou descrição são aceitos; lista vazia prossegue. Campos facultativos e ausência de seleção inicial não fabricam preferências. | N, A |
| UXC-06 | Celular, teclado virtual e ampliação sem perda de ação | **Aprovado.** Chrome a 320/360/390/430/1440 CSS px, fonte ampliada; APK com teclado e fonte do sistema a 200%. Ações alcançáveis por rolagem e foco conferido. | N, A |
| UXC-07 | Pausar, voltar e editar sem recomeçar o inventário | **Aprovado.** Pausar, voltar pelo navegador e reabrir preservam lista e rascunho. Renomear offline e continuar sem alteração não criam revisão indevida. | N, A |
| UXC-08 | Lista extensa e referências homônimas sem mistura visual | **Aprovado.** Lista extensa paginada, busca, nomes longos e homônimos conferidos. Falha de consulta não mostra referências antigas sob categoria nova; foco recuperado. | N, A |
| SEM-01 | Revisão integral do banco e percurso dos dez temas | **Aprovado.** Banco humano, auditoria129 e JSON lidos; 33coleções verificadas e 10percursos reaisChrome completos. | H, B |
| SEM-02 | Nome apenas ou aspecto sem campo continua dado parcial | **Aprovado.** Nova conversa recuperou 13 referências e 52 informações autorizadas. Nome apenas e aspecto selecionado sem detalhe não viraram cena ou experiência inventada. | H, B |
| SEM-03 | Personagem tem obra; autor, ator e voz lírica continuam distintos | **Aprovado.** Personagem/obra, autor, ator/intérprete homônimo e voz lírica permaneceram distintos. Interpretação de música não foi convertida em biografia do artista. | H, B |
| SEM-04 | Separar vida relatada, história ouvida, ficção e hipótese | **Aprovado.** Formulário e MCP distinguiram vivência relatada, história ouvida, ficção e hipótese. Conhecer por mapa não significou visitar; dados dos exemplos foram identificados como hipotéticos. | H, B |
| SEM-05 | Significado pessoal sem promessa de imutabilidade ou diagnóstico | **Aprovado.** Interesse/história/mudança/preferência são campos independentes facultativos e sem seleção inicial; sem diagnóstico de personalidade. | H, B |
| SEM-06 | Gostos e nomes não equivalem a autorização de autoria | **Aprovado.** Guardar e gostar não autorizam; preparação expõe destinatário/finalidade/revisões e exige concessão distinta; companhia privada não aparece. | H, B |
| SEM-07 | Bloco focal completo: gastronomia e conceito de concurso | **Aprovado.** Cozinha: 20 telas, rascunho 7, publicação 1. Disponibilidade e quantidade levam a registros, unidades, classificação e filtros. Três aplicações e duas variantes resolvidas; percurso web completo. | H, B |
| SEM-08 | Bloco focal completo: obra, personagens e acontecimentos | **Aprovado.** Livro: 21 telas, rascunho 5, publicação 1. Visitas, cronologia e limites inclusivos construídos antes da transferência. Três aplicações e duas variantes resolvidas; estudo web e Android completo. | H, B |
| SEM-09 | Bloco focal completo: música e experiência pessoal | **Aprovado.** Música: 20 telas, rascunho 4, publicação 1. Duração e voz sustentam condições numéricas e E entre colunas. Companhia privada excluída; três aplicações e duas variantes resolvidas, percurso móvel completo. | H, B |
| SEM-10 | Feedback sobre familiaridade não mede aprendizagem automaticamente | **Aprovado.** Relatório distingue julgamento editorial, funcionamento e aprendizagem não demonstrada. Três blocos focais, sem alegar disciplinas completas, participantes humanos ou satisfação do titular. | D |
| DOC-01 | Documentação, fontes e avaliação descrevem a versão efetiva | **Aprovado.** Guias, banco, contrato, privacidade, autoria, referências, literatura, README/STATUS e matriz descrevem web/APK 0.8.1 e backend 0.8.0. Publicação dos documentos conferida por HTTP quando registrada como aprovada. | D |

## Recibo sanitizado de encerramento dos ensaios

Apenas a fixture exclusiva desta execução foi retirada: quatro perfis, quatro preparações, três cursos e seus derivados, cinco fontes, uma conta sintética e sua conexão temporária no ChatGPT. Nenhum reset pessoal foi realizado. A conexão principal do Um permaneceu. O servidor confirmou ausência desses objetos, zero arquivos pendentes e rejeição do token antigo (401); a conta removida retornou 404. Os 15 conjuntos críticos voltaram aos hashes anteriores, sem alteração dos dados legítimos. Os clientes de teste saíram pelo controle próprio do aplicativo.

## Identificação das evidências privadas

| Artefato | SHA-256 |
| --- | --- |
| `concrete-081-browser.log` | `9e734477cd75de83316fe923740f6a13b6993a80da0ee2aca37ffc51bd7f1126` |
| `concrete-domain-integration.log` | `c93cea0524e0424d86333d30100e126b7b346ba43c2f601e0e1c6528ecddbf1e` |
| `concrete-noop.log` | `e26acaf6d863bf29c46fb0938fa04484874cf9ec8f03a6acb0f1dbedcf87d790` |
| `concrete-reader-regressions.log` | `6d35b9b628ee529c9f36cb5acf3c9098d43474eb76285dba4c52ca4a6f53b007` |
| `migration-preservation-proof.json` | `01a5fe2b1e9b09e17bab4089880935ff39912f37210d7cba352d52415716b2a9` |
| `production-data-final.json` | `d2e5e0cab9911ec01df736bbc21b7064fbda258dfdebdaae6909478ef671042f` |
| `host-publication-proof.json` | `020eb7e9bbe001e2d7f8992c5f0f56762cd0b409ae6a9e9974829656c922b85b` |
| `final-editorial-disposition.json` | `d58110ce81266f80ef9124c196330ff6a231dd5373fa0edae0e927207fe7c7f1` |
| `reader-cooking-proof.json` | `6873738c44e22723d7f061bec0796851a3640d7f4227aadc7d1626d345bff394` |
| `reader-book-proof.json` | `dcccab8a2a4006a13870fa9e134edf3a40dc33c5ccb22b1b7dd6ee268a48eaf3` |
| `reader-music-proof.json` | `8d9ba3ee59be4a4d3ddb0aa672512bb749c308a65dcfd307db926e63a5201b61` |
| `native-reader-proof.json` | `fdad469b6d8ba8f287ca7c784be653dbbdb35db387dae052a3172d965c746120` |
| `apk-081-public-proof.json` | `235dc68d16b529f83a6176d6b9a74e0e41e03bcadc9fc96dbfe1297ef49df5f2` |
| `web-081-http-proof.json` | `413c5ce916067968ed235d097cfcea173a72fa6086e6b865313fd8cae7a38681` |
| `host-cleanup-receipt.json` | `589282245d886d271410503addabbe86f6fec0ec03887b18e771699d6781f670` |
| `docs-public-proof.json` | `104ad9d01fbd08b771742437d54f87b5727a53b0a53c51a3184d0ca798aaf381` |

O alcance é técnico e editorial. Não houve participante humano, teste em telefone físico ou demonstração de eficácia de memorização. Os blocos autorais são recortes focais de Informática, não três disciplinas integrais. O descarte histórico recusado permanece fora desta execução.
