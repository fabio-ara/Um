> **Registro histórico da preparação de 0.2.0.** As referências a evolução local e ausência de publicação valem para aquele momento. O funcionamento hoje publicado está no [estado atual](estado-atual.md) e no [manual](manual.md).

# Evolução local 0.2.0

Implementação no próprio Um, a partir de `f88c77efd42514cd45be800190c25a0052fba698`.
O pacote de evolução foi lido integralmente. A aplicação continua usando seu
frontend, Auth, PostgreSQL/RLS, MCP/OAuth, ingestão de fontes, fila offline e
shell Android. Não foi criado aplicativo separado. Não houve deploy ou push.

## Mudanças e compatibilidade

- Cursos integrais por perfil, agrupados por concurso/cargo; múltiplos perfis,
  questionários gerais e diagnósticos, origem explícita das respostas.
- Código de estudo sem conta, escopo verificável e revogação; transferência
  consentida para conta existente, sem mescla ou perda do histórico.
- Dois prompts versionados e ciclo de produção, releitura, achados, correção e
  publicação integral atômica; edição não substitui prematuramente a publicação.
- Índice primeiro; abas entre cursos/fontes; leitura com área rolável e controles
  estáveis; atividades opcionais, feedback posterior, revisão de erros e marcações.
- Representação segura de texto formatado, listas, tabelas, código, matemática e
  figuras com alternativa textual. Nenhum HTML/SQL do conteúdo é executado.
- Histórico e exportação pessoal abrangem os novos dados. Exportação de conteúdo
  respeita a autorização atual e a permissão de manter material offline.

As migrações `20261127230231_individual_courses.sql` e
`20261127233647_transfer_labels.sql` são aditivas e foram aplicadas somente ao
banco local. Criam tabelas de cursos, preparações, inspeções/publicações,
questionários, códigos/sessões, transferências e estudo, com RLS e índices.
Nenhuma tabela legada foi removida ou convertida. Fontes conservam proprietário,
revisões e direitos; permissões novas não tornam materiais de uso privado públicos.

O [contrato de autoria](cursos-mcp.md) descreve as novas operações. Transferência
aceita e sessão de código são operações do app; o MCP continua exigindo OAuth.
O runtime Node e o adaptador Edge compartilham os mesmos handlers.

## Demonstração curricular examinada

Foi consultado o [edital CETESB 01/2026](https://www.concursosfcc.com.br/concursos/cetes126/edital_01_2026_10_27__abertura_de_inscricao_ensino_superior_final.pdf)
e a [retificação 03/2026](https://www.concursosfcc.com.br/concursos/cetes126/edital_03_retificacao_ensino_superior_23_11_26.pdf),
disponíveis no [concurso FCC](https://www.concursosfcc.com.br/concursos/cetes126/index.html).
A retificação consultada muda o cronograma do Anexo VII, sem alterar a ementa.
PDFs foram transferidos diretamente fora da interface, extraídos e inspecionados.

Há dois percursos de **27 telas de Raciocínio Lógico**, com os sete grupos do
Anexo III relacionados a telas de desenvolvimento. Lia, perfil sintético que
retorna aos estudos, começa por agenda e exclusões; Rui, programador sintético,
começa por contratos lógicos e recorrências. Ambos são pacotes próprios completos,
sem dependência de uma base comum. A cobertura dos grupos amplos não promete
esgotar toda questão possível. Uma sequência adicional de três telas de SQL
exercita aplicação e recuperação com comparação de SELECT/FROM/WHERE/ORDER BY;
ela está explicitamente identificada como sequência parcial de Bancos de Dados.

Conferência conceitual: [OpenStax, equivalências](https://openstax.org/books/contemporary-mathematics/pages/2-5-equivalent-statements),
[argumentos](https://openstax.org/books/contemporary-mathematics/pages/2-7-logical-arguments),
[PostgreSQL, consultas](https://www.postgresql.org/docs/19/tutorial-select.html) e
[comparações/NULL](https://www.postgresql.org/docs/19/functions-comparison.html).
Os exemplos e perguntas são originais, sem copiar questões oficiais.

Os cursos foram escritos em lotes pela interface MCP local, recuperados e
relidos integralmente após conclusão. O erro proposital de porcentagem (200 em
vez de 198) gerou achado impeditivo e rejeição de publicação. A inspeção também
detectou tabela com referentes de outro exemplo e confusão entre contradição e
contraexemplo. Conteúdo e fonte foram corrigidos, relidos e reinspecionados antes
da publicação. Pareceres são de IA, examináveis, sem alegação de eficácia ou
revisão humana/independente.

Dados de acesso estão exclusivamente em `.local/contest-demo.json`; evidências
em `.local/proofs/contest/`. Abra `http://127.0.0.1:4419` e use a conta sintética
ou seu código. `fixtures/contest-lessons.ts` e `scripts/demo-contests.ts` são
insumos e roteiro da demonstração, não currículo embutido no produto. Os estágios
`prepare`, `read`, `correct`, `correct-profile`, `read` e `publish` exigem pareceres
escritos após exame em `.local/proofs/contest/inspection-*.json`; o script não
fabrica avaliação pedagógica automaticamente.

## Evidências e alcance dos aceites

| Critérios | Prova e alcance |
| --- | --- |
| P01–P03, C02–C03 | Integração: dois perfis, isolamento, remoção versionada de campo, entradas obsoletas, prompts preservados e nova versão aplicada; demonstração personalizada e segunda disciplina. |
| P04–P05 | Questionário com texto/escolha, rascunho salvo duas vezes, retomada e conflito; origens verificadas. Resposta real humana no Chat novo não foi homologada. |
| A01–A04 | Auth/DB reais: código sem conta, escopo, revogação, proibição de administração, transferência a conta com perfil existente, recibo repetido e perda do acesso anterior. UI de código/formulário exercitada em Chrome. |
| C01, C04–C08 | Edital conferido; produção em lotes/retomada; leitura integral, bloqueio por achados, correção, fonte revista e publicação; idempotência, versão antiga disponível e progresso preservado em edição editorial. |
| C09 | Integração: abandono conserva a publicação; exclusão exige revisão e preserva perfil, fonte e outro curso. Nenhuma exclusão de dados reais foi realizada. |
| U01–U08 | Chrome com dados reais locais: índice, retomada, abas entre disciplinas e fonte, rodapé estável, feedback, erro/revisão, marcações e offline. Capturas com conteúdo CETESB e SQL. |
| U09 | Teclado e fonte ampliada no Chrome; Android 15/API35 real em emulador, WebView, fonte do sistema 200%, TalkBack ativo e árvore de acessibilidade. Não certifica aparelho físico nem toda a experiência auditiva. |
| S01–S03 | RLS, escopos e origem de respostas; renderização sem HTML executável; revisões esperadas, mudança de entrada/fonte, revogação; suíte legada e Storage real preservados. |

Comandos e resultados finais estão registrados nos logs locais
`.local/evolution-tests-final.log`, `.local/evolution-courses-tests-final.log`,
`.local/evolution-final-browser.log`, `.local/evolution-edge-final.log` e
`.local/evolution-android-build.log`. Capturas são bytes nativos de Playwright/ADB,
sem download, “Salvar como” ou alteração de preferências de navegador.

Resultados: `npm run check` aprovado; suíte completa com
`UM_DEMO_PROOF=1 UM_STORAGE_PROOF=1 npm test`: **82 testes, 82 aprovados, zero
skips**. Isso inclui Auth, PostgreSQL, Storage HTTP real e preservação do legado.
A regressão Chrome inicial teve 20 cenários aprovados. Após as correções finais,
o gate focal de cursos/formulários/primeiro acesso aprovou 8 cenários, e a jornada
curricular com capturas aprovou separadamente. Um timeout de captura com disputa
de recursos gráficos foi resolvido isolando o emulador e usando composição por
software no teste de capturas; o log anterior continua preservado.
O fechamento das restrições de fontes aprovou ainda seis testes focais de
integração/catálogo e dois cenários Chrome de curso e questionário, registrados
em `.local/evolution-courses-tests-final.log` e
`.local/evolution-course-browser-final.log`. A captura curricular aprovada está
em `.local/evolution-contest-browser.log`.

Build web, preparação de 46 arquivos Edge e `deno check` aprovados, sem deploy.
`android/gradlew.bat --no-daemon -p android :app:assembleDebug` aprovado. O APK
debug foi instalado e exercitado no Android 15/API35: entrada por código, índice,
fontes, abas entre cursos, atividade, fonte a 200% (16px → 32px), TalkBack ativo
e reinício sem transporte para o backend. A captura e a geometria confirmam
rodapé estável; `.local/proofs/contest/android-runtime.json` registra a prova.

Falhas encontradas e corrigidas durante a execução: gravação de uma segunda
revisão do rascunho; primeira pergunta opcional pulada no formulário novo;
limpeza indevida da sessão de código em falha transitória de comunicação;
progresso reiniciado por mera edição de título; paginação de passagens de fonte;
leitura de fontes antes dos bloqueios de publicação para evitar esgotar o pool;
permissão offline efetiva também nas passagens e exportações históricas.
Os testes focais adicionais cobrem inspeção obsoleta, mudança de fonte, abandono,
exclusão restrita ao curso e catálogo MCP novo. Nenhuma falha material observada
nesses cenários ficou tratada como aprovação.

## Limites e pendências externas

O catálogo novo não foi implantado nem homologado no ChatGPT Chat/Work. As provas
MCP desta evolução são do protocolo local, com Auth real e chamadas efetivas, não
de conexão OAuth, anexos ou retomada no host ChatGPT novo. As provas hospedadas de
0.1.2 continuam históricas; não foram reutilizadas como aprovação de 0.2.0.

A revisão independente tentada não ficou disponível por falhas de autenticação
e acesso do provedor. Houve revisão pelo próprio agente, testes e inspeção visual;
não se declara aprovação independente. Release assinado, dispositivo físico,
distribuição e migração hospedada permanecem fora desta entrega local. A implantação
exigirá aplicar as migrações e homologar os clientes, sem reutilizar credenciais
ou dados sintéticos de desenvolvimento.
