# Contrato do repertório natural

> **Estado do contrato:** implementação em andamento em 9 de dezembro de 2026, a partir do código público do checkout. Não é anúncio de versão publicada nem resultado de teste ou aceite. A apresentação 0.8.1 em [repertório concreto](repertorio-concreto-contrato.md) continua preservada como histórico.

O contrato sucede a apresentação de 198 aspectos por uma ficha com um relato e pistas de reconhecimento. O identificador do banco é `UM-REPERTORIO-NATURAL-20261209`; o esquema declarado é `um-natural-repertoire-bank/1` e a versão do banco é `1`. O conteúdo está em `src/natural-bank-data.json`; `src/natural-bank.ts` valida e monta as fichas, e `src/natural-repertoire.ts` aplica a persistência.

## Banco e entradas

| Elemento | Quantidade e regra |
| --- | --- |
| Temas | 10 portas de entrada, mais **Outra referência** como saída livre |
| Receitas internas | 25 modelos de ficha, reutilizáveis por temas diferentes |
| Coleções tema-receita | 32 combinações dos temas + 1 saída livre; não são 33 entrevistas obrigatórias |
| Identificação | Um campo `identity.label` aceita nome, apelido ou descrição de até 20.000 caracteres |
| Relato inicial | Um campo por receita, sem cota de respostas |
| Pistas | Até três por receita; a interface exibe no máximo três e não as persiste como resposta |
| Relações | Facultativas, tipadas, sem pai universal |

As 25 receitas são: `comida`, `preparo`, `musica`, `criador`, `selecao_musical`, `obra_escrita`, `personagem`, `parte_obra`, `audiovisual`, `jogo`, `situacao_jogo`, `elemento_jogo`, `ideia`, `tradicao`, `atividade`, `ferramenta`, `projeto`, `lugar`, `trajeto`, `pessoa`, `experiencia`, `assunto`, `procedimento`, `material` e `livre`. A mesma receita pode ter rótulo e convite próprios em cada tema; `criador` aparece como artista ou banda, autor ou pessoa cujas ideias se conhece, sem transformar esses papéis em uma hierarquia.

As rotas antigas são estruturais. Os 33 identificadores da apresentação concreta são mapeados para a receita e a variante correspondentes; por exemplo, `mus_artistas` chega a `musica.criador` como variante musical, e `liv_obras` chega a `livros.obra_escrita` como livro. O mapeamento não divide texto por vírgula, hífen ou ordem de nomes e não converte uma declaração em fato semântico novo.

## Operações públicas do contrato

| Tarefa | Canal | Objeto e limites relevantes |
| --- | --- | --- |
| `natural_bank` | Consulta pública | Devolve banco e coleções; não lê repertório privado |
| `natural_reference_list` | Aplicativo, perfil autorizado | Busca literal, coleção opcional, `limit` de 1 a 50, padrão 20; devolve IDs excluídos para limpeza local |
| `natural_reference_get` | Aplicativo, perfil autorizado | Referência, identificação, detalhes ativos, legado, privacidade, histórico e época de memória |
| `natural_inventory_save` | Aplicativo, estudante | Lote de até 100 linhas com ID e revisão esperada; identidade estável por UUID; `details` e `privateFields` opcionais por linha permitem confirmar identificação e contexto na mesma transação |
| `natural_details_save` | Aplicativo, estudante | Lote de campos na revisão esperada, com `privateFields`; retira derivados de campos removidos |
| `natural_legacy_save` | Aplicativo, estudante | Edita um relato legado na revisão própria, sem reinterpretar o conteúdo |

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

O snapshot preserva o enunciado e o significado de origem. O legado aparece como **O que você já contou**; um relato antigo pode ser editado sem preencher um aspecto novo por inferência. Uma mudança de identificação retira dependências pertinentes; excluir a referência inativa o histórico e retira derivados controlados pelo Um. Relações entre referências não liberam componentes que não foram selecionados.

O workspace local `natural-workspace:1` é particionado pelo acesso e perfil existentes. Ele guarda rota, linhas, rascunhos, revisão-base e intenções pendentes. A confirmação recupera `operationId` no armazenamento de operações; uma intenção antiga não é rebaseada silenciosamente para parecer resposta ao banco novo. A memória `natural_inventory_save` limita o lote a 100; a listagem usa a paginação menor descrita acima, que não deve ser confundida com a paginação de 100 do plano autoral.

## Critérios de aceite, ainda não executados

A implementação deve demonstrar: dez temas e entrada livre navegáveis; lista com várias linhas, inclusive a última em edição; nomes iguais não fundidos; ficha com relato breve e até três pistas sem checkbox; relações opcionais e papéis preservados; retirada e revisão de vínculos; legado recuperável; privacidade por campo ou linha; rascunho e recibo distinguíveis; conflito recuperável; retomada online/offline; e ausência de IA entre perguntas. Esses critérios correspondem às dimensões D01-D08 e D12 da matriz de aceite do pacote, mas sua presença aqui não é resultado de execução.
