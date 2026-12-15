# Provas e limites — repertório v2

Data: 15/12/2026. Base: `bbf2d5ba5f7b0ea3b7a451d150268835daf5cdc5`. Os ensaios usam contas, referências, histórias e cursos fictícios, com Auth/Postgres/API locais. Esta evidência não é publicação em produção nem aceite de uma pessoa.

## Executor e revisão

Coordenador: Codex nesta sessão. A rota OpenCode Go rejeitou a tentativa inicial com 403. Os workers subsequentes usaram `deepseek/deepseek-flash`, pelo provedor DeepSeek direto via opencodex, sem contexto herdado. O catálogo instalado confirma esse identificador; a [documentação oficial do DeepSeek](https://api-docs.deepseek.com/) identifica `deepseek-flash` como V4.1-Flash-1214 nesta data.

Os workers receberam somente trechos públicos e situações fictícias, sem ferramentas, arquivos pessoais, acesso ao filesystem ou execução de comandos. Não se afirma sandbox de filesystem do worker. O coordenador aplicou as alterações e executou os testes. Não houve delegação de navegador, captura ou obtenção de arquivos.

Revisões independentes verificaram âncoras Unicode, classificação de apoio nas tentativas, projeção transitiva de autorização e importação/desfazer. Foram corrigidos: dependências transitivas fora de finalidade; compartilhamento sem hash de prévia para versões escolhidas; apoio de atividade diferente contaminando a classificação; criação de referências antes da detecção de sobreposição; e retirada de histórias usadas depois da importação. Propostas que adivinhavam âncoras ou ampliavam arquitetura sem necessidade foram descartadas.

## Jornadas e evidência reproduzível

| Jornada | Instrumento e alcance |
| --- | --- |
| Primeiro toque do titular, perfil carregando com atraso, entrada pelos temas, saída e nova entrada sem retomada involuntária | `tests/repertoire-stories.browser.ts`; 390 e 1280 px, API local real |
| Frase sem título, vínculo criado na escrita, retorno à seleção, mesma história pela referência | Mesma suíte de navegador e `tests/repertoire-stories.integration.test.ts` |
| Hipótese por trecho, leitura editorial e original | Navegador e integração; texto com emoji e texto acima de 20.000 caracteres; ordem independente do original |
| Fila offline, referência e história atômicas, resposta perdida, texto acrescentado após enfileirar | Navegador e recibos conferidos no banco local |
| Importador do titular: prévia, confirmação, recibo perdido, reentrada, repetição e desfazer | Navegador com `tests/fixtures/private-repertoire-input.json`, sem conteúdo pessoal |
| Homônimos e preservação posterior ao lote | Integração; correspondência explícita, criação sem fusão, rollback de falha e retenção de edição posterior |
| Exportação, transferência, gerações de dados e isolamento | Suíte de integração existente; `account-isolation.browser.ts` e testes de reset em fixtures próprias |
| Comida e legado QFP/RG/RC | `natural-repertoire.browser.ts`, `repertoire-coherent.browser.ts`, `repertoire-history.browser.ts`, `repertoire-offline.browser.ts`; onze caminhos de temas, 200 registros consultáveis, coautoria e rascunhos anteriores |
| Geometria e comandos acessíveis | `accessibility.browser.ts`, `layout.browser.ts`, `frame.browser.ts`; formulário em 320/360/390/430/768/1440 px a 200%; inspeção visual de capturas fictícias |
| Conta, perfis, cursos, questionários, grupos e navegação | Suítes de navegador respectivas; testes usam conta real do Auth local, sem stub de autorização |
| Projeção exata e revogação | `repertoire-disclosure.integration.test.ts`: cliente MCP HTTP/OAuth local; canário privado ausente, texto da prévia idêntico, dependências transitivas e finalidade |
| Produção, revisão, estudo e adaptação individual | `scripts/prove-repertoire-courses.ts`: três edições locais; oficina, biblioteca e sem repertório; relação substantiva diferente, limites, retirada de pistas, transferência; próxima preparação com mudança de conteúdo somente após acesso autorizado às tentativas |
| Migração recuperável | `scripts/prove-natural-migration.py`: 21 migrations desde a base histórica, 113 tabelas anteriores comparadas, rollback integral, restauração física idêntica e metadados dos outros schemas preservados |
| Android | `scripts/prove-repertoire-android.ts`: APK debug instalado no emulador API 36; teclado nativo, Voltar, 200%, offline, morte de processo, reconexão e leitura de conferência |

Os artefatos integrais locais ficam em `.local/v2-proofs/` e `.local/proofs/natural-migration/`, ignorados pelo Git. Os scripts e fixtures sintéticas são versionados. Capturas foram obtidas por Playwright/ADB nativos; não houve download ou salvamento por interface de navegador.

Gate completo final: **282 testes, 280 aprovados, zero falhas, duas dispensas opcionais preexistentes** (demonstração já publicada e Storage real). Na seleção de regressão, **43 cenários distintos de navegador passaram**, incluindo oito do novo fluxo de histórias. TypeScript, build web e build Android debug aprovados. Os testes adicionais de navegador confirmaram conflito offline com comparação explícita e edição de referência de tipo extensível sem rede. O aviso de tamanho do bundle web permanece; não é falha de compilação.

## Cobertura dos critérios

Os identificadores abaixo agrupam requisitos do caderno de provas. “Coberto” significa implementação e evidência agrupada acima, não que cada frase do caderno tenha sido um teste independente.

| Critérios | Situação e limite |
| --- | --- |
| N01–N03, N05 | Entrada e intenção de navegação cobertas; retomada é explícita. Troca de conta com resposta atrasada tem teste próprio. |
| N04 | Zero/um/múltiplos perfis e acesso por código tratados por seleção/permissão; isolamento testado. Não há ensaio humano de cada combinação. |
| U01–U05 | Comandos, edição direta, formulários, variantes, rotas anteriores e prévias cobertos por código, testes de catálogo, navegador e revisão. Conteúdo e opções não foram convertidos em ícones. |
| U06–U07 | Geometria, ampliação e fluxos adjacentes testados localmente. Não certifica todo aparelho ou tecnologia assistiva. |
| C01–C05 | Vínculo, identidade, expressão local, âncora e transação offline cobertos. A aplicação não deduz equivalência entre homônimos. |
| C06, D01–D04 | Revisões, gerações, migração, recuperação, omissão versus exclusão e ciclo de vida cobertos. Nenhum reset ou descarte foi feito em dados reais. |
| M01–M05 | Contratos públicos, prévia, revogação, segregação do original e autoria paginada cobertos no servidor e no MCP local. Canal MCP hospedado não atualizado. |
| P01–P06 | Três cursos e próxima preparação demonstrados em ambiente isolado. Nenhuma alegação de aprendizagem, eficácia ou aceite humano. |
| A01 | Emulador Android real com APK debug e servidor local. Sem prova em aparelho físico. |
| A02 | **Pendente: observação de compreensão com uma pessoa.** Automação não substitui esse aceite. |
| B01–B06 | Escrita livre, texto longo, períodos incertos, procedência, tipos de referência e vínculo sem seleção implementados e ensaiados. |
| L01–L04 | Descrição livre, identidade por ID, relações dirigidas e privacidade preservadas; nenhum endereço é enviado a serviço externo nem há inferência de visita. |
| I01–I05 | Fluxo do titular e ensaio sintético concluídos. **Incorporação real pendente de sessão legítima acessível e versão hospedada compatível.** Não houve reconciliação com referências atuais da conta real. |
| X01–X02 | Categoria pessoal livre, pesquisa por categoria e preservação de tipo desconhecido; o catálogo público continua versionado. |
| P07 | Versão escolhida separada da fonte privada, sem concessão implícita; fonte alterada retira o uso derivado. |
| P08–P09 | O modelo preserva identidades, preferências e desempenho distintos. Os três cursos demonstrados usam filtragem SQL; não foi executado um curso adicional dedicado a homônimos nem um ensaio humano de recusa de analogia. Não afirmar esses dois roteiros completos como prova realizada. |

## Canais e incorporação

Código, migrations e testes foram integrados no checkout local. API e web de ensaio foram atualizadas localmente; o Android de ensaio é `com.fabioara.um.debug`. Web pública, backend hospedado, MCP hospedado e APK de distribuição não receberam esta candidata. Não houve push, deploy ou publicação de curso real.

O material pessoal foi trabalhado separadamente pelo coordenador, fora dos dois diretórios de projeto, com acesso restrito. O arquivo validado e a conferência privada não fazem parte desta documentação ou do Git. Contagens e pendência da operação real são entregues ao titular à parte. Nenhum conteúdo pessoal foi usado como fixture, enviado aos workers ou ao MCP.

## Executar as provas

Com `.env` **local** e os serviços do projeto já disponíveis:

```powershell
npm run check
npm test
node --env-file=.env node_modules/@playwright/test/cli.js test tests/repertoire-stories.browser.ts
node --env-file=.env --import tsx scripts/prove-repertoire-courses.ts
python -X utf8 scripts/prove-natural-migration.py
.\android\gradlew.bat -p android :app:assembleDebug
node --env-file=.env --import tsx scripts/prove-repertoire-android.ts
```

Os ensaios de integração recusam ambiente diferente da instância local. O script Android requer o APK debug e emulador já disponíveis; preserva a sessão e restaura ajustes temporários do teclado. As bases descartáveis da migração são identificadas em manifesto e não se confundem com a base `um`.
