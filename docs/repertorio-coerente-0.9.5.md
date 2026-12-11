# Repertório — revisão 0.9.5

**Publicado em 10 de dezembro de 2026 na web, no backend/MCP e no Android. O aceite obrigatório de compreensão humana permanece pendente.**

O formulário anterior ainda transformava uma introdução antiga em um campo sobre o cadastro. Isso repetia conteúdo da ficha e não ajudava a pessoa a reconhecer o assunto. A revisão remove esse campo quando a redundância foi conferida, preserva seu original no histórico e ajusta títulos em todos os temas. Conteúdo único continua visível, sem reescrita por IA.

| Antes | Depois |
|---|---|
| Introdução repetida como campo permanente | Informação aparece uma vez na ficha; original recuperável no histórico |
| Vozes da letra confundíveis com quem canta | Campo explícito sobre quem fala ou aparece na letra |
| Etapas, contexto ou relações com títulos vagos | Títulos que dizem o assunto: ordem, participantes, lugares e ações |
| Exemplo de culinária parecido com valor salvo | Exemplo identificado por “Ex.:” |
| Cadastro de Outros pede tema adicional | Nome ou descrição e uma lembrança opcional |

O catálogo contém 732 definições; 57 títulos e o agrupamento de 50 assuntos foram ajustados. Personagens, vozes da letra, créditos e ações de uma obra ficam no assunto da obra; companhia de leitura ou escuta permanece entre relações pessoais. Quando uma resposta antiga já informa o contexto, o editor não acrescenta outro campo vazio pedindo a mesma coisa. A origem de cada valor, sua literalidade e seus direitos são mantidos. Uma alteração nos valores que cobrem uma repetição faz o original reaparecer. Uma edição antiga em rascunho continua recuperável.

Revisão independente por DeepSeek na rota direta `deepseek/deepseek-flash`, com código público e exemplos fictícios. O sufixo comercial V4.1 não é atestado separadamente pela ferramenta. Nenhum relato pessoal foi enviado ao worker.

O roteiro de compreensão com uma pessoa que desconhece o modelo continua pendente. A crítica real à versão anterior é evidência de problema, não aceite desta versão. Automação, inspeção por agente e emulador não substituem teste humano, aparelho físico ou auditoria integral de leitor de tela.

## Publicação conferida

| Componente | Evidência |
|---|---|
| Código distribuído | `ebc08c7a313fe45a505aa9531270c9e2e49cef7d`; [PR 41](https://github.com/fabio-ara/Um/pull/41) incorporado em main |
| CI / Pages | [CI 48679038370](https://github.com/fabio-ara/Um/actions/runs/48679038370) e [Pages 48679171719](https://github.com/fabio-ara/Um/actions/runs/48679171719), aprovados no commit exato |
| Web | [Um](https://fabio-ara.github.io/Um/); 15 arquivos servidos iguais ao artefato publicado |
| Backend/MCP | `um-api` v29, versão 0.9.5; 77 arquivos recuperados do serviço iguais ao código revisado |
| Android | [APK 0.9.5](https://github.com/fabio-ara/Um/releases/tag/v0.9.5), código 27; assinatura existente; build, arquivo público e instalação com os mesmos bytes |

SHA-256 do APK: `e58e3e55224db79429854d3d9546dba2dcbe7d39bc85d882790a8dc28405c551`. O commit posterior de documentação não altera os artefatos distribuídos.

## Ensaios funcionais

No navegador publicado, a conta fictícia abriu comida e música antigas, editou uma resposta, recuperou a versão anterior no histórico e voltou à lista. A introdução repetida ficou somente no histórico; respostas gerais continuaram no tema. O espaguete foi cadastrado com três campos e um Salvar e reapareceu uma única vez. Em 320/360/390/430 px, com fonte ampliada a 200%, não houve transbordamento horizontal. [Prova hospedada](repertorio-coerente-evidencias/navegador-publicado.json).

As imagens abaixo usam somente informações inventadas: [comida em 390 px](repertorio-coerente-evidencias/web-comida-390.png), [música em 390 px](repertorio-coerente-evidencias/web-musica-390.png), [espaguete](repertorio-coerente-evidencias/web-espaguete-390.png).

No APK release instalado por atualização no emulador Android 15, uma edição pelo teclado virtual chegou ao servidor e reapareceu após reiniciar o processo. Foco, rolagem e teclado com fonte do sistema a 200% foram inspecionados. A configuração foi restaurada depois. [Prova nativa](repertorio-coerente-evidencias/android-instalado.json) · [Teclado e fonte ampliada](repertorio-coerente-evidencias/android-teclado-200.png) · [Identidade pública e instalada](repertorio-coerente-evidencias/apk.json).

O MCP foi exercitado por cliente HTTP real com OAuth/PKCE: recebeu somente o item autorizado, sem os relatos privados associados; após revogação, o acesso à preparação foi negado. Isso não representa teste na interface Chat/Work. [Prova MCP](repertorio-coerente-evidencias/mcp.json).

## Migração, preservação e regressões

As três migrações e a consolidação revisada foram aplicadas em uma transação com conferência dos registros originais antes do commit. A restauração real, isolada e restrita ao Um, verificou 85 tabelas, 3.051 linhas e 174 chaves estrangeiras. Repetição idempotente e rollback foram ensaiados, inclusive após commit e antes de novas gravações. O mapa de origem e os backups permanecem privados. [Migração](repertorio-coerente-evidencias/migracao.json) · [Restauração](repertorio-coerente-evidencias/restauracao.json).

A comparação final conferiu **3.051 registros originais em 85 tabelas, com zero divergências de conteúdo, versões, direitos e histórico**. Os 92 fragmentos mantêm IDs e pertencimento; somente metadados declarados de significado e cobertura foram alterados. Uma introdução redundante, conferida a partir da correção do usuário, ficou coberta por dois valores já existentes. Nenhum relato foi reescrito, nenhum consentimento ampliado e nenhum reset executado. A limpeza removeu apenas a conta, o perfil e o cliente OAuth identificados como pertencentes ao ensaio. [Reconciliação](repertorio-coerente-evidencias/preservacao.json) · [Limpeza](repertorio-coerente-evidencias/limpeza.json).

**270 testes de domínio/integração e 75 cenários selecionados de navegador foram verificados. Zero regressões observadas nesse alcance**, sem equivaler a uma prova universal. A suíte de domínio passou 267 casos, dois ensaios optativos de Storage/demonstração foram habilitados e passou uma regressão adicional de agrupamento. No lote de navegador, 73 passaram e dois falharam inicialmente: uma espera offline durante o build Android e um recarregamento durante alterações no Vite. Ambos passaram isoladamente, sem mudar código ou timeout; os casos afetados pelas últimas alterações também foram reexecutados. O primeiro job Android do CI encontrou Maven HTTP 429; somente o job que falhou foi repetido e aprovado. [Registro dos testes](repertorio-coerente-evidencias/testes.json).

Os limites de aceite humano, aparelho físico e leitor de tela descritos acima permanecem abertos. Não foram substituídos pela automação.
