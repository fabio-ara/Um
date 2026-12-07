> **Referência de engenharia atualizada para 0.7.0.** As identidades efetivamente publicadas e os limites da verificação ficam no [estado atual](estado-atual.md). Parte dos contratos abaixo descreve o leitor anterior e as APIs legadas preservadas. O modelo pedagógico atual de concursos é de curso integral por perfil; consulte o [manual](manual.md), o [contrato de cursos](cursos-mcp.md), [preparar cursos](preparar-cursos.md) e [dados e acesso](dados.md).

# Fundação do Um

O Um separa o estudo do estudante da autoria e dos controles pessoais. O frontend TypeScript é compartilhado por Pages e Android. O servidor valida tarefas tipadas, autorização e revisões; a conversa ativa produz o material. Não há modelo executando no backend ou no dispositivo para tutorar o estudo. Não há agente que continue a preparação depois que a conversa termina; o assistente precisa ser chamado novamente para recuperar respostas autorizadas e continuar.

## Canais, identidade e autorização

A autoria ocorre no MCP. O estudo ocorre no aplicativo ou por código de estudo. `appOnlyTasks` não podem ser chamadas pelo MCP; exemplo inclui `course_study_event`, tarefas de questionário do estudante, `preparation_request`, `preparation_authorize`, `memory_list`, `memory_save`, `memory_epoch_get`, controles de discurso e tarefas de grupo marcadas como appOnly. O código de estudo não é conta administrativa nem autorização de autoria.

Identidade vem de JWT verificado e sessão ainda ativa. Perfil, participação e permissão são registros distintos; nomes nunca autenticam. Banco e Storage revalidam acesso. Cada tentativa de escrita tem chave estável `operationId` e recibo no mesmo commit; uma resposta perdida é recuperada por `operation_get`, sem repetir efeitos. Tarefas de leitura consultam somente objetos autorizados; tarefas de escrita exigem permissão de escrita vigente.

O MCP usa autorizações próprias do Um: código de uso único, PKCE S256, recurso exato e tokens opacos. O consentimento abre uma sessão de conta separada, mantida somente em memória no aplicativo. O servidor guarda sua renovação cifrada com uma chave exclusiva, sem alterar o hook OAuth do serviço compartilhado. Revogar o cliente invalida autorizações anteriores; autorizar novamente não reativa tokens antigos. O consentimento de leitura não ganha escrita por mudança posterior. `account_grants` permite consultar as autorizações. Alterá-las por `account_grant_set` é exclusivo do aplicativo; o MCP não concede a si próprio novas permissões.

## Preparações, consentimento e privacidade

A preparação é a unidade de escopo da autoria. `profile_context` no MCP exige `preparationId` e retorna somente memória autorizada para aquela preparação. `preparation_context` entrega os itens selecionados e vigentes; não há envio do perfil inteiro por conveniência. Guardar um dado no Um não autoriza transmiti-lo à conversa.

`preparation_authorize` é ação appOnly do estudante. Ela fixa `authorAllowed`, `discourseAllowed` e `studyEvidenceAllowed`, itens e revisões selecionados, destinatário `chatgpt` e disclosure explícito. Leitura ou administração de curso no MCP exige `author_allowed` vigente. O aplicativo conserva o acesso de estudo do próprio estudante, sem depender do consentimento de autoria MCP. Exportações de progresso e tentativas exigem a autorização separada `study_evidence_allowed`; escrever `course_study_event` é appOnly do titular ou do código de estudo. Habilitar autoria não habilita automaticamente evidência de estudo. `discourseAllowed` só pode ser verdadeiro com `authorAllowed`; reflexões e respostas avaliativas seguem caminhos distintos.

Preparações e cursos legados migrados para preparação não recebem consentimento MCP presumido. A migração preserva snapshots e permite que a edição publicada continue disponível, mas a leitura MCP, a administração de curso, a avaliação discursiva e a exportação de evidência de estudo dependem das autorizações atuais. Retirar referências autorizadas ou o uso de evidências de estudo suspende os derivados que registraram essas dependências; os caches controlados são invalidados ao reconectar. A retirada de autoria bloqueia novas leituras e alterações pelo autor no MCP, sem recolher o que já saiu do Um. A revogação não recolhe bytes de aparelho que permanece desconectado nem apaga cópias externas já levadas a outro sistema. Não há promessa de privacidade criptográfica absoluta, exclusão mágica externa, conformidade jurídica automática ou validação de produção.

Campos, respostas, tentativas e progresso têm origens distintas. Declaração não é diagnóstico nem domínio; relato de administrador não é resposta do titular; inferência não é declaração. Remover procedência não inventa nova declaração. O repertório é facultativo e a autorização é por preparação, finalidade e autor. A documentação deve evitar transformar dado disponível em permissão de transmissão.

## Currículo, produção e edições

Metadados curriculares e blocos de aprendizagem são separados dos blocos de apresentação. `curriculum_register` grava estrutura pública com `publicStructureOnly:true`, fontes HTTPS, objetivo e versão do edital, identidade e hash de definição. O plano do curso mapeia blocos curriculares para telas; `screens[].blocks` são apresentação editorial. O curso completo deve desenvolver os blocos curriculares exigidos, salvo escopo focado explicitamente permitido. Currículo não é bloco visual e bloco visual não autentica cobertura curricular.

A produção usa preparação salva, prompts fixados, revisões e fontes. `course_draft_create` entrega `appliedPrompts` e `productionGuide`; metadados operacionais ficam fora do recibo imutável, mas exigem autorização vigente também em repetição. O par de textos aplicado permanece no snapshot e na publicação; atualizar o servidor não substitui esse par. Se o host truncar texto, a leitura deve seguir `nextTextOffset` até `null`, com `expectedHash` da primeira página; o hash identifica o texto completo, não o fragmento.

O portão de publicação exige `course_production_complete`, releitura integral paginada por `course_review_read` de todas as telas da revisão corrente, inclusive inalteradas, e `course_inspect` com pareceres por dimensão, evidência por tela, requisito e fonte, achados concretos e consistência global. `course_items` não cumpre a releitura. Achados abertos não podem ser omitidos; resolução precisa referir inspeção anterior real e mudança conferida. `course_publish` revalida fontes, âncoras, entradas, inspeção e revisão ativa e ativa o pacote inteiro em transação; até o commit, a versão anterior continua visível. Hashes e revisões são provas de integridade/identidade, não prova semântica de correção, eficácia ou domínio.

Edições têm cartões e progressos distintos. Nova edição começa com zero telas percorridas. Correção editorial preserva percurso e progresso, não cria cartão e não pode alterar plano, conjunto de telas, `topicId`, `knowledgeIds`, `learningRevision`, atividade, atividade discursiva, `reviewActivity` ou variantes de recuperação; exige motivo e mantém o portão de inspeção. Mudança conceitual, de sequência, cobertura ou atividade exige revisão conceitual ou nova edição, com releitura e publicação completas. A edição anterior permanece acessível durante a preparação da atualização.

## Implementação e limites operacionais

O namespace SQL `um` e o bucket privado próprios já existem. A consolidação acrescenta migrações a essa infraestrutura, após os gates de preservação. A configuração de Auth compartilhada não será substituída. Arquivos grandes ficam no Storage; o banco mantém índices, permissões e metadados. O desenho não é prova de implantação ou de autorização: resultados executados e limites constam do STATUS.

Node e o adaptador de Edge usam `src/http.ts`. A preparação por `scripts/stage-edge.ts` copia apenas fontes de runtime e dependências fixadas; `--release` exige árvore limpa e `UM_CANDIDATE_SHA` igual ao HEAD. A função hospedada exige HTTPS e chave pública para operações do Storage com o JWT de cada usuário. As transações assumem papéis limitados; o papel público não acessa o estado OAuth.

As políticas em `supabase/storage/um-private.sql` são aditivas e específicas do bucket Um. Leitura depende dos metadados autorizados; pedido de remoção permite somente a operação de remover, sem permitir download ou URL assinada. A confirmação da fila exige que a linha do Storage tenha desaparecido. A remoção física usa a API de Storage, nunca `DELETE` direto em `storage.objects`.

## Estudo, cache e estudo conjunto

No aplicativo, o curso abre pelo índice; assuntos e fontes ficam em abas horizontais. `course_study_event` separa posição, tela percorrida, marcação e tentativa e é escrita appOnly. Avançar confirma percurso; pular não conclui telas intermediárias. Erro não bloqueia avanço; acerto resolve somente a pendência pertinente, sem apagar tentativas. Tentativa atrasada de edição antiga não resolve pendência da nova.

O cache usa IndexedDB/fila/recibos, isolado por conta ou sessão e perfil. Ausência de rede não é revogação; rejeição de autorização remove o cache. Revogação não recolhe bytes de dispositivo desconectado. Imagens HTTPS externas dependem de disponibilidade; alternativa textual é obrigatória.

Posição de grupo é última posição conhecida e não é portão de estudo, avanço ou associação. Estudo conjunto associa grupos por blocos compatíveis, sem exigir mesmo ponto nem espera coletiva. Autoria conjunta exige consentimento explícito de cada participante, revisão vigente e preparação conjunta identificada; o plano comum fica limitado à estrutura curricular. Cada participante conserva curso e edição pessoal; colegas não recebem respostas, referências, biografia ou mapa de erros. Publicações são independentes.

## Documentação e compatibilidade

A navegação de concursos reúne preparação e edições dentro da disciplina. A árvore de apresentação agrupa títulos para navegação, sem transformar títulos iguais em identidade curricular. O repertório usa etapas facultativas e retomáveis; histórico e permissões são consultas secundárias. Abas de assuntos carregam a correção técnica vigente **da própria edição** ao reabrir, preservando a página possível e sem marcar saltos. Uma edição pedagógica nova não substitui as instâncias antigas. Abas de fontes conservam a publicação citada.

Uma limpeza excepcional usa `reset_campaigns`/`reset_targets` privados: manifesto canônico imutável, chaves e projeção de colunas do corte, impressões dos registros, autorização delimitada e recibo durável. A execução protege objetos novos/alterados e descendentes não autorizados em cascata. Locks transacionais são limitados às tabelas do Um, com tentativa sem espera e repetição limitada; não bloqueiam tabelas de outros produtos. Gerações de escrita de conta/perfil são verificadas pelo banco, inclusive em escrita direta autenticada. Auth, prompts gerais e fontes preservadas ficam fora dos alvos.

O cliente guarda a geração com cada intenção. Ao descobrir uma limpeza, remove os pacotes pessoais do escopo e rejeita a fila anterior; operações locais posteriores ao corte ficam em conflito recuperável, sem reenvio automático. O registro mínimo de exclusões pode ser exportado para a recuperação operacional de backups sem transportar biografia ou conteúdo de curso. Restaurar backup não equivale a reabrir o serviço: é necessário reaplicar esse registro, verificar os arquivos físicos e conferir a geração antes de liberar acesso. Esses mecanismos são implementação; a execução de uma campanha real depende dos gates e da autorização específica registrados na entrega.

A documentação pública deve acompanhar a implementação na mesma entrega. Manuais, guias de estudo, preparação, estado atual e exemplos pertinentes precisam distinguir função disponível, condição de uso, limitação e proposta futura. Funcionalidade planejada não deve ser anunciada como pronta; exemplo precisa ser hipotético ou autorizado e não expor perfil real.

As APIs legadas de formulário, autoria, projetos, convites, acervo, pacotes e estudo permanecem por compatibilidade histórica. O antigo curso comum e o antigo fluxo por pacote não são a pedagogia atual. `bundle_publish` e `authoring_*` mantêm o portão histórico de produção, releitura integral e inspeção separada, mas não recebem consentimento MCP presumido nem substituem cursos por perfil. A migração de identidade preserva snapshots de edições antigas; preparação com hash inconsistente deve ser recriada com `useCurrentPrompts`, sem alterar a edição publicada disponível.

Para fundamentação, decisões e limites, consulte [revisão de literatura](revisao-de-literatura.md), [rastreabilidade pedagógica](rastreabilidade-pedagogica.md) e [bibliografia](referencias.md). Esta arquitetura não promete eficácia, conformidade, revisão humana ou exclusão externa mágica.

### Custódia de fontes pessoais

Fontes que derivam de memória carregam `preparation_id`, `memory_context` versionado e estado de retirada. Políticas restritivas fecham os antigos caminhos de proprietário para leitura e mutação; os índices e arquivos seguem o mesmo alcance. O conteúdo histórico é preservado na transferência, enquanto a permissão autoral externa é encerrada. A revogação explícita de uma referência retira derivados, elimina índices e metadados pessoais e produz recibos de exclusão de arquivos. `tests/personal-sources.integration.test.ts` inclui escrita sem filtro pelo antigo importador, retomada pelo titular e preservação de uma edição independente.

## Repertório guiado — 7/12/2026

O [contrato aditivo](repertorio-guiado-contrato.md) especifica as instâncias, os snapshots de pergunta, o histórico, a fila existente e a fronteira app/MCP. Não substitui os gates de revisão exata nem certifica publicação.

## Repertório concreto — 7/12/2026

O [contrato concreto](repertorio-concreto-contrato.md) acrescenta lista plural e detalhes inline, preservando o contrato anterior. Consulte `concrete_bank` para as perguntas públicas e `preparation_context` para itens confirmados e autorizados. Seleção de aspecto sem detalhe não informa uma relação concreta. Nome, campo, preferência e autorização são independentes. Não há extração de entidades nem inferência durante o formulário. A autoria verifica correspondência, limites, conceito e fontes conforme o [guia de preparação](preparar-cursos.md#usar-o-repertório-concreto-na-autoria).
