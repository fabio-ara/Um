# Mudanças, compatibilidade e reprodução

Base local preservada: `346028340bc4657965f5f195761159c902820b6b` (0.2.0).
Branch da evolução: `feat/rigor-v3`. O código útil vindo do PR17 já estava nessa
base; a evolução substitui as decisões incompatíveis com o pacote v3 sem criar
outro aplicativo. O módulo de cursos usa o mesmo app, banco, Auth, Storage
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
serviços assistivos e confere escrita offline após reinício. Release assinado e
dispositivo físico não foram certificados.

O runtime não depende dos modelos da execução. O relatório distingue a candidata,
as publicações no banco de teste, os artefatos construídos e os canais ainda sem
homologação. Produção e outros produtos não foram alterados.


## Verificação dos bytes finais

C1 `995edd5db14f3be8fa52c2288e2c9c0f2341789c` é o commit do código e dos builds
0.3.0. O commit posterior acrescenta somente evidências, documentação e duas
provas de aceitação em `tests/built-account.browser.ts`, além de
`scripts/prove-edge-local.ts`; não muda a aplicação. A identificação e os hashes
estão em `candidata.json`. O ZIP Edge inclui o `deno.lock` após resolução real das
dependências durante o teste HTTP de Deno.

O gate integrado final passou 99/99, sem skips. A suíte Chrome em desenvolvimento
passou 39/39. No build final, 11 jornadas passaram e duas provas antigas falharam
porque importam módulos `/src` exclusivos de Vite dev. Esse resultado foi mantido
em `evidencias/browser-built-candidate.log`, sem alegar verde. As provas antigas
continuam intactas. Duas provas equivalentes adicionais passaram no build com
links reais do Auth, UI e IndexedDB direto, sem imports de fontes. Uma preserva
registro local ao recuperar conta; a outra conserva uma operação pendente após
reload e confere o único efeito no backend.

Para repetir esse recorte, servir o `dist` com
`node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4419 --strictPort`
e executar
`node --env-file=.env node_modules/@playwright/test/cli.js test tests/built-account.browser.ts`.
O servidor de desenvolvimento e o preview não devem ocupar a mesma porta.
Os testes antigos de importação de fontes continuam destinados ao servidor dev.

O staging Edge foi exercitado com `UM_EDGE_PORT=4424` e `API_ORIGIN=http://127.0.0.1:4424`;
iniciar Deno com `.env`, permissões `--allow-env --allow-net --allow-read --allow-sys`,
config `.local/edge/um-api/deno.json` e entrypoint `.local/edge/um-api/index.ts`.
Depois, executar `npx tsx scripts/prove-edge-local.ts`. A origem explícita é
necessária ao controle de host; a primeira tentativa com origem4417 foi recusada
com 403, corretamente, sem enfraquecer o controle. A prova nova usa apenas os
endereços locais fixos e remove somente o perfil sintético que ela própria criou.

O Android final foi instalado novamente do APK C1 limpo. A captura visual foi
examinada, assim como teclado, fonte200 e retomada offline; TalkBack estava ativo,
mas o áudio não foi examinado. No JSON, `bookmarkPreserved` armazena o estado da
marca após a ação (inclusive `false` para desmarcada); a preservação desse estado
é assertada antes de emitir o resultado. Essa nomenclatura do registro não deve
ser interpretada como falha ou como prova auditiva.
