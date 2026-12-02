# Evidências da consolidação

Registro de 2 de dezembro de 2026 para o pacote 2.1.0 e a versão 0.5.3. A [matriz](aceite-consolidacao.md) conserva os 94 critérios; o [relatório](consolidacao-0.5.0.md) apresenta a avaliação. Os ensaios usam dados sintéticos. Uma prova de lógica, navegador ou compilação não é apresentada como execução em outro ambiente.

## E01 — Domínio, persistência, autorização e concorrência

A suíte completa na revisão d6aa3f0 executou **157 testes: 155 aprovados, nenhum reprovado e dois condicionados**. As duas provas condicionadas (demonstração e Storage real) foram executadas separadamente com sucesso. Não se contam skips como aprovação. Depois disso, foram repetidas as famílias afetadas pelas correções; os logs privados preservam comando, revisão, ambiente e resultado.

A correção do relógio passou em quatro testes focados, incluindo a reelaboração conjunta, e em Chrome real com relógios desviados em ±120 segundos, claim atrasada, blur/focus, retomada do lease e saída para o índice. Não se atribui a um evento de foco injetado o significado de uma ação humana; o teste introduz falhas controladas e a prova hospedada abaixo confere o uso real.

A persistência foi exercitada em PostgreSQL real isolado, com autenticação de contas sintéticas, conflitos de revisão, resposta HTTP perdida e recibos. Os testes de limites da preparação usam servidor HTTP real. Há provas dedicadas de exportação própria completa, procedência, memória de várias áreas, revogação de dependências, questionário finito e tentativa de ampliação de autoridade por conteúdo de fonte.

Referências: [testes de domínio](../tests), [exportação](../tests/memory-provenance-export.integration.test.ts), [continuidade da memória](../tests/memory-study-continuity.integration.test.ts), [limites de preparação](../tests/preparation-boundaries.integration.test.ts), [reelaboração conjunta](../tests/joint-editions.integration.test.ts) e [avaliação discursiva](../tests/discourse.integration.test.ts).

Os pareceres discursivos são fixtures curadas e examinadas semanticamente pela IA coordenadora: uma resposta informal e outra formal corretas recebem os mesmos critérios; redação elegante não corrige a confusão entre WHERE e ORDER BY. Resposta parcial, ambígua ou vazia não recebe evidência inventada. O teste persiste rubrica, evidências, julgamento revisto e recalibração após mudança material. Isso não demonstra imparcialidade universal de um modelo nem revisão humana.

## E02 — Navegador real, fila e acessibilidade

Chrome real com backend local, sem substituir o aplicativo por mocks, verificou: larguras 320, 360, 390 e 480 CSS px e desktop; fonte ampliada a 200%; conteúdo curto/longo; abas repetidas, títulos longos, fontes, feedback, teclado e geometria estável. Salto de páginas não marcou intermediárias, e a última tela foi contada quando efetivamente percorrida.

Duas personas escolheram temas distintos, responderam com texto curto e longo e retomaram o banco 1.1.0. Outro percurso corrigiu apenas a segunda de três respostas após estudar, preservando as demais. A regressão de memória combinada encontrou e corrigiu perda de resposta independente na fila; 15 testes cobriram confirmação causal, recibo perdido, claim concorrente, dependência e revogação.

O [percurso F06](../tests/questionnaire-resume.browser.ts) exige reabrir o questionário pelo **cartão real da interface** depois de editar duas respostas offline. A primeira resposta HTTP do envio é perdida após o commit; a operação é reconciliada pelo recibo, sem duplicar submissão. Um teste inicial que injetava um botão foi rejeitado como evidência de navegação. O gate final executou 18 provas de questionário/fila/revogação (24,0 s) e oito de sessão/questionário por código/repertório (1 min), todas aprovadas; os três casos de questionário foram repetidos após a última correção visual (14,1 s). A correção mantém formulário/resposta confirmada disponíveis e respeita revogação e troca de sessão.

Referências: [repertório e retomada](../tests/repertoire-continuity.browser.ts), [questionário por código](../tests/course-questionnaire.browser.ts), [acessibilidade](../tests/accessibility.browser.ts), [geometria](../tests/layout.browser.ts), [grupos](../tests/study-groups.browser.ts) e [recuperação de sessão](../tests/code-session-recovery.browser.ts).

## E03 — Produção e revisão pedagógica

O escopo confirmado foi **Informática, Analista de TI — Sistemas (Q), Anexo III do concurso CETESB**. A retificação 03, de 26/11/2026, modifica o calendário de isenção/redução, sem substituir a ementa examinada. Banco de Dados não foi tratado como a disciplina autônoma inteira. As fontes estão identificadas na pesquisa e nos inventários privados da execução.

Os pilotos A e B possuem, respectivamente, 79 e 81 telas em nove assuntos. Todo o salvo foi recuperado e examinado. A revisão 5 registrou 22 impedimentos; a revisão 6 corrigiu 29 telas, reabriu todas as alteradas e conferiu a identidade e as relações das 131 restantes. Ambos foram publicados **somente no ambiente local sintético**. A contagem não demonstra aprendizagem.

O piloto C tem quatro telas de um recorte declarado, sem repertório pessoal. Foi produzido, revisto, publicado localmente e percorrido até 100%, com feedback e fontes. Um assunto de Português, com seis telas, detectou dois defeitos controlados antes da publicação; a revisão 3 corrigida foi conferida. A integração pessoal facultativa tem quatro telas e não simula edital.

Os pareceres distinguem precisão, pré-requisitos, relações, desenvolvimento, generalização, cobertura, atividades, fontes e privacidade. Hashes e recibos permitem identificar o conteúdo revisto; não recebem o papel de avaliação semântica. O [inventário dos artefatos](artefatos-consolidacao.json) registra os hashes e o local privado dos originais sintéticos para inspeção pelo responsável.

## E04 — ChatGPT, Work e integração canônica

O conector normal Um foi observado como um único registro canônico, no endpoint `https://jrfkphuhcseqmratijjr.supabase.co/functions/v1/um-api/mcp`. Runtime `UM-20261201-consolidation-v2.1`, contrato `um-course/2`, 127 tarefas descobertas. A versão do registro/plugin não foi confundida com a versão efetiva do backend.

O estudante sintético respondeu e autorizou no aplicativo. O ChatGPT web retomou a preparação em uma segunda conversa, recuperou prompts e contexto permitido, salvou fonte e quatro telas, releu a revisão exata, corrigiu uma ambiguidade, reabriu a alteração, registrou parecer e publicou. O cliente MCP do Work leu independentemente todas as quatro telas. O curso foi estudado no navegador publicado e no Android, inclusive offline.

O Chat inicial estava em Latest/Medium; sua identidade exata não foi presumida. Na retomada, a configuração visível foi GPT-6 Pro 5/5. O coordenador desta implementação é GPT-6 Astra, esforço ultra, conforme configuração do host. Workers DeepSeek V4.1 Flash (`deepseek/deepseek-flash`) atuaram em pesquisa/documentação, dados/memória, contratos/autoria, UI, atividades e revisão. As rodadas recentes de correção usaram esforço high; propostas anteriores têm esforço registrado nos manifests. Respostas vazias ou falhas do serviço não foram apresentadas como trabalho concluído.

A importação oficial de anexo não foi repetida: o instrumento rejeitou o caminho local como fora das raízes permitidas. O ciclo usou uma fonte textual original sintética. O controle não foi contornado. F48 do pacote atual exige o ciclo real, comprovado; este registro não recertifica por analogia a prova específica de anexo do pacote anterior.

## E05 — APK release, atualização e estudo

O APK público 0.5.3, assinatura existente e fonte `1addf2d11a31e735ab7dbf4a3672d95cbe8ab39d`, foi obtido diretamente por HTTP, conferido por hash e instalado sobre a versão anterior no emulador Android 15. Não é build debug nem apenas viewport móvel. A [release](https://github.com/fabio-ara/Um/releases/tag/v0.5.3) contém o arquivo e seu SHA-256.

No estudo hospedado, A tinha duas telas e B três, no mesmo bloco curricular. A web mostrou B no mesmo bloco (3/3); o Android mostrou A no mesmo bloco (1/2). O ensaio revelou que o banco estava cerca de 92 segundos à frente do dispositivo. A versão 0.5.2 corrigiu a comparação com uma âncora do relógio do banco e tempo monotônico; não aumentou o prazo de presença nem transformou evento atrasado em presença atual. A imagem [Android no mesmo bloco](evidencias-consolidacao/android-mesmo-bloco.png) é uma captura nativa do ensaio sintético.

Sem Wi-Fi/dados, após encerrar e reabrir, posição, resposta, feedback e marcação permaneceram. Ao reconectar, a interface informou zero operações aguardando confirmação ou revisão. O [questionário corrigido](evidencias-consolidacao/android-questionario-offline.png) também foi exercitado no APK final: envio online, correção de dois campos offline, saída e reabertura pelo cartão real, encerramento/reabertura offline, reconexão e três versões efetivas sem duplicação. A primeira versão havia sido enviada no APK anterior, comprovando continuidade após atualização. Depois da remoção dos objetos sintéticos, os códigos foram rejeitados com mensagem acionável; [captura de revogação](evidencias-consolidacao/android-acesso-revogado.png).

TalkBack foi ativado e sua árvore/foco inspecionados nos ensaios Android. Não houve participante humano avaliando a locução, aparelho físico ou comprovação de todos os leitores assistivos. Fonte 200% foi comprovada; zoom real do navegador não foi certificado quando o instrumento não alterou as métricas. Essas provas não são intercambiáveis.

## E06 — Migração, preservação e exclusão delimitada

Antes de mudar produção, foi feita cópia privada e restauração isolada. O ensaio examinou 147 tabelas, incluindo 95 compartilhadas e 25.945 linhas, com metadados preservados. Em produção, as diferenças dos quatro conjuntos de autenticação/atividade esperadas durante os testes foram distinguidas de alterações indevidas; os demais fingerprints compartilhados e versões dos outros serviços foram conferidos.

O bundle `um_consolidation_050` aplica 34 migrações. As correções posteriores não exigiram nova migração. O reset de 29/11 não foi repetido; respostas e cursos posteriores ao corte foram preservados. Um ensaio isolado repetiu uma intenção antiga depois de criar dados novos e comprovou que esses dados não entram na exclusão.

Os ciclos hospedados foram feitos no backend canônico, com perfis sintéticos segregados por manifesto; isso **não é um banco de produção separado**. Ao terminar, foram removidos somente os objetos desses manifestos, incluindo cursos, respostas, códigos, grupo, currículo de fixture e arquivos. As assinaturas dos dados reais permaneceram idênticas. Nenhuma conta Auth foi removida. A web invalidou os quatro stores de cache do código revogado; o Android voltou à entrada. Recibos e registros mínimos de exclusão permanecem para impedir replay e restauração involuntária.

## E07 — Bibliografia e documentação pública

A consulta integra a pesquisa do pacote e a do AraLearn, lido sem modificá-lo na revisão `1c6c1c9`. A [revisão](revisao-de-literatura.md), as [49 referências legíveis](referencias.md), o [BibTeX](referencias.bib) e a [rastreabilidade](rastreabilidade-pedagogica.md) distinguem resultado científico, decisão de desenho, hipótese e observação do Um. As chaves BibTeX e âncoras foram conferidas nos dois sentidos.

Os guias foram comparados com as jornadas E02/E04/E05: estudante sem ChatGPT por código; estudante que solicita preparação; autor que retoma pelo MCP; consulta de respostas; edições; revisão; fontes e estudo conjunto. O manual exige atualização conjunta de implementação e documentação. Os links locais e os documentos públicos em GitHub foram conferidos depois da publicação.

## E08 — Publicação e limites da verificação

A web foi publicada pelo workflow manual Pages, usando o SHA revisado em main. O backend foi publicado por deploy efetivo da Edge Function; preparar arquivos ou fazer push não foi contado como publicação. O código recuperado do backend foi comparado com os arquivos preparados. A identidade servida e o script realmente carregado após atualização do Service Worker foram conferidos separadamente.

A varredura final examinou artefatos públicos, código versionado, log de CI e os bytes do APK, procurando valores privados conhecidos, canários e padrões de chave. Não houve ocorrência desses valores. A prova não permite afirmar que todos os logs internos de fornecedores foram inspecionados.

O responsável e o contato informados pelo titular estão em [governança](governanca-operacional.md). Limites de fornecedores, transferências internacionais, oferta a menores e cópias externas foram registrados sem inventar contratos ou garantir conformidade jurídica. A avaliação de familiaridade, utilidade e aprendizagem depende do uso real do estudante.
