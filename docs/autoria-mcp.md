# Autoria e organização pelo MCP

Conecte o cliente ao endpoint `/mcp` com OAuth. A orientação operacional está no recurso `um://assistant/guidance`. Consulte as ferramentas disponíveis e a geração de dados da conta antes de iniciar uma intenção de escrita. O cliente recebe um recibo da operação e deve conferir o conteúdo persistido.

## Acervo pessoal

O titular concede acesso ao cliente em Conta. Há leitura de um relato em determinada revisão, leitura do perfil ou edição. O prazo é de 24 horas. A autorização pode ser retirada antes disso.

- `repertoire_list` e `repertoire_search` aceitam paginação. `repertoire_get` e `repertoire_history` identificam a revisão. Para prosa extensa use `repertoire_read` com a mesma revisão e siga `nextOffset` até o fim.
- Preserve a ordem da evocação e as dúvidas. Formule uma pergunta de cada vez. Diferencie uma expressão, sua ocorrência e a ficha a que ela se refere. Uma sugestão de identidade requer conferência.
- Envie corpos completos e revisões esperadas. Use `repertoire_preview` para conferir o conjunto. Apresente a íntegra do antes e do depois em partes legíveis. Diante de uma correção, atualize o conjunto e refaça a prévia.
- Lotes, exclusões e inclusão de origens exigem prévia. O titular confirma a proposta do cliente no aplicativo. Ela expira em 30 minutos. Use `repertoire_apply` com o mesmo conjunto confirmado. Confira a resposta por nova leitura. `repertoire_cancel` descarta a prévia e `repertoire_undo` pode desfazer escritas ainda reversíveis.

## Curso individual

Em uma conversa separada, consulte a preparação e o contexto autorizado com `preparation_context`. Verifique a disciplina e o recorte do edital. A cada retomada confira as fontes, a autorização vigente, o plano e a última revisão. O conhecimento declarado ajuda a escolher o ponto de partida. Verifique o domínio com uma tarefa.

O capítulo desenvolve o raciocínio. As unidades também devem permitir estudar o assunto de forma autônoma. Identifique a analogia construída, explique a correspondência e seus limites e retire gradualmente a pista. Faça reaparecer o conceito em uma recuperação ativa, um contraste e um problema inédito. Corrija a tentativa com critérios que a pessoa possa aplicar em outra situação.

Antes de publicar, releia as partes salvas, confira a cobertura e os apoios, corrija as divergências e repita a inspeção. Confira a publicação pelo aplicativo do estudante. A retirada de uma autorização exige corrigir os derivados afetados. Retome pelo objetivo preservado e valide a edição corrigida.
