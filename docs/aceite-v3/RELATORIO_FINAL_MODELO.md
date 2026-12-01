> **Registro da entrega v3.** Este documento conserva o estado e as evidências de sua revisão histórica. Para o funcionamento vigente, consulte o [manual](../manual.md) e o [estado atual](../estado-atual.md).

# Um — relatório final da implementação rigorosa v3

## 1. Resultado

**Um 0.3.0 implementado no repositório original, migrado, publicado e verificado.** A matriz consolida **46/46 testes de aceite, 79/79 requisitos e Boa base nas 12 dimensões**, sem falha impeditiva aberta. Esses totais são critérios de aceite, não a contagem dos testes automatizados. [Aplicativo publicado](https://fabio-ara.github.io/Um/) · [APK assinado e artefatos](https://github.com/fabio-ara/Um/releases/tag/v0.3.0).

**Implementado:** cursos integrais por disciplina e perfil, perfis duráveis com procedência, questionários finitos, prompts versionados, produção e inspeção integrais, publicação atômica, código de estudo, transferência com aceite, índice/abas/fontes, progresso por telas, revisão de erros e marcas independentes. O estudo usa material preparado e não chama modelos. **Testado:** domínio, persistência, autorização, concorrência, migração/restauração, Chrome, APK instalado, MCP e clientes reais Chat/Work, nas camadas discriminadas abaixo. **Publicado:** site, backend, oito migrações e APK release. **Homologado:** escopo T01–T46 do pacote, com limites de ambiente explícitos; não se afirma teste em aparelho físico ou eficácia de aprendizagem.

Base local preservada: `346028340bc4657965f5f195761159c902820b6b`. Código integrado por PR18 e PR19; backend final `fa57ff8999addade6c85c0ece7476982bf2eea7d`. Web/APK publicados vêm de `a456652597fc278810953527fe3ef35a00e981ef`, sem alteração de frontend no delta posterior. Commits documentais não reidentificam bytes de builds.

## 2. Identidade da entrega e da execução

| Item | Valor verificado | Evidência |
| --- | --- | --- |
| Repositório | `fabio-ara/Um`, main; código final `fa57ff8` | PR18/PR19; [CI final](evidencias/producao/main-ci-final.json) |
| Web publicada | 0.3.0, `a456652`, build limpo; 15/15 arquivos servidos iguais ao dist | [Leitura HTTPS](evidencias/producao/pages-readback.json), [Chrome final](evidencias/producao/hosted-v10-browser-smoke.json) |
| Backend publicado | `um-api` v10, `fa57ff8`, 48 arquivos retornados com SHA idêntico ao staging | [Readback](evidencias/producao/edge-v10-readback.json) |
| Contrato efetivo | `um-course/2`, `UM-20261128-rigor-v3`, 122 tarefas descobertas pelo conector normal | [Capacidades reais](evidencias/producao/canonical-capabilities-v10.json) |
| Banco | Projeto `jrfkphuhcseqmratijjr`, domínio Um; oito migrações da evolução aplicadas | [Versões remotas](evidencias/producao/migrations-hosted.json), [arquivos/SHA](candidata.json) |
| Android | `com.fabioara.um` 0.3.0/code 5 release assinado, `a456652`, instalado em Android 15/API 35 (emulador) | [Artefato](evidencias/producao/android-artifact.json), [jornada nativa](evidencias/producao/hosted-android-proof.json) |
| Um canônico | `plugin_asdk_app_6ae9a7f6d1dc8191a73612268066f74f`; endpoint `/functions/v1/um-api/mcp`; plugin1.0.0 distinto do runtime0.3.0 | [Inventário e novas sessões](host.json) |
| Registro de teste | `plugin_asdk_app_6b0b85d1f88c81918d1134697f8c00bc`, desinstalado após aprovação do alvo exato; túnel encerrado | [Retorno do gerenciador](evidencias/producao/temporary-plugin-removal.json) |
| Coordenador | `gpt-6-astra`, esforço `ultra`, observado em configuração/contexto | [Modelos](evidencias/modelos.json) |
| Workers | DeepSeek V4.1 Flash, ID real `deepseek/deepseek-flash`, esforço `high`, tarefas e contextos discriminados | [Modelos](evidencias/modelos.json), [revisões da promoção](evidencias/producao/independent-final-reviews.json) |

Artefatos publicados, obtidos novamente por HTTPS e conferidos byte a byte por tamanho/SHA:

| Artefato | Bytes | SHA-256 |
| --- | ---: | --- |
| Um-0.3.0.apk | 4026954 | `4b17b8bbcf8566373af3823cefb79ab81ea5903080f0e756d20ced06d31ff1dc` |
| Um-web-0.3.0-a456652.zip | 2067528 | `57374a90e48fc2de1cda71dd630f820838ce2c61cbbcaa404a0a949ae435b86a` |
| Um-backend-0.3.0-fa57ff8.zip | 131288 | `b3a900e298d6649b63ad627d69203a0238c62ce7d95dd0181914f75de3c395ef` |

[Recibo de download](evidencias/producao/release-downloads.json), [nova conferência com horário HTTP](evidencias/producao/release-downloads-server-clock.json). O relógio local ficou aproximadamente 97–98 segundos atrás do HTTP Date; timestamps locais não ordenam eventos do GitHub. Os horários originais foram preservados com essa ressalva, sem reescrever a cronologia. A assinatura Android SHA-256 `c8006ea50cd05f74af7fffae44259767f49f132fc8be151fa034c48b22999b0e` foi preservada. O ZIP de backend contém código/configuração de importação, sem segredos. Backups e credenciais ficam exclusivamente em `Um_private`.

A coordenação distribuiu dados/domínio, MCP/autoria, interface, pedagogia e verificação em ondas. W0/W7/W12 revisaram autorização/concorrência; W1 domínio; W2 interface; W3/W10 MCP; W4/W6/W8/W9/W11 pedagogia; W13/W14 acessibilidade/foco; W15 explicações corrigidas; W16 critérios; W17 encerramento de sessão; W18–W20 promoção, disponibilidade e limites; W21 confrontou as evidências finais. Revisores não receberam crédito pelos testes executados pelo coordenador. W5 encerrou sem resultado aproveitado.

A rota `opencode-go/deepseek-v4.1-flash` retornou403 e não executou trabalho. Na retomada de W4, o host mudou para GPT6Astra/ultra; esse trecho não foi atribuído a DeepSeek e foi revisto por W6 em DeepSeek confirmado. O Chat de aceite exibiu “6 Pro”, sem ID bruto; Work exibiu GPT6AstraUltra. Uma delegação inicial do Chat sem identidade comprovável não foi creditada à configuração exigida; etapas seguintes proibiram delegações. Esses limites permanecem no registro, sem simulação de workers.

## 3. Mudanças e migração

A evolução usa o mesmo app, Auth, RLS, persistência, Storage privado e sincronização. Cada curso pertence a uma disciplina e a um perfil; não há base comum obrigatória. O essencial integra o percurso personalizado. Fontes e componentes continuam reutilizáveis. Perfis distinguem contexto, declaração, diagnóstico e histórico; edição/exclusão e concorrência usam revisão esperada. Questionários finitos preservam rascunho, versão e respondente. Código de estudo não permite administração. A transferência conserva o mesmo perfil e seus vínculos, exige aceite autenticado e revoga o administrador anterior por padrão.

A publicação exige produção encerrada, recuperação de todas as páginas da revisão exata, parecer sobre telas/cobertura/fontes, resolução dos achados e revalidação transacional. O portão também alcança publicação direta e legada. Conteúdo alterado invalida parecer; a edição anterior permanece disponível até a troca atômica. Hash/recibo comprovam identidade e entrega, sem substituir exame semântico. Os dois prompts integrais persistem ativos, consultáveis/editáveis e versionados; cada edição registra o par aplicado.

O PR17 (`47c93db`) não foi integrado literalmente. As intenções úteis de formatação/geometria foram reconciliadas no percurso v3 (`course-renderer.ts`, `course-reader.ts/css`) com provas próprias; não se afirma cherry-pick nem adoção de `tests/reader-format.test.ts`. Ocultar bastidores em `sr-only` não foi adotado. O leitor legado e seus dados continuam compatíveis. [Mapa e reprodução](mudancas.md).

O backup real consistente foi restaurado em clone PostgreSQL sem rede, com jobs desativados: **30.090 registros/125 objetos TABLE DATA** conferidos contra o arquivo e 126 tabelas de esquema. As seis primeiras migrações foram ensaiadas nesse clone, preservando registros e metadados de outros produtos. Os **439 objetos/35.916.239 bytes** do Storage foram copiados e restaurados privadamente com SHA idêntico. [Recibo do clone](evidencias/producao/rehearsal-receipt.json), [Storage](evidencias/producao/storage-restore.json). Um ensaio sintético adicional inclui os seis SQL de 28–29/11, abrangendo os dois limites novos: 88 tabelas/9.343 registros preservados e 91 tabelas restauradas. [Ensaio final](evidencias/producao/migration-final.json). Não se confunde esse clone sintético com o backup real.

As oito migrações foram aplicadas somente ao Um. Antes/depois da promoção inicial, 119 tabelas antigas foram comparadas sob as [normalizações documentadas](evidencias/producao/hosted-preservation.json); os metadados dos demais produtos permaneceram iguais. A promoção final adicionou contador de origem vazio, com RLS e sem leitura pelo estudante, e função atômica. Outras Edge Functions mantiveram IDs, versões e hashes. Backup privado e staging v9 permanecem como ponto de recuperação; nenhum rollback destrutivo foi executado.

As revisões corrigiram expiração de transferência, indisponibilidade causada por limite global, ausência de orçamento para códigos inválidos, escrita desnecessária após bloqueio e ensaio que omitira migração nova. O limite atual é 60/minuto UTC por origem e 60 por código válido, com HMAC, cache limitado e SQL concorrente. Cabeçalhos do cliente não definem a origem Node; o caminho Supabase foi comprovado separadamente. [Política e testes](limite-de-tentativas.md).

Falhas anteriores de foco, próxima ação após parecer e encerramento duplicado foram corrigidas com regressões preservadas. Testes legados incompatíveis foram substituídos com justificativa: `gap` deixou de provar cobertura; publicação legada passou pelo ciclo integral; entrada inválida deixou de esgotar orçamento de outro código. Não foram removidos controles para obter verde. Os SQL já aplicados e snapshots antigos não foram reescritos.

## 4. Resultados de testes

A [matriz completa](matriz.json) associa79 requisitos a T01–T46, arquivos, procedimentos e evidências. Resultado consolidado: **46 aprovados, zero reprovados, zero bloqueados, zero não executados**. Falhas históricas continuam disponíveis; um JSON de casos não foi contado como execução.

| Camada / aceite | Resultado observado | Evidência e limite |
| --- | --- | --- |
| Integração/domínio C4 | 99/99; zero skips/cancelamentos | [Gate completo](evidencias/integration-final-complete.log), PostgreSQL/Auth/Storage locais reais. Primeira execução96 pass/1 falha/2 skips preservada; repetição com flags de fixture e concorrência2 passou, sem alterar timeout do produto. |
| Promoção: disponibilidade | 16 cenários integrados e 4 focais passaram | [Integrado](evidencias/producao/access-availability-integrated.log), [concorrência/relógio](evidencias/producao/access-availability-concurrency.log) |
| Limites de acesso | 8/8 integrados, zero skips; tipos e Deno passaram | [Testes finais](evidencias/producao/source-limit-final.log), [Deno](evidencias/producao/source-limit-deno.log). Seis conexões disputam última vaga; rejeição repetida não altera linha; autorização preservada. |
| Chrome local completo | 67/67 telas, três percursos100%; 320/360/390/480/1280, fonte/zoom200%, teclado, abas/fontes | [Geometria e leituras C6](evidencias/browser-pilots-C6.json), [log](evidencias/lifecycle-pilots-browser.log). Sessão:9/9 dev e 4/4 build. |
| Chrome publicado | Código, índice, cinco telas, feedback, 100%, recarga/retomada e larguras passaram | [Jornada hospedada](evidencias/producao/hosted-browser-proof.json), [delta v10](evidencias/producao/hosted-v10-browser-smoke.json), [captura](evidencias/producao/hosted-v10-chrome.png) |
| Android instalado | Release: código/índice/cinco telas/fonte/marca/reinício/fonte 200%/100% passaram | [Prova nativa](evidencias/producao/hosted-android-proof.json), [log](evidencias/producao/production-android-final.log). Reabriu feedback já salvo; não se alega nova tentativa nessa rodada. C6 comprovou tentativa offline26→27 exatamente uma vez. |
| Acessibilidade | TalkBack/GoogleTTS com texto anunciado, chamada aceita e conclusão correlacionados | [Prova assistiva C3](evidencias/talkback-final.json), mesmo foco/texto/renderer preservados. Sem audição humana ou validação acústica. Fonte200 foi prova visual/teclado. |
| Migração e restauração | Backup real e clone sintético final passaram | [Recibo real](evidencias/producao/rehearsal-receipt.json), [ensaio final](evidencias/producao/migration-final.json), [oito versões remotas](evidencias/producao/migrations-hosted.json) |
| Endpoint Supabase | Bytes v10 iguais, saúde200, código200, administração403, curso5 telas lido | [Readback](evidencias/producao/edge-v10-readback.json), [requisições](evidencias/producao/hosted-v10-request-proof.json) |
| Origem do limite | Quatro CF forjados rejeitados403 no gateway; XFF não dividiu HMAC; uma origem persistida | [Parecer da prova](evidencias/producao/hosted-v10-ingress-verdict.json). Não se certifica outro proxy/domínio ou ataque distribuído. |
| T08 | Resposta humana efetiva “Situações do cotidiano”, holder_chat/revisão 1; app sem duplicata | [Recibo](evidencias/producao/t08-host.json), [Chrome](evidencias/producao/t08-app.json) |
| T40 Chat | Jornada obrigatória completa: anexo oficial, escrita/leitura, 31 telas, parecer, interrupção e nova conversa/publicação | [Host/recibos](host.json), [retomada Chat](evidencias/chat-resume-publication.txt), backend de teste identificado |
| T40 Work | Executado separadamente: anexo oficial, 31 telas/16 atividades, correção e retomada/publicação | [Retomada Work](evidencias/work-resume-publication.txt). Nenhuma homologação por analogia com Chat. |
| T45 canônico | Temporário removido por ID; novas conversas Chat/Work chamaram ferramentas do Um normal atualizado | [Chat](evidencias/producao/canonical-chat-ui.txt), [Work](evidencias/producao/canonical-work-ui.txt), [remoção](evidencias/producao/temporary-plugin-removal.json) |
| CI e distribuição | PR18/PR19 e main passaram; Pages publicado; três assets públicos com SHA iguais | [CI final](evidencias/producao/main-ci-final.json), [downloads](evidencias/producao/release-downloads.json) |

O primeiro CI de main falhou ao receber429 do Maven; apenas o job Android foi repetido, sem mudança de código, e passou. [Log anterior](evidencias/producao/main-ci-maven429-before.log). Harnesses reais também expuseram pressupostos incorretos: ordem de itens por ID, 404 de privacidade, retorno da recarga à biblioteca, atividade já respondida e reinício da Activity ao mudar fonte. Os roteiros foram ajustados ao comportamento autorizado e repetidos, preservando os logs anteriores. Não se mascararam falhas de produto.

O anexo oficial tinha 1.195 bytes LF; a cópia anterior do repositório tinha CRLF. Os bytes originais foram restaurados e a cópia histórica conservada, sem alegar nova importação. [Identidade](evidencias/producao/attachment-byte-identity.json). A tentativa opcional de anexar outro arquivo na produção foi negada pelo limite de caminhos do DevTools e não foi contornada; T40 mantém suas importações reais anteriores e o canônico tem descoberta/leitura novas próprias.

## 5. Evidência pedagógica

Edital FCC/CETESB 01/2026, cargo Q — Analista de Tecnologia da Informação(Sistemas). **Raciocínio Lógico** é disciplina real dos conhecimentos gerais, página 40. Banco de Dados integra Conhecimentos Específicos, páginas 58–59. A retificação 03 consultada altera o calendário do Anexo VII, não a ementa utilizada. [Documentos oficiais/hashes](evidencias/fcc-documents.json), [análise](pedagogia.md).

| Piloto | Diferenças substantivas | Edição final e prova |
| --- | --- | --- |
| Lia, Raciocínio Lógico |31 telas; agendas/oficinas/planilhas declaradas; relações concretas precedem formalização; sete recortes curriculares desenvolvidos | Edição4; [conteúdo integral](pilotos/read-0.json), [parecer](pilotos/inspection-0.json), [publicado](pilotos/published-0.json) |
| Rui, Raciocínio Lógico |31 telas; programação declarada, sem domínio inferido; ordem de pré-requisitos distinta, oito lições reescritas, 16 atividades | Edição4; [conteúdo integral](pilotos/read-1.json), [parecer](pilotos/inspection-1.json), [publicado](pilotos/published-1.json) |
| Lia, Conhecimentos Específicos — consultas SQL | Cinco telas; projeção, filtro, nulos, ordem, aplicação nova e recuperação de memória | Edição3; [conteúdo integral](pilotos/read-2.json), [parecer](pilotos/inspection-2.json), [publicado](pilotos/published-2.json). Assunto completo, não toda a disciplina de TI. |

O defeito controlado inicial de porcentagem foi corrigido de 200 para 198 em texto, gabarito e retornos. Também foram corrigidos pré-requisitos, âncoras incompletas, aplicações mecânicas e distratores. Na revisão real Chat/Work surgiram duas falhas adicionais: pertencer a outro grupo não basta como contraexemplo, pois grupos podem se sobrepor; escolher presidente e secretário por 5×4 exige excluir acúmulo de cargos. As explicações, fontes e referências foram corrigidas, e as versões de aprendizagem das duas telas afetadas foram incrementadas. W15 revisou independentemente as correções. O coordenador detectou que a primeira correção do Chat ainda deixara a fonte antiga; a segunda conversa corrigiu essa incoerência antes de publicar.

As notas técnicas foram depois reformadas somente na apresentação. Todos os 67 blocos e 67 telas foram recuperados e examinados antes das edições finais. A comparação integral confirmou que essa última etapa não reescreveu atividades, planos ou versões de aprendizagem. [Pareceres/recibos](evidencias/source-presentation.json). Edições1, 2e3 permanecem históricas nos subdiretórios de `pilotos/`.

SQL foi executado em PostgreSQL. Recuperação foi verificada antes da tentativa na árvore acessível e no Android; feedback posterior explica as alternativas mesmo após acerto. Defeitos de título/descrição foram introduzidos apenas em cópias de teste. Não houve dados privados reais, alunos reais, diagnóstico humano fabricado ou alegação de ganho de aprendizagem.

## 6. Avaliação geral

Consolidação operacional das dimensões do pacote: cada linha depende de todos os seus requisitos obrigatórios aprovados, evidência da camada apropriada e ausência de falha impeditiva. Não se usa média. As identidades e limites acima acompanham estas notas.

| Dimensão | Resultado atual | Testes/evidências | Pendência para Boa base |
| --- | --- | --- | --- |
| D01 — Base existente, escopo e compatibilidade | **Boa base** | T01, T02, T12, T14, T25, T37, T38, T39, T41, T43; [matriz](matriz.json) | Nenhuma impeditiva aberta. |
| D02 — Simplicidade e clareza da interface | **Boa base** | T10, T16, T18, T22, T29, T38; [matriz](matriz.json) | Nenhuma impeditiva aberta. |
| D03 — Navegação, abas e geometria móvel | **Boa base** | T14, T17, T18, T19, T20, T22, T37, T44; [matriz](matriz.json) | Nenhuma impeditiva aberta. |
| D04 — Conteúdo renderizado e acessibilidade | **Boa base** | T20, T21, T22, T23; [matriz](matriz.json) | Nenhuma impeditiva aberta. |
| D05 — Personalização e qualidade das explicações | **Boa base** | T04, T24, T26, T31, T41; [matriz](matriz.json) | Nenhuma impeditiva aberta. |
| D06 — Atividades, memorização e feedback | **Boa base** | T25, T26, T27, T41; [matriz](matriz.json) | Nenhuma impeditiva aberta. |
| D07 — Progresso, revisão de erros e marcações | **Boa base** | T27, T28, T36; [matriz](matriz.json) | Nenhuma impeditiva aberta. |
| D08 — Perfis, diagnóstico e reaproveitamento de conhecimentos | **Boa base** | T03, T04, T05, T06, T07, T08, T09, T12, T38, T41; [matriz](matriz.json) | Nenhuma impeditiva aberta. |
| D09 — Acesso por código, permissões e transferência | **Boa base** | T10, T11, T12, T13, T14, T15; [matriz](matriz.json) | Nenhuma impeditiva aberta. |
| D10 — MCP, prompts e continuidade da autoria | **Boa base** | T30, T32, T33, T34, T36, T40, T45; [matriz](matriz.json) | Nenhuma impeditiva aberta. |
| D11 — Produção integral, inspeção e publicação | **Boa base** | T29, T31, T33, T34, T35, T36, T41; [matriz](matriz.json) | Nenhuma impeditiva aberta. |
| D12 — Verificação integrada e entrega identificável | **Boa base** | T01, T41, T42, T43, T44, T46; [matriz](matriz.json) | Nenhuma impeditiva aberta. |

## 7. Situação de publicação e próximo passo concreto

O [Um web](https://fabio-ara.github.io/Um/) e o [APK release 0.3.0](https://github.com/fabio-ara/Um/releases/tag/v0.3.0) estão publicados. O backend canônico está ativo em v10 e as oito migrações estão aplicadas. Os bytes servidos/baixados foram conferidos e as jornadas hospedadas de Chrome e Android passaram. O conector normal usa 122 tarefas; o registro temporário foi desinstalado, sem apagar backend/dados. Não há ação humana pendente para esta entrega.

Os pilotos completos são sintéticos de teste, com conteúdo integral e pareceres no repositório; não foram apresentados como cursos particulares de alunos reais. Um assunto sintético adicional foi publicado em conta de teste de produção para a prova hospedada. Nenhuma submissão fictícia de questionário foi feita na API pública. O aluno prepara sua disciplina/perfil pelo ChatGPT/MCP e depois estuda no app sem depender do modelo de autoria.

[Identidades/migrações](candidata.json), [manifesto SHA-256](manifesto.json), [provas e reprodução](mudancas.md), [registro de promoção](promocao-20261129.md). Limites residuais: Android foi emulador, não aparelho físico; prova assistiva não inclui audição humana; avaliação pedagógica não mede aprendizagem; política de tentativas usa janela UTC e compartilha origem em NAT. Não há bloqueio essencial encoberto por esses limites.

A [revisão probatória W21](evidencias/producao/W21-evidence-review.json) identificou os resíduos documentais de T33/T42, o desvio de relógio e referências privadas desnecessárias. As correções mantêm os fatos e retiram somente URLs/IDs de conversas e caminhos pessoais das cópias públicas. Os originais ficam privados; hashes do manifesto correspondem às cópias sanitizadas.
