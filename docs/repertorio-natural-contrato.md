# Contrato do repertório natural

> **Estado do contrato:** implementado para o Um 0.9.2, em 10 de dezembro de 2026. [Provas e publicação](repertorio-legivel-0.9.2.md). O contrato 0.8.1 em [repertório concreto](repertorio-concreto-contrato.md) permanece como histórico e caminho de compatibilidade.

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
| `natural_details_save` | Aplicativo, estudante | Lote de campos na revisão esperada, com `privateFields` e `legacyPrivacy` por ID/revisão; retira derivados pertinentes, inclusive ao tornar a identidade privada |
| `natural_legacy_save` | Aplicativo, estudante | Edita um relato legado na revisão própria, sem reinterpretar o conteúdo |
| `natural_earlier_list/get` | Aplicativo, perfil autorizado | Respostas avulsas anteriores, sem transformar recusa/omissão em resposta |
| `natural_presentation_save` | Aplicativo, estudante | Associação/separação de apresentação com revisão própria, revisão de origem/destino e época esperadas; não escreve respostas nem grants |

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

## Projeção conservadora e transição

`repertoire-presentation.ts` organiza uma projeção de leitura. A regra automática é deliberadamente estreita: uma declaração RG de cozinha iniciada por “Gosto de…” e uma identificação RC/RN de comida com nome explicitamente correspondente, no mesmo perfil e tema. Só há associação automática com um único destino. Conjunções, negativas, separações ambíguas, identidades duplicadas e homônimos não recebem fusão automática. Não há divisão por vírgula/hífen, remoção de acentos, associação de pessoa a papel ou inferência de experiência.

O cartão redundante é ocultado somente da lista principal. Os IDs, valores integrais, revisões, proveniência, estados, privacidade e grants de origem permanecem intactos. A leitura é idempotente e não grava dados. A ordem das linhas naturais segue sua posição salva; alterar apenas essa ordem usa a revisão agregada da referência e não inventa uma revisão semântica do texto.

Escolhas explícitas ficam em `um.repertoire_read_links`, com RLS de estudante, perfil/origem imutáveis e gatilho que confere o mesmo perfil para origem e destino. Uma escolha registra o ID e revisão do rótulo de destino. Escolha desatualizada não é reaplicada por inferência. Não se permitem cadeias/ciclos de grupos. O epoch de leitura é atualizado sem conceder grants ou alterar cursos. A autoria não consulta essa tabela.

Respostas avulsas QFP e demais registros sem referência continuam em consulta secundária, com estado original; uma associação manual não retira esse caminho de recuperação. A edição grava a resposta canônica escolhida. Edições de fragmentos de outra referência retornam ao grupo de leitura e preservam a privacidade da fonte.

O cliente conserva o workspace existente, seus rascunhos e as intenções imutáveis da fila. Um recibo atrasado limpa somente o rascunho igual ao conteúdo enviado. Edição posterior ao envio fica local; conflitos usam revisão do item e da referência de origem. Um `private_only` novo nunca concede acesso ao autor.

As três migrações de 10/12/2026 criam apenas a estrutura aditiva de apresentação e seus controles. O ensaio sintético e a restauração restrita do snapshot real verificam rollback transacional, restauração física e hashes. Rollback de aplicação pode voltar aos leitores anteriores, pois nenhuma resposta foi convertida. Não se restaura um snapshot por cima de dados novos em produção.

## Verificação

O [relatório 0.9.2](repertorio-legivel-0.9.2.md) reúne resultados efetivamente executados. O [aceite 0.9.1](repertorio-natural-aceite.md) permanece como histórico, não como homologação humana desta navegação. Os testes cobrem lista separada do cadastro, leitura, edição de uma parte, legado, homônimos, associação explícita, privacidade, respostas avulsas, offline, dois aparelhos, fonte e teclado.
