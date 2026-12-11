# Contrato do repertório natural

> **Estado do contrato:** candidata 0.9.5 em validação em 10 de dezembro de 2026. A versão publicada consta em [Estado atual](estado-atual.md). O contrato 0.8.1 em [repertório concreto](repertorio-concreto-contrato.md) permanece como histórico e caminho de compatibilidade.

O contrato sucede a apresentação de 198 aspectos por leitura dos relatos salvos e edição escolhida pelo estudante. O identificador do banco é `UM-REPERTORIO-NATURAL-20261209`; o esquema declarado é `um-natural-repertoire-bank/1` e a versão do banco é `1`. O conteúdo está em `src/natural-bank-data.json`; `src/natural-bank.ts` valida e monta as fichas, e `src/natural-repertoire.ts` aplica a persistência.

## Banco e entradas

| Elemento | Quantidade e regra |
| --- | --- |
| Temas | 10 portas de entrada, mais **Outras coisas** como saída livre |
| Receitas internas | 25 modelos de ficha, reutilizáveis por temas diferentes |
| Coleções tema-receita | 32 combinações dos temas + 1 saída livre; não são 33 entrevistas obrigatórias |
| Identificação | Um campo `identity.label` aceita nome, apelido ou descrição de até 20.000 caracteres |
| Relato inicial | Um campo por receita, sem cota de respostas |
| Pistas | Até três por receita; conservadas no banco; não aparecem entre o relato e sua edição nem são persistidas como resposta |
| Relações | Facultativas, tipadas, sem pai universal |

As 25 receitas são: `comida`, `preparo`, `musica`, `criador`, `selecao_musical`, `obra_escrita`, `personagem`, `parte_obra`, `audiovisual`, `jogo`, `situacao_jogo`, `elemento_jogo`, `ideia`, `tradicao`, `atividade`, `ferramenta`, `projeto`, `lugar`, `trajeto`, `pessoa`, `experiencia`, `assunto`, `procedimento`, `material` e `livre`. A mesma receita pode ter rótulo e convite próprios em cada tema; `criador` aparece como artista ou banda, autor ou pessoa cujas ideias se conhece, sem transformar esses papéis em uma hierarquia.

As rotas antigas são estruturais. Os 33 identificadores da apresentação concreta são mapeados para a receita e a variante correspondentes; por exemplo, `mus_artistas` chega a `musica.criador` como variante musical, e `liv_obras` chega a `livros.obra_escrita` como livro. O mapeamento não divide texto por vírgula, hífen ou ordem de nomes e não converte uma declaração em fato semântico novo.

## Operações públicas do contrato

| Tarefa | Canal | Objeto e limites relevantes |
| --- | --- | --- |
| `natural_bank` | Consulta pública | Devolve banco e coleções; não lê repertório privado |
| `natural_reference_list` | Aplicativo, perfil autorizado | Busca literal, tema ou coleção opcionais, `limit` de 1 a 50, padrão 20; pagina depois do agrupamento e devolve total, próxima página, prévia e IDs ocultos/excluídos |
| `natural_reference_get` | Aplicativo, perfil autorizado | Referência, detalhes, fragmentos de leitura, todos os originais, fontes, escolhas de apresentação, ambiguidades, privacidade, histórico e época de memória |
| `natural_inventory_save` | Aplicativo, estudante | Lote de até 100 linhas com ID e revisão esperada; identidade estável por UUID; `details` e `privateFields` opcionais por linha permitem confirmar identificação e contexto na mesma transação |
| `natural_entry_save` | Aplicativo, estudante | Salva nome, campos naturais e edições de relatos originais em uma transação; `newMemory` acrescenta um relato independente; compara época, revisão do item e revisões dos fragmentos |
| `natural_entry_privacy` | Aplicativo, estudante | Altera privacidade por ID/revisão de cada valor original, sem criar grants |
| `natural_entry_delete` | Aplicativo, estudante | Exclui o item canônico completo e seus relatos após confirmação na interface; retira derivados |
| `natural_details_save` | Aplicativo, estudante | Lote de campos na revisão esperada, com `privateFields` e `legacyPrivacy` por ID/revisão; retira derivados pertinentes, inclusive ao tornar a identidade privada |
| `natural_legacy_save` | Aplicativo, estudante | Edita um relato legado na revisão própria, sem reinterpretar o conteúdo |
| `natural_earlier_list/get` | Aplicativo, perfil autorizado | Respostas avulsas e respostas gerais dos temas; filtro `themeId` opcional na lista; conserva recusas, omissões e histórico |
| `natural_theme_answer_save` | Aplicativo, estudante | Edita, restringe ou exclui uma resposta geral do tema pelo ID original, revisão e época; recibo idempotente, sem grants implícitos |
| `natural_presentation_save` | Aplicativo, estudante | Associação/separação física versionada com revisão própria, revisão de origem/destino e época esperadas; não escreve respostas nem grants |

Toda escrita recebe `operationId` e época esperada. O servidor confere o acesso ao estudante pelo perfil; `natural_bank` é público. A autoria por MCP continua usando o `preparation_context` existente. Ela não recebe a lista inteira do repertório nem usa o nome de um campo privado para atravessar a permissão do relato.

### Identidade, revisão e concorrência

O UUID identifica a referência independentemente do nome. A última linha não vazia da lista é incluída no lote. Uma lista vazia não cria referência; nomes iguais em linhas diferentes recebem IDs diferentes. Renomear é uma mudança de identificação e retira dependências da versão anterior, porque uma autoria que usou o nome não deve continuar ligada ao novo texto sem revisão.

Cada referência guarda `reference_revision`. Cada gravação de detalhe ou de relato legado verifica `expectedRevision`; a operação que não altera conteúdo retorna `unchanged: true`. Em conflito, o cliente mantém o rascunho: comparar a versão atual e confirmar explicitamente a recuperação. Uma resposta antiga, uma seleção vazia e um rascunho inativo não viram contexto autorizado.

`natural_details_save` aceita `details.selected` somente como lista vazia. Os campos são normalizados; campos não pertencentes à coleção são rejeitados. Relações e linhas têm IDs próprios e permanecem pares, como personagem + ação, utensílio + uso ou participante + participação. Limites técnicos: 200 linhas por lista, 200 caracteres por chave, 20.000 caracteres por valor e 200 chaves em `privateFields`. Esses limites preservam valores; não são cotas pedagógicas.

## Relações facultativas e específicas

O banco declara os seguintes `relation_kind` no JSON. Uma relação não informada permanece desconhecida; não se presume tipo pela posição na tela.

| Tipo | Significado |
| --- | --- |
| `culinary_association` | Comida associada a uma culinária declarada; múltiplas culinárias não equivalem a fusão |
| `food_component` | Comida ligada a ingrediente ou parte declarada |
| `ingredient_used_in` | Entrada inversa pelo ingrediente para a comida em que é usado |
| `prepares_food` | Preparo ligado à comida que produz |
| `music_credit` | Música ligada a participante e papel: intérprete, composição, letra, arranjo ou não informado |
| `written_work_credit` | Obra escrita ligada a autoria, coautoria, tradução, edição ou papel não informado |
| `audiovisual_credit` | Obra audiovisual ligada a participante e função, inclusive não informada |
| `music_collection_credit` | Álbum ou gravação ligado a participante declarado |
| `creator_credit_inverse` | Entrada por criador; o tipo canônico depende da receita de destino e não define um papel global |
| `contains_music` | Seleção musical que contém músicas; a ordem só existe se for informada |
| `in_music_collection` | Entrada inversa pela música para a seleção |
| `appears_in_work` | Personagem situada explicitamente em obra ou jogo |
| `part_of_work` | Passagem, cena ou episódio pertencente a uma obra declarada |
| `portrayed_by` | Intérprete de personagem no escopo da obra ou versão informado |
| `in_game` | Situação ou elemento ligado a jogo declarado |
| `idea_source` | Origem declarada de uma ideia; não atribui crença ao estudante |
| `study_source` | Fonte declarada de estudo; não comprova domínio |
| `presents_topic` | Material que apresenta assunto lembrado |
| `explicit_association` | Associação livre declarada, sem classificar entidades por inferência |

Os papéis de música incluem `performer`, `composer`, `lyricist`, `arranger` e `unspecified`. Obra escrita admite `author`, `coauthor`, `translator`, `editor` e `unspecified`. Audiovisual admite os papéis declarados pelo banco, além de `other_declared` e `unspecified`. “Artista” não se transforma em compositor; “autor” não se transforma em personagem; abrir uma página não cria vínculo com todas as linhas futuras.

## Privacidade e migração

O campo `identity.label` pode ser privado. `privateFields` aceita a identificação, campos de ficha e chaves de linha individual no formato `<fieldId>:<rowId>`. Marcar uma relação como privada alcança suas linhas, enquanto um relato ativo sem marca privada continua disponível para seleção na preparação. A ausência de marca ou um campo vazio não é autorização para enviar.

O snapshot preserva o enunciado e o significado de origem. O legado aparece como **O que você contou**; um relato antigo pode ser editado sem preencher um aspecto novo por inferência. Uma mudança de identificação retira dependências pertinentes; excluir a referência inativa o histórico e retira derivados controlados pelo Um. Relações entre referências não liberam componentes que não foram selecionados.

O workspace local `natural-workspace:1` é particionado pelo acesso e perfil existentes. Ele guarda rota, linhas, rascunhos, revisão-base e intenções pendentes. A confirmação recupera `operationId` no armazenamento de operações; uma intenção antiga não é rebaseada silenciosamente para parecer resposta ao banco novo. A memória `natural_inventory_save` limita o lote a 100; a listagem usa a paginação menor descrita acima, que não deve ser confundida com a paginação de 100 do plano autoral.

## Identidade física e transição

A migração `20261210134706_repertoire_canonical_entries.sql` introduz `repertoire_entries`, `repertoire_sources`, `repertoire_fragments` e `repertoire_moves`. Cada fonte e cada resposta, inclusive inativa ou sem resposta substantiva, recebe um mapeamento físico para um item. Os valores, a proveniência, as revisões, os grants e o histórico permanecem nos registros originais. O mapa inclui a origem anterior e registra os movimentos, permitindo separação reversível sem reescrever relatos.

A regra automática é estreita: declaração RG de cozinha iniciada por “Gosto de…” e identificação RC/RN de comida explicitamente correspondente, no mesmo perfil, com um único destino ativo. Frases compostas, negativas, identidades duplicadas e homônimos não são fundidos por coincidência textual. O agrupamento aceito permanece estável quando um homônimo é cadastrado depois. A leitura consulta a identidade persistida; não recalcula fusões nem grava dados.

DDL e backfill são transacionais e versionados. O executor registra a versão aplicada; a reconciliação é idempotente. Os gates exigem snapshot restrito, restauração isolada, comparação de todos os valores originais, conferência das dependências e rollback. Evidências de dados pessoais ficam fora do repositório público. A auditoria técnica e o mapa reversível não aparecem no preenchimento cotidiano.

As tabelas canônicas permitem somente leitura ao papel do aplicativo, com RLS por perfil. Funções internas verificam o escopo do estudante antes de criar ou mover os mapeamentos. A autoria MCP não recebe acesso direto às fichas: usa apenas `preparation_context` e as autorizações vigentes por valor e finalidade. Reunir uma origem privada e outra não privada não transfere a permissão entre elas.

As operações antigas permanecem como compatibilidade de versões e intenções já enfileiradas, não como outro percurso normal de preenchimento. Inserções antigas alimentam o mapa físico. Rotas antigas resolvem o item canônico; `sourceOnly` atende exclusivamente à recuperação de rascunho que ainda edita uma fonte anterior. Ele não amplia acesso nem move a fonte. `natural_entry_save` conserva a validação e a proveniência de cada declaração editada, atualiza uma vez a revisão agregada e devolve as revisões dos itens para reconciliar confirmações tardias.

O cadastro novo envia uma linha de `natural_inventory_save`, com identidade, contexto essencial e narrativa opcionais. O formulário é definido por `repertoire-entry-fields.ts`. Controles de seleção de referências, aplicação em lote e linhas vazias extras foram retirados do percurso usual. A edição conserva outros campos já preenchidos; acrescentar uma lembrança não substitui as anteriores.

Respostas genéricas RG e respostas avulsas continuam em consulta secundária. O histórico mostra originais, estados e versões anteriores existentes. QFP passa a registrar também versões futuras de edição; não são inventadas versões anteriores à existência desse histórico. A exclusão explícita continua aplicando o tratamento de apagamento previsto pelo produto, inclusive ao histórico e aos derivados; a migração em si não apaga conteúdo.

## Organização semântica dos registros preservados — 0.9.4

`repertoire_fragments.semantic` guarda o campo canônico, rótulo, assunto, escopo e versão 2 da classificação. O catálogo público `repertoire-semantic-fields.json` cobre 732 campos ou seleções das gerações RC, RG e natural, incluindo os 261 campos RC comuns e específicos. A classificação usa apenas os identificadores declarados do campo; não lê o conteúdo para deduzir pessoas, obras, fatos ou papéis. Registros desconhecidos conservam seu enunciado original.

As oito perguntas RG de contato com um tema passam fisicamente a entradas próprias, com `entry_id = item_id`. A origem permanece em `original_entry_id` e `original_reference_id`; `repertoire_moves` registra o deslocamento `semantic-theme-v2`. A identidade consolidada dos itens da versão anterior é mantida. Preferências de reutilização ficam fora do corpo do relato e não equivalem a consentimento. Seleções de controle são acessíveis no histórico.

Os valores e direitos permanecem em `memory_items`, nos IDs e revisões originais. A migração não concatena narrativas nem altera valores, proveniência, histórico, grants ou dependências. O editor altera esses valores originais de modo atômico. Rascunhos antigos podem carregar respostas posteriormente separadas: seu ID, fonte e revisão continuam conferidos. `sourceOnly` limita a edição aos fragmentos da fonte indicada. A edição de uma resposta RG geral mantém as verificações de época e elegibilidade dos ramos RG.

As migrações são aplicadas em transação e a restauração/reversão é ensaiada sobre cópia restrita. A reversão de esquema depois do commit só é segura antes de novas escritas; depois delas, exige reconciliação preservadora. A publicação deve usar os hashes exatos ensaiados. As provas e limitações ficam no relatório da versão, sem dados pessoais.

## Revisão dos campos e repetições — 0.9.5

O catálogo de classificação passa à versão 3: 732 definições revisadas, com 57 títulos e 50 agrupamentos ajustados nos dez temas e em Outros. Os contratos originais, valores, tipos e opções permanecem inalterados. Vozes e personagens de uma letra não são confundidos com seus intérpretes nem com as relações pessoais do estudante. Nenhuma proximidade entre títulos permite fundir respostas.

O editor reconhece equivalências declaradas entre perguntas antigas e campos de contexto: por exemplo, como se conhece uma pessoa, finalidade de um procedimento ou obra de um personagem. Havendo resposta antiga preenchida, não abre um segundo campo vazio sobre o mesmo assunto. O campo antigo continua editável no ID original. Um campo novo que já tem valor ou rascunho não é ocultado; valores diferentes não são fundidos automaticamente.

`repertoire_fragments.coverage` guarda a decisão conferida de que um trecho já está contemplado por valores originais do mesmo item. Contém a revisão da origem, o método e os IDs/revisões dos valores que a cobrem. É metadado físico; o texto original permanece no registro auditável. Essa decisão só vale enquanto todas as revisões, estados ativos, escopo e pertencimento ao mesmo item/perfil permanecem válidos. Uma referência excluída ou fora do percurso visível não cobre outra. Dependências encadeadas são recusadas conservadoramente.

O aplicativo omite a repetição na leitura e na edição cotidiana, mas mantém o original no histórico e nos controles de privacidade. Um rascunho antigo sobre esse original continua visível e editável. Não há concessão de direitos, cópia de grants nem mudança no contrato MCP. A decisão administrativa pode ser revertida removendo apenas esse metadado. Não se presume equivalência pelo nome: casos ambíguos ou conteúdo único permanecem visíveis.

A alteração editorial e a consolidação conferida são transacionais e idempotentes, com condição de revisão, identidade e hash dos valores. A reconciliação verifica todas as tabelas Um e cada vínculo original; somente os metadados declarados podem mudar. Backup, restauração restrita e rollback anterior a novas escritas fazem parte do gate. Uma mudança concorrente nos dados impede a aplicação do plano, sem descartar os originais.
