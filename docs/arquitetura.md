# Arquitetura

O navegador e a WebView Android usam a mesma aplicação. O servidor Node e a função de borda recebem as requisições pelo contrato de `src/http.ts`. O registro MCP é gerado a partir das mesmas tarefas de `src/service.ts`, excluídas as ações reservadas à pessoa no aplicativo. A autorização também é validada ao executar a tarefa.

## Uma escrita de repertório

1. A aplicação reúne os campos em uma alteração tipada e identifica o perfil. O titular pode guardar um rascunho antes de concluir o evento.
2. O serviço resolve sessão, cliente e canal pela identidade autenticada. O banco restringe as linhas ao perfil permitido. A revisão esperada detecta edição concorrente. A geração da conta e do perfil impede a repetição de uma intenção anterior a uma reinicialização.
3. `src/entry-plan.ts` consulta as pontas afetadas, valida as posições e relações, impede ciclos e identifica dependências. Uma ocorrência ambígua volta para esclarecimento.
4. `src/entry-service.ts` refaz o plano sob bloqueio por perfil. O conjunto, as ligações, as versões, a invalidação das projeções e o recibo são gravados na mesma transação. Uma operação repetida com a mesma intenção recupera o recibo. Para alteração de intenção, crie outra operação.
5. O aplicativo relê os registros e atualiza o contexto. Uma alteração local pendente tem estado próprio. O IndexedDB mantém partições por conta e perfil. Ao recuperar a conexão, a fila verifica recibos antes de repetir uma escrita incerta.

## Interfaces

`src/web/main.ts` resolve a conta, o perfil e a navegação. `records.ts` cuida do editor e `connections*.ts` da navegação no mapa. A apresentação do curso e as respostas são independentes do editor. As cores de ação, seleção, aviso e remoção pertencem à paleta de `public/styles-tokens.css`. Textos e nomes acessíveis comunicam a função mesmo sem cor.

A autoria usa exclusivamente o contexto permitido para a preparação. O compartilhamento de uma edição ou código de estudo não cria uma autorização pessoal. Consulte [o contrato](dados.md) e [a integração](autoria-mcp.md).
