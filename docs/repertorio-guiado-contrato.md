# Contrato do repertório guiado

Contrato publicado no Um 0.7.0 em 7/12/2026, como evolução aditiva da versão 0.6.0. Complementa [cursos e MCP](cursos-mcp.md); não cria outra integração, fila ou sistema de autoria.

Após a reconciliação, a tela relê os recibos antes de sobrepor respostas locais ao resultado do servidor. A mensagem de espera muda para “Respostas sincronizadas” somente quando todas as operações da referência estão confirmadas; conflitos não recebem esse estado. O controle de conexão também avisa a tela ativa da conclusão da sincronização, sem exigir recarregar ou avançar uma pergunta.

## Identidade e persistência

O banco `UM-REPERTORIO-GUIADO-20261207`, versão 1, conserva 129 perguntas e dez temas. `src/guided-bank-data.ts` contém o acervo editorial do pacote; `src/guided-bank.ts` valida tipos, alternativas, dependências e ausência de ciclos. A mesma função de elegibilidade roda no cliente e no servidor. Versões de pergunta são positivas e começam em 1; o enunciado efetivamente apresentado, incluindo variante, acompanha a resposta.

`um.guided_references` identifica cada instância por UUID e perfil. As respostas continuam em `um.memory_items`, vinculadas por chave `RG:<referência>:<pergunta>:<versão>`. Nome e posição na lista não fazem parte da identidade. `guided_answer_history` guarda revisões anteriores, acessíveis apenas ao estudante; a exclusão apaga os valores e o histórico pertinente. As migrações são aditivas: não convertem QFP, não reiniciam dados e não alteram Auth. O banco recusa também transformar por `UPDATE` uma resposta legada em guiada.

Rascunhos ficam no armazenamento local existente, particionado por conta/acesso e perfil, em `guided-workspace`. Não são `memory_save(state=draft)`, não aparecem no contexto autoral e não retiram derivados ao digitar. As confirmações usam a fila e os recibos existentes. Uma referência é criada na transação da primeira confirmação; abrir um cartão não faz escrita semântica no servidor.

## Operações

| Tarefa | Canal e finalidade |
| --- | --- |
| `guided_bank` | Consulta do banco público, sem respostas pessoais. |
| `guided_reference_list` | App: coleção paginada, busca, tema e declarações atuais daquele tema. |
| `guided_reference_get` | App: respostas, histórico, privacidade e época para uma referência autorizada. |
| `guided_answer_save` | App: confirmação com operação, item, referência, banco/pergunta/variante, revisão e época esperadas. |
| `guided_reference_privacy` | App: controle da referência inteira, com retirada de grants e derivados quando muda. |
| `guided_reference_delete` | App: exclusão da referência, valores, histórico e derivados; o marcador impede replay de criação. |

Código de estudo só recebe o acesso previsto para seu perfil. O MCP não responde pelo estudante e não enumera referências privadas. O autor recebe `preparation_context`, com grants exatos por resposta, revisão, destinatário, autor e finalidade. `guided_memory_eligible` participa dos controles de grants, contexto e derivação; um rascunho publicado posteriormente continua sujeito à revalidação existente. A exportação própria inclui referências guiadas e histórico.

## Regras semânticas e de concorrência

- `single` contém um ID de alternativa; `multi` contém um conjunto de IDs e, quando permitido, uma alternativa textual própria. Duplicatas, IDs desconhecidos e combinações com alternativa exclusiva são rejeitados.
- Texto é aparado nas extremidades; múltiplas escolhas são ordenadas como conjunto. Essa igualdade explícita permite no-op, depois dos controles de identidade/revisão/época. Não há comparação aproximada por IA.
- Condições admitem `all`, `any`, `equals`, `includes` e `answered`. Só veem confirmações na referência atual ou a declaração atual do tema no mesmo perfil. Uma ausência recente prevalece sobre uma resposta antiga.
- Mudanças de ramo conservam respostas históricas, mas as tornam inelegíveis para uso incompatível. Uma resposta à variante “sequência” não vira resposta à variante “relação”.
- A criação local usa IDs estáveis; a fila ordenada confirma a referência antes dos detalhes. Uma resposta pendente bloqueia apenas sua própria edição. Recibo perdido é recuperado pela mesma operação.
- Um conflito conserva o rascunho para comparação. Respostas excluídas não podem voltar por filas antigas; tombstones retiram rascunhos locais pertinentes ao reconectar. Reset e encerramento explícito do acesso conservam os controles de limpeza já existentes.

Os testes focais estão em `tests/guided-bank.test.ts`, `tests/guided-repertoire.integration.test.ts` e `tests/guided-repertoire.browser.ts`. A existência desses arquivos não certifica toda a matriz de aceite: publicação, Android, host MCP real e revisão editorial têm evidências próprias.

## Compatibilidade e distribuição

As migrações `20261207132657_guided_repertoire.sql`, `20261207133603_guided_reference_privacy.sql` e `20261207153108_guided_identity_guard.sql` preservam respostas QFP e seus vínculos. Clientes anteriores continuam com suas operações; o servidor rejeita o uso de `memory_save` para uma chave guiada. Instâncias guiadas usam seu contrato próprio, inclusive quando o rascunho foi iniciado sem rede. Colisão de identificador retorna conflito recuperável, sem revelar ou alterar outra referência.

No Android, uma indicação de rede disponível não garante que a API seja alcançável. Uma referência nova já conhecida localmente pode continuar após falha de transporte; recusa de autorização não é tratada como modo offline. Ao reconectar, época, revisão e permissões são verificadas antes do envio.

O ensaio de migração em `scripts/prove-guided-migration.py` cria bases locais isoladas, aplica as três migrações, compara dados/objetos e restaura um dump sintético. Ele não é um comando de migração de produção. Os gates e o alcance efetivamente verificado estão no [relatório da entrega](repertorio-guiado-0.7.0.md).
