> **Referência de verificação técnica.** As capacidades atuais e suas condições de uso estão no [estado atual](estado-atual.md); o percurso do estudante está no [manual](manual.md).

# Validação e entrega

## Correção da leitura do repertório — 0.9.2

O [relatório corrente](repertorio-legivel-0.9.2.md) distingue provas locais, restauração restrita, UI servida, cliente hospedado e APK assinado. O recorte focal executa os testes abaixo; a regressão e os gates concluídos estão discriminados no relatório: 260 testes de domínio/integração, 130 casos de navegador, CI exato, preservação real, MCP hospedado e APK público instalado. A fixture opcional dos 67 slides históricos está ausente e não foi contada como aprovação.

```sh
node --env-file=.env --import tsx --test tests/repertoire-presentation.test.ts tests/repertoire-reading.integration.test.ts
node --env-file=.env node_modules/@playwright/test/cli.js test tests/repertoire-readable.browser.ts tests/natural-repertoire.browser.ts --workers=1
python scripts/prove-natural-migration.py
```

As fixtures são sintéticas. O snapshot real fica exclusivamente no repositório privado; a restauração usa banco isolado e confere hashes sem publicar conteúdo pessoal. Nenhum desses comandos autoriza reset de produção.

## Repertório concreto — 0.8.0 e correção 0.8.1

O [relatório da entrega](repertorio-concreto-0.8.0.md) e a [matriz de 41 casos](repertorio-concreto-aceite.md) identificam resultados locais, hospedados e no APK assinado. A 0.8.1 corrige a recuperação da lista após falha de consulta; dois cenários injetam a falha e verificam que referências de outro tema não permanecem sob o título novo. Os 18 cenários do Chrome passaram. O backend 0.8.0/v22 permanece compatível.

O banco versionado possui 33 coleções em dez temas, com coleção livre. A matriz desta alteração tem 41 critérios; os resultados são registrados por camada, sem tratar arquivos de casos como testes executados. Os comandos focais usam o banco local isolado e não autorizam reset de produção:

```sh
node --env-file=.env --import tsx --test tests/concrete-bank.test.ts tests/concrete-repertoire.integration.test.ts tests/guided-repertoire.integration.test.ts
node --env-file=.env node_modules/@playwright/test/cli.js test tests/concrete-repertoire.browser.ts
python scripts/document-concrete-bank.py --check
python scripts/prove-concrete-migration.py
```

O ensaio físico compara registros e permissões antes/depois da migração e depois de restaurar o backup sintético. Os testes de navegador cobrem todos os tipos de campos, os dez temas, lista plural, busca e paginação, retomada, privacidade e fila imutável. A autoria real no ChatGPT, os três blocos focais, o APK assinado instalado e a atualização hospedada são provas separadas. Nenhum desses ensaios demonstra aprovação humana ou eficácia de memorização.

O workflow `Validate Um` verifica contratos, testes determinísticos, build web e
compilação Android debug. Usa Actions fixadas por SHA, token somente de leitura e
nenhuma credencial de produção. Push de trabalho não publica site, backend ou APK.
Uma compilação debug não comprova assinatura de release nem comportamento Android.

Integração, Storage, navegador, preservação e cliente real têm provas separadas.
No ambiente local descartável documentado em `backend.md`, selecione primeiro a
família alterada. Exemplos:

```sh
npx tsx --env-file-if-exists=.env --test tests/parameters.integration.test.ts
npx tsx --env-file-if-exists=.env node_modules/@playwright/test/cli.js test tests/reader-update.browser.ts tests/update-races.browser.ts
```

## Gate local da consolidação

A revisão de simplicidade de 5/12/2026 acrescenta os recortes abaixo. A matriz de aceite continua exigindo também conteúdo integral A/B/C, cliente ChatGPT real, APK release instalado e conferência da publicação; os comandos não certificam essas camadas.

```sh
node --env-file=.env --import tsx --test tests/memory-noop.integration.test.ts tests/individual-references.integration.test.ts tests/reset-campaign.integration.test.ts
node --env-file=.env node_modules/@playwright/test/cli.js test tests/simplicity.browser.ts tests/reset-sync.browser.ts tests/frame.browser.ts tests/layout.browser.ts tests/navigation.browser.ts --workers=1
```

O ensaio de limpeza congela alvos sintéticos e prova preservação de mudanças posteriores, cascatas, escrita concorrente, repetição idempotente e reaplicação do registro de exclusões após restaurar um backup antigo. A desconexão do executor antes do commit desfaz a manutenção e permite retomar o mesmo manifesto. A prova de navegador conserva um rascunho offline posterior ao corte para consulta e descarte explícito, impede seu reenvio automático e verifica que outra partição não é apagada. Horário do cliente não concede autorização no servidor. A falha 429 injetada na prova do rodapé verifica a recuperação da interface; ela é identificada como injeção, distinta de prova hospedada.

No ambiente local descartável, execute os comandos a partir da raiz do repositório.
Os comandos abaixo são os gates atuais para a consolidação; não substituem a
verificação de uma candidata publicada.

Contratos e build:

```sh
npm run check
npm test
npm run build
```

Integração direcionada a fontes pessoais, consentimento, preparação, discurso e
estudo conjunto:

```sh
npx tsx --env-file-if-exists=.env --test tests/personal-sources.integration.test.ts tests/course-consent.integration.test.ts tests/preparations.integration.test.ts tests/discourse.integration.test.ts tests/study-groups.integration.test.ts
```

Navegador e recuperação local:

```sh
npx tsx --env-file-if-exists=.env node_modules/@playwright/test/cli.js test tests/repertoire-offline.browser.ts tests/study-groups.browser.ts
```

Ensaio de restauração e repetição da exclusão:

```sh
npx tsx --env-file-if-exists=.env scripts/prove-erasure-restore.ts
```

O ensaio de restauração usa dados sintéticos, PostgreSQL e Docker locais e exige
`MIGRATION_DATABASE_URL` no ambiente privado. Seus artefatos são provas locais e
privadas; não devem ser publicados.

Uma execução local aprovada não prova funcionamento no ChatGPT, no Work, no APK
assinado ou em produção. A promoção continua exigindo as verificações e
evidências específicas de cada canal.

O gate final registra SHA/árvore limpa, revisão independente resolvida, comandos,
ambiente, resultados e limitações. A integração completa usa `npm test`; as provas
de demonstração e Storage exigem `UM_DEMO_PROOF=1` e `UM_STORAGE_PROOF=1`, com seus
serviços e dados sintéticos preparados. Skips não certificam esses critérios.
O Chrome usa o backend real local, e `scripts/prove-offline-local.ts` confere o
shell de produção, Service Worker e IndexedDB em processos distintos.

Publicar requer a mesma candidata em `UM_CANDIDATE_SHA`, backup/restauração e
ensaio aditivo, verificação dos acessos anteriores, backend HTTPS e configuração
pública correspondente. `stage-edge.ts --release` e a tarefa Android release
recusam árvore suja ou SHA diferente. A assinatura deve ser própria do Um.
Somente depois dessas condições são executados deploy, Pages e release.

Após a promoção, conferir bytes/revisão servidos, isolamento e direitos no host,
ChatGPT Web com anexo real e APK assinado instalado. OAuth/HTTP local, SDK,
inspeção automática de acessibilidade e debug não substituem essas provas.
Uma edição material retorna à estabilização e invalida somente a evidência afetada.

O workflow `Publish reviewed Um candidate` é exclusivamente manual. Depois dos
gates, integre a candidata em `main` sem trocar seus bytes; confira o SHA resultante
e a correspondência da árvore. Configure Pages com origem GitHub Actions e a
variável pública `UM_API_ORIGIN` com o backend HTTPS já verificado. O dispatch recebe
o SHA completo e recusa qualquer diferença em `main`. `build-identity.json` permite
conferir a revisão e o endpoint servidos, também presentes no shell Android.
Não despache esse workflow enquanto houver revisão ou prova obrigatória pendente.

Android usa Java 17 e SDK 36. `android/gradlew :app:assembleDebug` gera somente o
aplicativo isolado `com.fabioara.um.debug`. Para release, além de candidata limpa e
`VITE_API_ORIGIN` HTTPS, forneça por ambiente privado `UM_ANDROID_KEYSTORE_PATH`,
`UM_ANDROID_KEYSTORE_PASSWORD`, `UM_ANDROID_KEY_ALIAS` e `UM_ANDROID_KEY_PASSWORD`.
Use `:app:assembleRelease`, confira a assinatura com `apksigner verify --print-certs`
e instale o APK resultante para a prova real. A tarefa refaz o gate mesmo com cache
Gradle. Nunca reutilize a chave de outro produto nem publique chaves/senhas no Git.

## Fechamento de concursos e simplicidade 0.6.0

A [matriz desta entrega](aceite-concursos-simplicidade.md) registra 78 casos e o [relatório](concursos-simplicidade-0.6.0.md) identifica cada componente publicado. A versão web/APK permaneceu em `b2b5242`; o portão de direitos de fontes foi corrigido no backend `7221014`, e a resolução estrita de chave composta do manifesto foi integrada em `d6627c4`. Mudanças posteriores só de documentação não exigem reconstruir bytes já examinados.

O contrato de fontes foi testado com destinatário por código, fonte privada do autor e código criado depois da publicação. O servidor verifica direitos ao concluir a produção e ao publicar; o acesso continua sendo verificado na leitura. No reset, a resolução de uma chave antiga incompleta exige identidade única e fingerprint completo do objeto congelado. Uma versão concorrente de outra hash protege a árvore; não se amplia o manifesto. Os sete testes do recorte final passaram, incluindo rollback por desconexão e reaplicação do ledger externo após restauração isolada.

O ciclo ChatGPT real incluiu respostas sintéticas na interface, contexto autorizado, produção, releitura integral, correção de fontes, nova publicação, estudo web, APK offline e retomada em outra conversa. Uma tentativa de importação direta do PDF foi bloqueada pelo host; foram usados trechos textuais com fontes recuperáveis. Isso não certifica importação oficial de anexo nesta rodada. As três disciplinas completas A/B/C foram produzidas e revisadas no ambiente isolado; o ensaio hospedado de dez telas é focal e não substitui os cursos completos.

A limpeza do servidor foi concluída uma vez. O descarte do backup temporário local foi rejeitado antes da execução pelo controle automático; TO13 e o fechamento dependente TO22 permanecem bloqueados. O recibo concluído do servidor não deve ser repetido para resolver uma pendência local de descarte.

## Histórico — fechamento da consolidação 2.1.0

A [matriz daquela consolidação](aceite-consolidacao.md) e o [registro de evidências](evidencias-consolidacao.md) delimitam o gate desta entrega. F48 foi executado no Chat real e conferido separadamente no Work. A prova específica de importação de anexo prevista no gate anterior não foi repetida por restrição de caminhos do host; não se usa a fonte textual para certificar essa importação. As evidências anteriores só são reutilizadas quando a mudança não invalida o risco examinado.

As regressões finais incluem `tests/questionnaire-resume.browser.ts`, `tests/code-session-recovery.browser.ts`, `tests/study-groups.browser.ts` e `tests/offline.browser.ts`. Um teste de questionário antigo esperava acesso do administrador ao rascunho/resposta privada do estudante. Ele foi atualizado para exigir a negativa de acesso, conservando a verificação da persistência sintética e da retomada pela interface do respondente. Nenhuma política foi removida para fazer o teste passar.

## Repertório guiado — 7/12/2026

O [contrato aditivo](repertorio-guiado-contrato.md) especifica as instâncias, os snapshots de pergunta, o histórico, a fila existente e a fronteira app/MCP. Não substitui os gates de revisão exata nem certifica publicação.

A [matriz focal](repertorio-guiado-aceite.md) registra 42 casos aprovados no alcance descrito. O [relatório 0.7.1](repertorio-guiado-0.7.1.md) reúne web carregada, APK release instalado, preservação, revisão independente e autoria real no ChatGPT, retomada em outra conversa. A correção HOST-REVIEW-02 foi reproduzida e retestada no leitor publicado, inclusive offline no APK. A limpeza removeu somente a conta sintética e sua conexão temporária. O APK público foi obtido por HTTP e seu hash comparado ao artefato instalado; não houve download pela interface.
