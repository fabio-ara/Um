# Repertório guiado — publicação 0.7.0

**Registro histórico anterior à autorização do host.** A autoria foi concluída e a correção do leitor publicada em [0.7.1](repertorio-guiado-0.7.1.md). As pendências descritas abaixo retratam aquele momento; consulte o relatório atual para o encerramento.

Registro de 7/12/2026. **Implementado, revisto, testado e publicado na web, no backend e como APK assinado.** A homologação integral permanece bloqueada pela confirmação de segurança solicitada pelo host ChatGPT durante a autoria sintética. O aplicativo publicado pode ser utilizado; a pendência não é indisponibilidade do DeepSeek nem falta de deploy.

## 1. Resultado para o estudante

O repertório passa a começar por cartões de temas. Um cartão abre uma sessão curta, com uma pergunta por vez, alternativas sem seleção inicial e texto livre facultativo. Abrir Música, Cozinha ou Pessoas e experiências não declara um gosto nem compartilha uma resposta.

O começo contém até cinco perguntas. Depois, a pessoa pode concluir, acrescentar uma relação concreta que recorda ou escolher um aprofundamento. Ela pode usar um apelido, uma descrição parcial, registrar incerteza ou pular. As perguntas não classificam inteligência, personalidade ou domínio do conteúdo.

O rascunho fica no aparelho; a resposta confirmada só muda mediante confirmação. Sem rede, a interface informa que aguarda sincronização. Busca, consulta, edição e privacidade ficam fora da primeira pergunta. Referências de mesmo nome continuam distintas. A autorização para autoria continua separada da resposta e da preferência por um exemplo.

Na versão publicada, a entrada é **Conta → Meu repertório e privacidade**, ou **Meu repertório (opcional)** na preparação da disciplina. O [guia de repertório](repertorio-guiado.md) explica confirmar, pausar, retomar e controlar o uso. Os controles foram conferidos no [site público](https://fabio-ara.github.io/Um/) e no APK release instalado.

## 2. Identidade e preservação

| Componente | Estado observado |
| --- | --- |
| Base local e remota inicial | `9f429d358e00006d9f749cdbb72af0f975f0c41c`, sem alterações iniciais. |
| Web e APK publicados | 0.7.0, Android código 18; fonte `4c4ef6753baa61a78ba501f2bb62292af8ae44ad`, árvore limpa no build. [PR31](https://github.com/fabio-ara/Um/pull/31) e [correção PR32](https://github.com/fabio-ara/Um/pull/32) integrados. |
| Web pública carregada | `4c4ef6753baa61a78ba501f2bb62292af8ae44ad`, asset `index-B4tZXeJH.js`; identidade servida e sessão real do Chrome conferidas. [Pages](https://github.com/fabio-ara/Um/actions/runs/47864247105). |
| APK release | 0.7.0, código 18, 4.084.905 bytes. SHA-256 `4a72466c0722b20354240a676627e78190a2357e7d1b095f12596850429c7316`. [Distribuição](https://github.com/fabio-ara/Um/releases/tag/v0.7.0). |
| Certificado release existente | SHA-256 `c8006ea50cd05f74af7fffae44259767f49f132fc8be151fa034c48b22999b0e`. Nenhuma chave substituta. |
| Backend publicado | `um-api` v21, 0.7.0, fonte `e92afca38ae2f3425e67df32dc76baf31ee2cdb5`. O delta posterior corrige clientes, sem novo deploy de backend. |
| Banco de perguntas | `UM-REPERTORIO-GUIADO-20261207`, versão 1, 129 perguntas, dez temas. |
| Migrações | `20261207132657_guided_repertoire.sql`, `20261207133603_guided_reference_privacy.sql` e `20261207153108_guided_identity_guard.sql`, ensaiadas localmente e aplicadas no projeto existente. Ledgers remotos: `20261207154036`, `20261207154046`, `20261207154056`. |
| Prompts | Pedagógico/editorial, templates 8, preservados integralmente; snapshots atuais escolhidos e conferidos nos dois blocos. |

As respostas guiadas reutilizam memória, autorização, recibos, retirada de derivados e fila existentes. O novo identificador de referência não depende de nome nem de posição. QFP antigo mantém seus valores e sua versão; a consulta antiga permanece disponível. O [contrato](repertorio-guiado-contrato.md) descreve as fronteiras de acesso e a compatibilidade.

**Reset pessoal: não autorizado e não executado nesta revisão.** Não houve leitura de respostas reais para fixtures, edição de cursos reais, alteração de identidades de autenticação preexistentes, criação de MCP duplicado ou descarte do backup histórico bloqueado. Os dois blocos personalizados ficaram no ambiente local. A prova hospedada usa uma conta sintética própria, identificada por manifesto, sem dados no perfil do titular. O conector continua único; foi acrescentada uma conexão temporária de conta sintética ao mesmo registro, preservando a conexão principal.

O ensaio físico de migração comparou 111 tabelas anteriores, permissões e estruturas de uma base local reconstruída pelas migrações existentes, preservou registros QFP sintéticos e um esquema alheio de controle, e restaurou um dump sintético. Muitas tabelas estavam vazias; isso não é prova de uma migração de todos os dados reais. Uma prova de execução separada conservou curso publicado, progresso e grant durante no-op e retirou apenas o derivado pertinente após mudança real.

Na migração hospedada, contagens e hashes das linhas de 74 tabelas existentes permaneceram iguais, normalizando apenas as colunas novas de memória. As duas tabelas novas têm RLS e não concedem leitura ao papel anônimo. As outras quatro Edge Functions mantiveram suas versões. Os prompts 8 foram recuperados integralmente e conferidos. Tentativas de dump remoto falharam por autenticação PostgreSQL: não são apresentadas como backup. As definições anteriores das duas funções substituídas foram obtidas pelo conector autorizado, restauradas em base isolada e comparadas; o delta é aditivo e não apaga registros. O dump/restauro completo disponível é o do ensaio sintético local.

## 3. Verificação realizada

A [matriz focal](repertorio-guiado-aceite.md) relaciona os 42 casos às observações e aos testes. Logs, recibos, snapshots e hashes recuperáveis ficam na execução privada `UM-REPERTORIO-GUIADO-20261207-01`; não contêm respostas do titular. Não se somam testes sobrepostos como se fossem casos independentes.

- Verificação estrutural do pacote: 129 perguntas, dez temas, seis percursos, 32 regras e 42 casos; não equivale a teste do app.
- Domínio e fronteira HTTP: 79 testes aprovados no CI final, sem falha ou skip; identidade e catálogo MCP também foram conferidos focalmente. TypeScript e build web também passaram.
- Persistência guiada: sete integrações sobre instâncias, tipos, no-op, histórico, autorização, correção, exclusão, transições, identidade legada, colisão entre contas e preservação de edição/progresso.
- Navegador Chrome real: 12 testes guiados, além das regressões pertinentes de repertório antigo e dos seis casos de recuperação de sessão por código. Abrangem rascunho, foco, três temas, 150 referências, conflito, quota local, sessão expirada, rede inacessível, recibo perdido e exclusão remota.
- Geometria: 320, 360, 390, 430 e 1440 CSS px, fonte 200%, controles de pelo menos 44 × 44 CSS px, foco e rolagem. Inspeção visual por capturas nativas do instrumento, além das asserções de geometria.
- Android: debug exercitado no ambiente local; depois, **release assinado** instalado por atualização sobre a versão anterior no emulador Android 15/API35, preservando a conta sintética, respostas e rascunho. Foram testados confirmação sem rede, fechamento/reabertura, reconexão, mensagem de recibo, leitor, abas duplicadas, paginação confirmada, atividades, fontes e progresso. Não é aparelho físico nem avaliação humana de TalkBack.
- MCP: cliente HTTP real com OAuth PKCE e ciclo autoral completo local. No **ChatGPT real**, o mesmo conector canônico descobriu `guided_bank`, recuperou o perfil sintético, criou preparação, consultou quatro respostas explicitamente autorizadas e leu os prompts 8 completos. A atualização da preparação para pronta foi interrompida pelo controle de segurança do host. Não foi reexecutada por outro transporte nem contornada; o ciclo autoral completo desta versão no ChatGPT permanece pendente.
- Publicação: CI, merge, Pages, identidade HTTP servida, asset realmente carregado e APK instalado foram conferidos separadamente. A aba antiga permaneceu com o shell anterior; sair e reabrir ativou o novo Service Worker, preservando a sessão e sem limpar a origem inteira.

O roteamento usa condições estáticas e respostas explícitas. Nenhuma chamada a modelo é necessária para abrir a próxima pergunta. Os testes de banco incompatível exercitam reconciliação de uma intenção com versão divergente; não afirmam uma atualização real para uma segunda versão editorial ainda inexistente.

Os testes antigos que esperavam gravação de rascunho como substituição da resposta foram adaptados ao contrato novo: digitação e saída preservam a confirmação, o grant e o curso; confirmação continua sujeita a revisão/época. Não foram removidos testes nem desativadas asserções para esconder falhas.

### Falhas encontradas e corrigidas

A interação revelou avanço desabilitado após salvar, retorno incorreto após concluir, busca que bloqueava sua própria fila, reaproveitamento indevido de variante, mensagem de pendência apagada na próxima pergunta e tentativa de rede que impedia criar uma referência local. Os recortes afetados foram corrigidos e retestados. Uma consulta de 150 referências repetia a verificação de acesso por pares de linhas; materializar os rótulos autorizados reduziu a medição local de aproximadamente 12,24 s para 247 ms, sem retirar RLS.

A descoberta MCP mostrou identidade 0.6.0 apesar do incremento do aplicativo. A configuração foi corrigida para 0.7.0 e ganhou regressão de identidade. Isso não altera retroativamente a evidência anterior: o registro da descoberta final identifica a versão efetivamente observada.

A revisão independente apontou três correções pertinentes: impedir no banco a reclassificação de uma resposta legada como guiada por `UPDATE`; retornar conflito controlado quando um identificador já pertence a outra referência; e rejeitar rotas de aprofundamento com perguntas de outro tema. Foram corrigidas e retestadas. A primeira falha foi reproduzida antes da correção. Sugestões que contrariavam os contratos completos foram recusadas com justificativa, incluindo a retirada de registros de exclusão que protegem contra a restauração de respostas antigas.

A prova release encontrou `HOST-SYNC-01`: a resposta já estava no servidor e a fila vazia, mas a mensagem ainda dizia que aguardava sincronização. A correção relê a fila após a reconciliação e notifica somente o perfil sincronizado. Dois testes reproduziram o defeito antes da alteração; os cenários de reconexão automática e manual passaram depois, junto com conflito, falha de gravação local, versão incompatível e exclusão remota. O teste de quota passou a aguardar a confirmação da falha injetada antes de removê-la, mantendo suas assertivas. DeepSeek revisou a correção. No APK final, uma nova resposta offline chegou uma única vez ao servidor e a mensagem mostrou **Respostas sincronizadas**.

## 4. Prova autoral focal

Foram preparados **dois blocos de sete telas**, sobre dados, informação, processamento, entrada, saída e armazenamento. São recortes de Informática, não cursos da disciplina inteira. O recorte foi conferido no edital CETESB 01/2026, Anexo III, para Analista de Tecnologia da Informação — Sistemas, código Q, e na retificação 03. Os dois PDFs oficiais foram reconferidos por hash; não se declarou que essa consulta isolada comprova a inexistência de retificação posterior.

| Perfil fictício | Declaração e relação utilizadas | Explicação e limite |
| --- | --- | --- |
| Música | Playlist para trajetos, consulta de durações, escolha e ordenação. | Selecionar faixas que cabem no tempo; distinguir registros, soma e conclusão; generalizar para consulta de inscrições. Nomes e durações das faixas foram apresentados como hipotéticos. |
| Cozinha | Descrição sem nome formal de um pão; misturar, amassar e assar. | Distinguir transformar a massa de operar sobre registros de ingredientes; calcular quantidades para outra produção; generalizar para estoque de cadernos. Nenhuma técnica culinária foi atribuída à pessoa além do relato. |

O estudante fictício respondeu pelos controles do Um: Chrome DevTools MCP no primeiro caso e controles nativos do Android no segundo. Preparações e permissões foram selecionadas na interface. Só quatro respostas autorizadas de cada referência chegaram ao contexto autoral. A entrada do tema, a preferência e uma referência adicional privada não foram incorporadas automaticamente.

O cliente MCP recuperou contexto, prompts, fontes e todo o conteúdo salvo. O coordenador leu as 14 telas, os gabaritos e todos os retornos. Na aplicação de Música, a primeira questão repetia uma operação já exemplificada. O achado impeditivo foi registrado; a publicação foi recusada. A correção passou a exigir duas condições sobre quatro inscrições, com um caso no limite da data. O conteúdo alterado foi reaberto, revisto na revisão exata e só então publicado localmente. A revisão final é 3 para Música e 2 para Cozinha.

Ambos os blocos foram encontrados pela navegação Concursos → concurso/cargo → Informática → edição → índice. Todas as telas foram percorridas, as quatro atividades respondidas e os retornos conferidos. Os dois índices mostraram 100%. Na recuperação, título, árvore acessível e fontes não anteciparam a solução antes da tentativa. Isso prova operação e consistência do ensaio, não aprendizagem, satisfação ou familiaridade de uma pessoa real.

## 5. Documentação e fontes

Foram evoluídos o [manual](manual.md), [primeiros passos](primeiros-passos.md), [perfis e questionários](perfis-questionarios.md), [preparação de cursos](preparar-cursos.md), [pedagogia da compreensão](pedagogia-compreensao.md), [dados](dados.md), [estado atual](estado-atual.md), [autoria/MCP](cursos-mcp.md), arquitetura, backend e validação. O [guia novo](repertorio-guiado.md) e seu [contrato](repertorio-guiado-contrato.md) descrevem os controles publicados. As evidências distinguem preparação local, ambiente hospedado e a pendência específica do host.

A [revisão de literatura](revisao-de-literatura.md), a [bibliografia legível](referencias.md), o [BibTeX](referencias.bib) e a [rastreabilidade](rastreabilidade-pedagogica.md) incorporam a base consultada do AraLearn e as fontes pertinentes do pacote. GOV.UK, W3C, Pew e CDC foram consultados em suas páginas primárias. Uzer/Brown e Garry et al. tiveram somente resumos/metadados acessíveis, limite explicitado na documentação. Não foi inventada leitura integral de artigos por assinatura.

Perguntas curtas, pistas facultativas e ausência de quotas são decisões de desenho fundamentadas, não demonstrações de eficácia. Recuperação de lembranças, facilidade de responder e aprendizagem com personalização ainda dependem de observação de usuários. A documentação deve acompanhar cada mudança da implementação e a identidade efetivamente publicada.

## 6. Minha avaliação geral

“Boa base” abaixo se refere ao alcance técnico e editorial desta revisão, sustentado pelos ensaios descritos. Não equivale a satisfação do titular, eficácia de memorização, revisão humana ou homologação integral. A pendência do percurso ChatGPT impede concluir as dimensões que dependem desse ciclo; não há média para compensá-la.

| Área desta revisão | Avaliação | Evidência e limite |
| --- | --- | --- |
| Facilidade de responder e navegação no celular | Boa base | Uma pergunta, etapas facultativas, pausa, foco, geometrias, Chrome e Android instalado; sem estudo humano de usabilidade. |
| Banco amplo e perguntas pertinentes | Boa base | 129 perguntas e rotas lidas, validadas e revisadas independentemente; sem entrevista cognitiva humana. |
| Persistência, migração e offline | Boa base | PostgreSQL real, no-op, conflitos, restauração sintética, migração hospedada e atualização release com fila reconciliada. Limite do backup remoto explicitado. |
| Significado declarado e privacidade | Boa base | Estados distintos, versões exatas, autorização por finalidade e retirada de derivados; não é certificação jurídica. |
| Personalização real de conceitos de concurso | Parcial | Dois blocos contrastantes completos, revisados e estudados; percurso completo pelo host da versão nova ainda bloqueado. |
| Documentação e versão publicada | Boa base | Guias, bibliografia, contratos e identidades reconciliados; web e APK publicados. A documentação declara o bloqueio restante. |

Correspondência com as doze dimensões históricas, sem reabrir a campanha anterior:

| Dimensão | Avaliação nesta revisão | Alcance e limite |
| --- | --- | --- |
| D01 Base e compatibilidade | Boa base | Migração/restauração isoladas, preservação hospedada, RLS e atualização compatível. |
| D02 Simplicidade | Boa base | Repertório guiado testado no celular e desktop; nenhuma resposta obrigatória ou avaliação humana inventada. |
| D03 Navegação e geometria | Boa base | Retorno, foco, fonte ampliada, larguras estreitas, índice, abas e leitor nos percursos exercitados. |
| D04 Renderização e acessibilidade | Boa base | Texto, tabela, conceito, feedback, teclado e árvore acessível; sem afirmar ensaio humano de tecnologia assistiva. |
| D05 Personalização | Parcial | Relações substantivas e limites nos dois blocos; falta concluir o caminho autoral bloqueado no ChatGPT. |
| D06 Atividades | Boa base | Quatro questões resolvidas e feedbacks revistos independentemente; aplicação repetitiva detectada e corrigida antes da publicação local. |
| D07 Progresso, edições e estudo conjunto | Boa base no recorte preservado | No-op mantém edição/progresso; duas instâncias não duplicam leitura, saltos não marcam intermediárias, última tela conta. Estudo conjunto não mudou; não se declara nova homologação integral de grupo. |
| D08 Perfil e memória | Boa base | Instâncias estáveis, ausências, rascunho separado, histórico, retomada e versões exercitados. |
| D09 Acesso e privacidade | Boa base no delta | Grants e contexto exatos, conflito e retirada; Auth e outros produtos preservados. Descarte histórico bloqueado continua separado e não foi repetido. |
| D10 MCP e prompts | Parcial | Contrato real e prompts 8 preservados; descoberta e contexto no ChatGPT comprovados, ciclo autoral interrompido pelo host. |
| D11 Produção, inspeção e publicação | Parcial | Gate autoral local e publicação do software comprovados; falta completar autoria hospedada pela conversa. |
| D12 Entrega integrada | Parcial | Software web/APK disponível e testado; TEC-11 ainda bloqueado, sem certificação de entrega integral. |

## 7. Modelos, bloqueio e retomada

O HTTP 403 inicial veio de `opencode-go/deepseek-v4.1-flash`: a assinatura encerrada era a do OpenCode Go. A rota direta existente **`deepseek/deepseek-flash`**, retornando **`deepseek-flash`**, funciona e foi usada. Não foi alterada configuração global, assinatura ou credencial. Coordenador: `gpt-6-astra`, esforço `ultra`, conforme configuração e catálogo observados.

DeepSeek fez revisões independentes de backend, banco/motor, conteúdo das perguntas, UI/offline, correções e dos dois blocos didáticos. Os recibos registram esforço `low` ou `none`, ferramentas vazias e entradas sintéticas ou código sem credenciais. Chamadas anteriores esgotadas sem parecer não contam como revisão. O coordenador conferiu os achados: três defeitos concretos foram corrigidos; a correção de sincronização foi revisada separadamente. Na revisão editorial, o primeiro envio preservava a ordem de paginação por ID; a análise foi refeita com a ordem publicada do plano. Isso corrigiu a evidência fornecida ao revisor, sem reorganizar o conteúdo para esconder um defeito. As quatro respostas conferem; sugestões sem falha demonstrável foram justificadas no checkpoint. Não se atribui teste humano nem execução de testes ao worker.

**Bloqueio atual:** a aprovação automática do ChatGPT sinalizou o texto de `nextStep` na atualização de uma preparação sintética como instrução suspeita. O próprio host exige uma decisão humana antes de continuar. Foi solicitado selecionar **Permitir uma vez** na conversa de ensaio; não houve tentativa de contornar o controle. O aplicativo, backend, catálogo e conta sintética estão prontos para retomada. A prova Android independente não é usada para certificar essa autoria.

A restrição anterior de envio de anexo pelo Chrome DevTools também permanece registrada, sem importação fictícia. Não é necessário renovar OpenCode para usar o DeepSeek direto. A integração Um canônica foi preservada; a conexão temporária de conta de teste pertence ao mesmo registro, não é um segundo aplicativo MCP. Ao concluir ou cancelar a prova pendente, remover somente essa conexão e os dados sintéticos do manifesto, preservando o acesso principal.

O checkpoint privado `UM-REPERTORIO-GUIADO-20261207-01` conserva identidades, recibos, matriz e próxima ação. **Não executar novo reset nem repetir o descarte histórico bloqueado.** Nenhuma resposta, referência ou curso demonstrativo foi criado no perfil real.
