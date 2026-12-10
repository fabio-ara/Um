# Ler e editar o repertório — Um 0.9.2

Referência: 10 de dezembro de 2026, São Paulo. Candidata em validação; a identidade publicada será registrada após os gates de CI, APK assinado e ambiente hospedado. Os relatórios de 0.9.1 documentam testes técnicos anteriores, não homologação humana da experiência que motivou esta correção.

## Mudança observável

O caminho principal é **Conta → Meu repertório → tema → nome salvo → O que você contou → Editar / Acrescentar**. A lista mostra nomes e uma prévia do relato. **Adicionar** abre outra tela, onde vários nomes podem ser guardados juntos. Na leitura não há campos vazios nem perguntas obrigatórias. Privacidade e histórico ficam em ações secundárias. A edição abre somente o trecho escolhido; o retorno conserva rascunhos.

No cenário sintético de três pratos e três músicas, o prato com uma frase RG antiga e uma identificação RC/RN inequívoca passa de dois cartões para um. A coleção de culinária passa de quatro cartões para três, conservando o texto integral e os registros originais. Abrir o cartão requer um toque. A lista salva e a ficha de leitura têm zero editores; editar um relato simples abre um editor. Essa contagem descreve a interface inspecionada, sem atribuir tempo, facilidade subjetiva ou aprendizagem a uma pessoa.

| Antes: aplicação 0.9.1 publicada | Depois: aplicação local 0.9.2 servida |
| --- | --- |
| [Lista com cadastro e cartão redundante](repertorio-legivel-evidencias/before-02-list.png) | [Lista salva separada do cadastro](repertorio-legivel-evidencias/local-02-list-390.png) |
| [Ficha que abre perguntas e seções](repertorio-legivel-evidencias/before-03-detail.png) | [Leitura do relato já registrado](repertorio-legivel-evidencias/local-03-detail-390.png) |
| Controles de ficha misturados ao relato | [Edição de uma parte](repertorio-legivel-evidencias/local-editor-390.png), [320 px e fonte 200%](repertorio-legivel-evidencias/local-editor-320-200percent.png) |

Todas as capturas contêm apenas exemplos sintéticos. Não houve download pela interface: as imagens vieram do retorno nativo dos instrumentos ou de seus bytes gravados diretamente.

## Preservação e associação

A implementação usa uma projeção de leitura. Não reescreve respostas, duplica relatos, cria revisões fictícias ou acrescenta grants. A associação automática exige uma declaração antiga explícita sobre comida e uma identidade única correspondente, no mesmo perfil e coleção. Não divide textos por hífen ou vírgula, não transforma artista em compositor e não une homônimos.

Quando não há certeza, os registros continuam separados. Em **Histórico → Organizar**, o titular pode escolher uma associação ou manter os registros separados. A decisão guarda as revisões da origem e da identificação de destino. Uma alteração posterior que invalide a decisão devolve o registro à apresentação independente; a decisão antiga não autoriza nova interpretação. Histórico e edição continuam apontando para os registros canônicos.

O inventário restrito anterior contém **1 perfil, 7 referências e 92 itens: 89 RC, 2 RG e 1 QFP; 91 respondidos e 1 omissão registrada**. A projeção aplicada em modo somente leitura produziu **6 cartões, 1 associação segura e 0 ambiguidades**, sem escrita. A conferência posterior à promoção ainda é gate pendente nesta candidata.

O backup real restrito ao Um foi restaurado em banco isolado, sem expor uma API. A prova conferiu **80 tabelas, 2.939 registros e 157 chaves estrangeiras**. Auth foi representado somente por IDs necessários, sem copiar credenciais. Rollback transacional e aplicação das três migrações preservaram todos os hashes originais; o banco isolado foi removido. O [recibo saneado](repertorio-legivel-evidencias/restauracao.json) identifica os bytes das migrações. Um segundo ensaio sintético comprovou restauração e rollback de 113 tabelas com as nove migrações da evolução natural, incluindo metadados de esquemas vizinhos.

As três migrações desta correção acrescentam `repertoire_read_links`, políticas de isolamento, validação de escopo e imutabilidade da identidade do vínculo. Não migram respostas nem alteram permissões existentes. Reversão operacional exige restaurar a versão anterior do serviço e do cliente e verificar as dependências antes de retirar a tabela aditiva; nunca restaurar indiscriminadamente um backup antigo sobre declarações novas.

## Redação e revisão independente

Foram revisados os dez temas e a entrada livre, com 25 modelos internos. Seis revisões independentes usaram workers do provedor DeepSeek direto, identificados pela ferramenta como `deepseek/deepseek-flash`; a ferramenta não atestou separadamente a revisão comercial V4.1. Não foi usado OpenCode. Os workers receberam código e exemplos sintéticos, sem credenciais ou relatos pessoais, e propuseram alterações que a raiz verificou.

O [registro editorial](repertorio-legivel-evidencias/revisao-editorial.json) contém 70 mudanças concretas. Exemplos:

| Formulação rejeitada | Formulação adotada |
| --- | --- |
| “O que você gosta ou reconhece em {name}?” para comida | “O que você gosta nessa comida?” |
| “Quer identificar algum jeito pessoal ou mistura de tradições?” | “Você prepara essa comida de algum jeito diferente?” |
| “Que parte desse preparo você consegue contar?” | “Como você prepara, ou viu preparar, essa comida?” |
| “Dependência entre etapas” | “Ordem das etapas” |

Também foram retirados títulos de campo repetidos por linha, perguntas vazias na leitura e rótulos técnicos na lista. As sugestões de fundir itens pelo mesmo nome e de dizer que excluir um destino apagaria todas as origens foram recusadas: confundiriam homônimos ou descreveriam uma exclusão que o sistema não executa. Alterar somente a ordem usa a revisão da coleção, preservando a revisão semântica e a autorização do item.

## Verificação técnica

| Camada | Evidência executada |
| --- | --- |
| Tipos | `npm run check` passou durante a integração; gate final acompanha a candidata. |
| Domínio e integração | Suíte completa: 260 testes, 258 aprovados, zero falhas, dois dependentes de fixtures externas. Ambos foram executados separadamente e passaram: demonstração local histórica e Storage real local. A demonstração preservada não amplia o escopo curricular. |
| Leitura conservadora | Quatro testes puros e quatro integrações novas: repetição sem mutação, homônimos, texto não classificável, decisão manual, conflito, isolamento, QFP, recusas, rascunhos e retirada de derivados. |
| Navegador | 130 casos aprovados em lotes, incluindo descoberta de três pratos e três músicas, dez temas e entrada livre, respostas antigas, offline, recibo tardio, dois aparelhos e edição de fragmento associado. O caso opcional dos 67 slides históricos não pôde executar: sua fixture local `.local/contest-v3.json` não está disponível; não foi contado como aprovação. A [matriz de cobertura](repertorio-legivel-evidencias/browser-coverage.json) identifica cada execução. |
| Geometria e interação | Chrome DevTools na aplicação servida; 320, 360, 390, 430 e 1440 px; fonte 200%; foco, teclado, rolagem e alvos de pelo menos 44 px nas telas examinadas. |
| Preservação | Inventário privado, projeção somente leitura, restauração do snapshot real, rollback e ensaio sintético aprovados. Conferência real posterior pendente da promoção. |
| Publicação | CI, instalação do APK assinado, identidade hospedada e nova prova MCP ainda pendentes nesta candidata. |

As falhas intermediárias produziram correções verificadas: ordenação de linhas do relato, edição de origem associada, preservação de texto digitado após envio pendente e retirada de derivados ao tornar privada a identificação. Uma execução de navegador excedeu o timeout durante outra suíte pesada; a repetição isolada passou. O percurso de onze temas atingiu o limite de requisições de um único perfil: o teste passou a usar onze fixtures independentes, sem enfraquecer o limite. Storage inicialmente respondeu 503 durante sua inicialização e passou após ficar pronto.

A regressão final também corrigiu quatro corridas: uma resposta HTTP antiga do formulário podia repor um rascunho retirado; a gravação local agora confere geração e conteúdo em uma transação. Um recibo nulo podia interromper a fila offline; os quinze casos dessa fila passaram. Uma mudança de memória durante a abertura podia desviar para Concursos; a abertura agora permanece no repertório e lê a versão atual, mantendo a saída obrigatória no reset. Por fim, a primeira página de notas aguarda a sincronização em curso para que a inserção local não desloque os offsets. A prova controla o envio em voo e também verifica a leitura remota com envio indisponível. Isso não transforma paginação por offset em snapshot contra alterações arbitrárias de terceiros.

As regressões dos formulários anteriores passaram a entrar pelo histórico e editar registros preexistentes. A entrevista QFP inicial não foi reinserida no percurso novo. No APK QA assinado, o texto resistiu ao fechamento do processo offline, reapareceu na reabertura e chegou à revisão canônica 3 após reconexão, ainda privado e sem grants. A [captura com fonte 200% e teclado virtual](repertorio-legivel-evidencias/android-qa-keyboard-200.png) mostra os comandos de salvar e voltar alcançáveis por rolagem. QA usa backend local HTTPS; a verificação de produção é registrada separadamente.

A atualização da sessão hospedada de 0.9.1 revelou um caso adicional: a rota persistida podia apontar para a origem RG que agora aparece agrupada na lista. Essa leitura direta ignorava o relato usado como identificação e exibia apenas o nome. O serviço passou a reaplicar a mesma projeção conservadora à origem isolada, preservando sua identidade, conteúdo e privacidade. Dezesseis testes focais e a retomada da rota anterior no navegador passaram; nenhuma migração ou resposta precisou mudar.

## Autoria, pedagogia e limites

A associação de leitura não concede acesso autoral. A integração nova cria preparação sintética, autoriza somente um item, chama `preparation_context` no canal MCP e comprova que o relato privado associado não aparece. Após publicar uma edição sintética dependente, tornar a identificação privada retira o contexto autorizado e a publicação derivada. Desmarcar privacidade em uma origem não cria autorização para uma preparação.

Essa fixture verifica autorização e dependências, não qualidade acadêmica ou aprendizagem. A bibliografia e os critérios maduros do Um e do AraLearn foram consultados; a [orientação pedagógica](pedagogia-compreensao.md) conserva a distinção entre relato, preferência, interpretação e fato com fonte. Os planos e prompts autorais permanecem intactos. Os recortes acadêmicos e provas ChatGPT/MCP da versão anterior permanecem identificados no [relatório 0.9.1](repertorio-natural-0.9.1.md), sem apresentá-los como nova execução.

O escopo ativo continua Concursos. Não houve teste humano de encontrabilidade ou eficácia de memória, dispositivo físico ou certificação integral WCAG/TalkBack. O ensaio de descoberta automatizado verifica o percurso visível sem instruções externas; não substitui o uso pelo titular.
