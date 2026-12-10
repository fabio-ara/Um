# Repertório natural e memória planejada

> **Estado:** guia do comportamento em implementação no checkout, em 9 de dezembro de 2026. A versão distribuída continua sendo a 0.8.1. Disponibilidade na web e no APK, migração de dados e aceite ainda dependem das evidências de entrega.

O repertório natural foi reorganizado para começar pelo que a pessoa já reconhece. Você pode guardar nomes, apelidos ou descrições curtas e contar, em linguagem própria, um detalhe que lembra. O contexto e as relações são facultativos: não há quantidade mínima de referências, nem uma entrevista obrigatória para cada item.

O banco tem dez temas e vinte e cinco receitas internas de ficha. Uma receita é um modelo de dados reutilizado por um ou mais temas; ela não aparece como etapa obrigatória. Os dez temas abrem as seguintes entradas principais, e as demais opções aparecem como outro tipo dentro do mesmo tema:

| Tema | Entrada principal | Outros tipos disponíveis |
| --- | --- | --- |
| Cozinha e comida | Comida e ingrediente | Receita ou modo de preparar |
| Música | Música | Artista ou banda; Álbum, playlist ou seleção |
| Livros e histórias | Livro, história ou texto | Autor; Personagem; Passagem, cena ou episódio |
| Filmes e séries | Filme, série ou outra obra | Ator, diretor ou outro artista; Personagem; Passagem, cena ou episódio |
| Jogos | Jogo ou brincadeira | Situação, partida ou estratégia; Peça, recurso ou elemento de jogo; Personagem |
| Ideias, filosofia e tradições | Ideia, pergunta ou palavra | Livro, história ou texto; Autor ou pessoa cujas ideias conheço; Tradição, prática ou celebração; Passagem, cena ou episódio |
| Atividades e trabalho | Atividade ou rotina | Ferramenta ou aplicativo; Projeto ou criação |
| Lugares | Lugar ou estabelecimento | Caminho ou trajeto |
| Pessoas e experiências | Pessoa ou grupo | Ocasião ou experiência |
| O que já estudei | Assunto ou conceito estudado | Procedimento ou técnica; Curso ou material de estudo |

**Outra referência** permanece como saída livre. Ela não exige escolher um décimo primeiro tema nem encaixar o registro em uma categoria que você não conhece.

## Listar nomes é suficiente para começar

Abra um tema e escreva uma referência por linha. Uma linha pode conter apenas o nome, ou uma descrição como “O pão que faço na frigideira”. Vírgulas e hífens não separam referências automaticamente, porque essa divisão inventaria título, artista, autor ou ingrediente sem que você os tenha informado. Homônimos recebem identidades distintas e não são unidos pelo texto em comum.

**Continuar** inclui as linhas não vazias, inclusive a última que ainda esteja aberta para edição. Linhas vazias são ignoradas. Uma lista vazia também pode ser encerrada, sem preencher cota, indicar desconhecimento ou justificar por que o tema não interessa.

Em **Contexto (opcional)**, junto de cada linha, você pode acrescentar culinárias, autoria, artistas ou outra relação própria daquele tipo. A lista e a ficha usam o mesmo valor. Para repetir um contexto, selecione explicitamente as linhas que devem recebê-lo e escolha **Aplicar contexto às linhas selecionadas**. Confira os rótulos antes de continuar: linhas acrescentadas depois ficam independentes. A confirmação guarda nomes e contextos juntos; um conflito conserva o rascunho para comparação.

Depois de salvar, a lista permite abrir uma referência, buscar pelo nome já guardado e acrescentar outras. **Outro tipo neste tema** altera a ficha para uma entrada adequada, sem criar um segundo card para o mesmo registro. A lista do aplicativo é consultada em páginas de até 20 itens; o contrato do servidor aceita no máximo 50 itens por consulta.

## Um relato breve, com pistas opcionais

Cada ficha apresenta um convite concreto e, quando útil, até três pistas curtas. Em Música, por exemplo, as pistas podem apontar para som ou instrumento, letra ou voz e situação de escuta. A pessoa pode usar uma, todas ou nenhuma e contar uma única lembrança que reúna vários desses pontos.

| Ficha | Convite inicial | Pistas possíveis |
| --- | --- | --- |
| Comida e ingrediente | O que você gosta ou reconhece em {name}? | Sabor ou textura; ingrediente ou preparo; uma ocasião |
| Música | O que chama sua atenção em {name}? | Som ou instrumento; letra ou voz; situação de escuta |
| Livro, história ou texto | Que acontecimento, personagem ou ideia dessa obra você lembra? | Personagem ou ação; passagem ou ideia; jeito de contar |
| Filme, série ou outra obra | Que cena, personagem, som ou imagem você lembra de {name}? | Cena ou personagem; som ou imagem; como conheci |
| Jogo ou brincadeira | Que jogada ou situação desse jogo você consegue contar? | Uma jogada; regra em contexto; peça ou recurso |
| Atividade ou rotina | Como costuma acontecer essa atividade? | Uma etapa; algo usado; como confiro |

As pistas abrem ajuda curta e não são caixas de conhecimento. Elas não são gravadas como resposta, não precisam ser marcadas e não formam uma sequência de perguntas obrigatórias. O relato é um único campo por ficha, mesmo quando reúne uma etapa, uma ocasião, uma comparação e o significado que a pessoa atribui ao item.

“Breve” é uma orientação editorial para facilitar o uso. O armazenamento aceita até 20.000 caracteres por texto, preservando uma narrativa longa quando ela já existir; esse limite técnico não é uma meta de escrita e não autoriza inferir capacidade a partir do tamanho do relato.

## Relações têm significado próprio

Dar um nome é suficiente para identificar a referência, mas não demonstra uma relação. Quando quiser, você pode indicar, por exemplo, que uma música tem intérprete, compositora e compositor em papéis diferentes; que uma obra tem autoria e coautoria; que uma personagem aparece em mais de uma obra; ou que uma comida pertence a mais de uma culinária. O papel pertence ao vínculo com aquela obra ou gravação, não à identidade global da pessoa.

Usar uma pessoa, obra, jogo ou lugar como contexto é diferente de inventar uma biografia. A aplicação conserva o que foi declarado, como “ligação não informada”, sem transformar artista em autor ou personagem em pessoa real. Consulte o [contrato do repertório natural](repertorio-natural-contrato.md) para a lista completa de relações e operações.

## Privacidade, rascunho e retomada

Em **Editar ficha → Privacidade e histórico**, é possível manter somente para você a identificação, os campos preenchidos ou linhas específicas de uma relação. Guardar uma referência não a envia ao ChatGPT: a preparação precisa ter destinatário, finalidade e itens autorizados. Uma relação ou um detalhe novo não herda autorização anterior.

O rascunho fica no aparelho e é separado da confirmação do servidor. “Rascunho guardado neste aparelho” ainda pode aguardar sincronização; “Detalhes confirmados” indica que o servidor recebeu a operação. Se a referência mudou em outro aparelho, o rascunho é preservado para comparação com a versão atual, em vez de ser sobrescrito silenciosamente. Retirar uma referência desativa seus derivados controlados pelo Um; cópias já levadas a uma conversa externa seguem o ciclo daquele serviço.

## O plano de memória melhora a autoria

Antes de escrever novas telas, a autoria de concursos precisa persistir uma matriz do escopo, os objetivos, os alvos exatos e suas fontes e versões. O plano escolhe apoio para cada alvo e registra por que ele ajuda, quais confusões precisa distinguir e como ocorrerá a recuperação sem pista reveladora. Isso acontece no servidor e não vira um formulário a preencher pelo estudante.

A presença de referências pessoais não cria cota nem torna o curso completo. Uma única relação reconhecível pode esclarecer vários objetivos; um tema com várias referências pode não ter nada pertinente a um tópico. Quando o repertório não ajuda, a autoria usa explicação, contraste ou exercício autossuficiente com a mesma cobertura curricular.

O método é escolhido pela combinação de **finalidade, disciplina e objetivo**. Em concurso, uma regra exata pede recuperação da formulação, condições e exceções; um procedimento pede rastreamento e aplicação; uma discriminação pede contraste entre alternativas próximas. Em integração pessoal, a compreensão e o contexto têm prioridade. Essas orientações não são uma tipologia psicológica nem uma garantia de retenção. Veja o [contrato do plano de memória](plano-memoria-contrato.md).

## Limites desta atualização

Este guia descreve o comportamento pretendido a partir de `src/natural-bank.ts`, `src/natural-repertoire.ts`, `src/memory-plan.ts`, `src/memory-plan-contract.ts` e da especificação editorial autorizada. Ele não registra teste, migração, publicação, uso real nem avaliação de aprendizagem concluídos. A carga de mil alvos descrita no contrato é um ensaio de engenharia, não uma previsão do tamanho de um edital.

As [198 decisões editoriais](repertorio-natural-auditoria.md) identificam os aspectos retirados e seus destinos opcionais. A projeção mantém a origem; não redistribui frases por inferência.
