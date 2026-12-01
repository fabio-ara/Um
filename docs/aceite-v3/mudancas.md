> **Registro da entrega v3.** Este documento conserva o estado e as evidências de sua revisão histórica. Para o funcionamento vigente, consulte o [manual](../manual.md) e o [estado atual](../estado-atual.md).

# Mudanças, compatibilidade e reprodução

Base local preservada: `346028340bc4657965f5f195761159c902820b6b` (0.2.0).
Branch de entrega: `main`, PR18/PR19 integrados. O PR17 não foi mesclado nem
cherry-picked: sua proposta útil de formatação e geometria foi reconciliada no
percurso v3 por `src/web/course-renderer.ts`, `course-reader.ts/css` e provas
próprias. O antigo `tests/reader-format.test.ts` do PR17 não foi adotado.
Ocultar bastidores em `sr-only` conflita com o pacote e não foi incorporado.
A evolução substitui as decisões incompatíveis sem criar outro aplicativo. O módulo de cursos usa o mesmo app, banco, Auth, Storage
privado, IndexedDB, fila e recibos do Um. O legado continua autorizado por suas
próprias regras e não é convertido em curso individual por simples mudança de nome.

## Contratos e comportamento

- `profile_update` passa a exigir `expectedRevision`; `profile_edit` remove campo
  e procedência, com alcance explícito para derivados. A autoria recupera
  declarações, diagnósticos e tentativas como evidências distintas.
- Questionários independentes/de disciplina aceitam ramificação finita. Escritores
  usam a mesma ordem de bloqueios; o banco revalida versão e respondente.
  Curso fora do perfil recebe erro de escopo antes da FK composta, que continua
  sendo a defesa do banco.
- `course_prompt_get` recupera textos ativos e históricos da conta/templates.
  Snapshots de cada edição preservam o par aplicado; mudar/restaurar padrão não
  reescreve publicações anteriores.
- Curso exige produção completa, leitura de **todas** as páginas da revisão exata,
  parecer por tela, item curricular e fonte, achados rastreáveis e inspeção vigente.
  A publicação ativa um pacote completo em transação. Hash atesta identidade;
  verdade, cobertura efetiva e qualidade exigem parecer sobre o conteúdo.
- O legado também exige `authoring_production_complete`, `authoring_review_read`
  e parecer separado. `bundle_publish` não é saída lateral: exige preparação,
  revisão esperada e pacote exatamente correspondente ao salvo.
- `invite_create` entrega segredo apenas no topo efêmero, fora do recibo.
  Repetição informa indisponibilidade do segredo. Listagens não revelam códigos.
  Transferência preserva a identidade e exige aceite na conta destinatária.
- Progresso conta telas confirmadas, não saltos. Pendências de Q1/Q2 são
  independentes; acerto resolve só o conhecimento pertinente. Hash de aprendizagem
  derivado do conteúdo evita herança indevida; histórico e marcações permanecem.
- Interface: três entradas claras, índice primeiro, abas com assunto/curso/ordinal,
  fechamento e `+`, retomada de feedback/posição, mensagens acionáveis. Ampliação
  respeita linhas das abas. Tabelas/código rolam localmente; nenhum encolhimento
  automático de fonte. Android inclui IME nas áreas protegidas da WebView.

## Migrações locais

| Migração | Finalidade |
| --- | --- |
| `20261128141510_rigorous_authoring_evidence.sql` | Prompts persistentes, procedência de campos e estado de revisão legada. |
| `20261128143718_rigorous_identity_and_response_guards.sql` | Retira segredo de recibos antigos, vincula leitura à revisão e protege respostas/rascunhos no banco. |
| `20261128152933_canonical_prompt_identity.sql` | Corrige identidade de bytes dos templates e acrescenta a revisão 2 exata do pacote, com constraint SHA-256. |

A inspeção de migração encontrou CRLF nos corpos da primeira migração, cujo hash
havia sido calculado sobre LF. A migração já aplicada não foi editada: a terceira
migração corrigiu o hash histórico e acrescentou o texto canônico em revisão nova.
SQL aplicado e evidências com SHA-256 têm normalização de fim de linha desativada no Git: o checkout preserva seus bytes e recibos. Snapshots publicados não foram reescritos. Preparação inconsistente é bloqueada
e pode ser recriada com `useCurrentPrompts`; estudo da publicação anterior continua.

O ensaio em PostgreSQL local usou dump consistente, clone reconstruído na forma
pré-v3 e restauração em outro banco. Preservou 88 tabelas/5.651 linhas normalizadas
e comparou a restauração integral de 90 tabelas. A recuperação testada é restauração
do backup; não se promete rollback destrutivo por `down migration`. Dumps com
credenciais sintéticas permanecem fora do Git. Não houve migração de produção.

## Testes antigos e avaliação independente

Não foram apagados testes para obter verde. O teste editorial que aceitava `gap`
como cobertura válida foi substituído por rejeição de lacuna, inclusive fora da
produção. Esse era um requisito superado pelo pacote v3. Os testes de publicação
legada agora passam pela preparação/leitura/parecer antes de publicar; continuam
testando direitos e isolamento depois do novo portão. `fixtures/reviewed-legacy.ts`
é um adaptador **sintético de contrato**, compartilhado por testes e demos locais;
seu texto não é certificação pedagógica nem bypass no produto.

As fixtures de perfil passaram a informar revisão esperada. Testes de convite
leem o segredo efêmero fora de `result`. Seletores de entrada/formulário foram
ajustados à jornada limpa; assertivas de isolamento, recuperação e submissão
foram preservadas. A leitura automatizada dos pilotos regula seu ritmo abaixo
do limite de requisições existente; nenhum limite de segurança foi aumentado.

W12 levantou três hipóteses textuais. O coordenador verificou e testou: `invite_owner`
nega revogação cruzada; `23505` já é convertido em conflito 409; FK composta impede
associação entre curso e perfil diferentes. Foi acrescentado erro de escopo na API
para esse último caso. A revisão não reproduziu bypass de publicação. A limitação
semântica apontada pelo worker permanece explícita: alterar um hash não prova que
um erro foi bem corrigido. Não se atribui execução de testes a workers textuais.

## Comandos e alcance

Pré-condições: ambiente local Um, Node 24, Docker/PostgreSQL/Auth/Storage; `.env`
local ignorado pelo Git. Não executar scripts de prova contra produção.

```powershell
npm run local:setup
docker compose up -d
npm run db:migrate
npm run dev
npm run web
$env:UM_DEMO_PROOF='1'
$env:UM_STORAGE_PROOF='1'
npm run check
npm test
$env:UM_CONTEST_PROOF='1'
node --env-file=.env node_modules/@playwright/test/cli.js test
npm run build
npx tsx scripts/stage-edge.ts
deno check --config .local/edge/um-api/deno.json .local/edge/um-api/index.ts
python scripts/prove-v3-migration.py
```

As provas de navegador exigem fixtures locais já preparadas. `demo-local.ts`,
`demo-theme.ts` e `demo-upgrade.ts` conservam as demos legadas sob o portão novo.
`demo-contests.ts` oferece etapas `prepare`, `read`, `inspect-blocked`, `correct`,
`publish`, `refresh-prompts`, `verify`. `review-contest-pilots.ts` empacota pareceres
previamente examinados; não realiza leitura cognitiva automática. A ordem e os
recibos observados estão em `evidencias/mcp-sessoes.json`. Não reaplicar `correct`
ou `publish` a uma preparação já publicada; retomar pelo estado privado corrente.

Android: definir `ANDROID_HOME` e `JAVA_HOME`17, compilar com
`android/gradlew.bat -p android --no-daemon :app:assembleDebug`, instalar por ADB e
executar `npx tsx scripts/prove-android-courses.ts`. O script usa somente emulador
local e fixtures sintéticas, salva capturas nativas por bytes, restaura fonte e
serviços assistivos e confere escrita offline após reinício. Esse roteiro é da
candidata debug. O release assinado foi depois instalado e verificado contra
produção, com evidências próprias; dispositivo físico não foi certificado.

O runtime não depende dos modelos da execução. O relatório distingue as provas
locais históricas e a promoção concluída. Somente o Um foi alterado em produção;
os demais produtos foram preservados.


## Histórico da verificação dos bytes C3–C5

Web/APK C3 `46207cf` foram compilados de árvore limpa e instalados/carregados.
Backend C4 `d904ef7` foi verificado em Node e Deno reais. C5 `93e788e` muda apenas
o gerador de fontes dos pilotos e a prova de navegador. Identidades completas,
bytes e SHA-256 estão em `candidata.json`; o manifesto preserva os logs e as
capturas de cada execução, inclusive as falhas anteriores.

C3 corrige foco após responder/fechar abas; a regressão falha em C1 e passa em
C3. C4 mantém a próxima ação de autoria coerente com o parecer salvo. Os testes
existentes foram ampliados, sem remoção de assertivas. A etapa de fontes mudou
somente notas/âncoras dos pilotos sintéticos: 67 blocos e 67 telas recuperados,
comparação de planos/campos pedagógicos e hashes preservados, parecer e novas
publicações locais. O gerador usa metadados para chaves internas e Markdown
legível para consulta; inclui fórmulas com descrição e código SQL.

O gate final C4 passou 99/99, sem skips. Comandos efetivamente usados:

```powershell
$env:UM_DEMO_PROOF='1'
$env:UM_STORAGE_PROOF='1'
node --import tsx --env-file-if-exists=.env --test --test-concurrency=2 tests/*.test.ts
$env:UM_CONTEST_PROOF='1'
$env:UM_PROOF_APP_ORIGIN='http://127.0.0.1:4419'
npx playwright test tests/contest-demo.browser.ts
node --import tsx --env-file-if-exists=.env scripts/demo-contests.ts verify
```

O preview4419 servia o dist C3 e a API4417 executava C4. O teste de pilotos
passou após ler67 telas, responder atividades, verificar fontes e medir geometria.
`tests/courses.browser.ts` e `tests/course-renderer-v3.browser.ts` também passaram
sobre o build C3. Os antigos39 testes dev e a prova compilada C1 (11 sucessos e
2 falhas de harness `/src`) continuam identificados. Duas provas equivalentes
compiladas de conta/offline passaram; os testes antigos não foram apagados.

A primeira execução ampla C4 teve timeout SQL em source-pages e dois skips por
flags de fixture ausentes na worktree nova. O teste isolado passou; a execução
com flags explícitos e concorrência2 passou inteira. O limite transacional do
produto e as provas internas de concorrência não mudaram. Não se certifica carga
irrestrita a partir desse resultado. O log falho permanece no manifesto.

O runtime Edge usa `UM_EDGE_PORT=4424`, `API_ORIGIN=http://127.0.0.1:4424`, Deno
com `.env`, `--allow-env --allow-net --allow-read --allow-sys`, config
`.local/edge/um-api/deno.json` e entrypoint `.local/edge/um-api/index.ts`.
`scripts/prove-edge-local.ts` passou saúde, catálogo, leitura 31 telas,401,
escrita/leitura,CAS e recibo. Remove somente o perfil sintético que cria.

O APK C3 foi testado com ADB keyevent/keycombination reais. Tab percorre controles,
setas selecionam rádio e Space marca a opção antes de Enter no botão. CDP foi
usado somente para ler foco/estado. Capturas usam exec-out screencap, nunca UI
de download. A prova TalkBack correlaciona texto, horário e utteranceId com
Speak=0 e callback=true; não contabiliza falas canceladas nem infere fala do DOM.
Foi exercitado erro, revisão, acerto, resolução, fechamento ativo/inativo e fonte.
Font_scale2 foi verificado visualmente; não se alega fala simultânea nesse trecho.
Preferências/serviços/fonte/AVD foram restaurados, adb voltou a unroot. O restart
do daemon removeu o reverse: o app conservou a cópia offline e carregou a fonte
final após restabelecer `adb reverse tcp:4417 tcp:4417`.

Chat e Work foram ensaiados separadamente pelo host real, com upload do anexo
sintético oficial, OAuth, contrato descoberto, recibos, autoria31 telas cada e
novas conversas. Os detalhes estão em `host.json`; o cliente HTTP local não foi
usado como substituto dessas provas. Depois de concluir T08, o temporário foi
removido pelo ID autorizado. A promoção e as sessões novas no conector canônico
estão descritas em `promocao-20261129.md`.

## Histórico do encerramento da sessão — candidata C6

`0af8175` corrige gravação de abas depois da limpeza/fechamento do armazenamento.
O teste real de revogação de código reproduziu `offline store is closed` em C3.
O montador agora encerra uma única vez; logout/revogação/troca de conta passam
discard, sem iniciar save enquanto removem a partição. Navegação normal e
recuperação na mesma conta mantêm a gravação. Nenhum catch foi adicionado para
ocultar a falha. W17 revisou o diff independentemente.

Passaram nove testes dev na origem4419 correta, quatro testes no build C6 e as
67 telas dos pilotos no mesmo build. A primeira prova dev apontou um harness com
redirect fixo4419 enquanto o servidor dev estava em 4420; seu log foi preservado.
O APK C6 foi instalado e percorreu código/índice/abas/fontes/atividade, teclado,
back, fonte200 e reinício offline. A tentativa nova26→27 sincronizou uma única
vez, com marca preservada. O script agora exige ausência de Runtime.exceptionThrown
na WebView; o resultado foi uma lista vazia. A fala TalkBack detalhada continua
sendo a prova C3, sem mudança dos respectivos textos/foco/renderer em C6.

Artefatos C3–C6 locais permanecem históricos. `candidata.json` agora aponta
web/APK publicados a456652 e backend fa57ff8/v10, preservando as identidades
anteriores. T08/T45/T46 foram concluídos com as provas complementares da promoção.


## Promoção final

O código está integrado em `fa57ff8`; web/APK publicados mantêm `a456652`, pois
o delta seguinte é de backend/migrações/testes. O PR17 histórico fica superado
por esse caminho, sem alegação de integração literal. As provas de formatação,
geometria e foco do percurso v3 estão em `lifecycle-built-browser.log`,
`browser-pilots-C6.json` e nas jornadas hospedadas.

As correções de disponibilidade foram cobertas por
`tests/transfer-v3.integration.test.ts` e `tests/study-rate-limit.integration.test.ts`.
O ensaio `python scripts/prove-v3-migration.py` agora inclui todos os SQL v3
e preserva linhas no clone descartável. Não o execute contra produção.
[Oito migrações, hashes e ambientes](candidata.json), [política de limite](limite-de-tentativas.md).

As evidências `evidencias/producao/` registram backup/restauração, readback do
backend, bytes do Pages e dos assets, jornada nativa do release, Chrome final,
consolidação MCP e avaliações W18–W20. Os roteiros privados só contêm fixtures
credenciadas de teste e não são necessários durante o estudo do aluno.
