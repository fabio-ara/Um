# Histórico de mudanças

## 0.0.1 · Android 37

- As telas aproveitam mais espaço no computador. Conexões segue a largura da navegação e usa os mesmos filtros de Meus registros.
- Os painéis mantêm a posição ao abrir uma seção. O conteúdo rola dentro do painel, e o botão de fechar fica ao alcance.
- A Conta, os formulários e os botões compartilham tamanhos e espaçamentos. As anotações usam nomes legíveis.
- Carregar fichas preserva os campos em edição. Época ou hábito usa um único campo para o nome da ocasião.

## 0.0.1 · Android 36

- Estudar, Meu repertório, Conta e o leitor de cursos compartilham o cabeçalho e a navegação. O editor guarda o rascunho ao trocar de área.
- Os perfis ocupam a largura do formulário. A Conta reúne as permissões de cada aplicativo em um só lugar e diferencia a retirada de acesso ao repertório da desconexão da conta.
- O tema pode mudar sem fechar a edição. A opção de retomar a remoção de arquivos aparece quando há pendências.

## 0.0.1 · Android 35

- A marca ॐ Um fica no centro da tela, inclusive no repertório e no leitor de cursos.
- As duas etapas de autorização seguem o desenho da entrada. Novas conexões abrem a interface atual mesmo quando outra aba conserva uma versão anterior para uso offline.
- Pedidos de autorização encerrados orientam a iniciar uma nova conexão.

## 0.0.1 · Android 34

- Editor de relatos e eventos com versões, marcas, fichas, ligações, rascunhos e mapa.
- Contrato único para operações do aplicativo e do MCP, com autorização pessoal separada da preparação de uma disciplina.
- Estudo por edição, perguntas sobre o que falta esclarecer e seleção de trechos com retirada dos derivados.
- Instalação vazia e transformação transacional da estrutura anterior. O corte requer validação específica no ambiente de destino.
- Numeração pública reiniciada em 0.0.1. O Android mantém a identidade de distribuição e avança para o código 34.

As entradas a seguir conservam a numeração original de cada entrega.

## 0.10.1 — publicada em 15 de dezembro de 2026

Entrada direta, abas Estudar e Meu repertório e ações com nomes visíveis. Escrita livre junto da coleção, busca autorizada com paginação consistente, catálogos acessíveis vazios, vínculos contextuais e retomada explícita. Preparação com escolha/adaptação de trecho, prévia exata e revogação. Preservação de legado, histórico, conflitos e offline. [Provas e disponibilidade](docs/simplificacao-0.10.1.md).

## 0.10.0 — 15 de dezembro de 2026

Escrita livre, história única em todos os caminhos, vínculo contextual com retorno à seleção e à rolagem, original e procedência por trecho. Conta → Meu repertório abre diretamente os temas, sem retomada involuntária. Comandos por ícones acessíveis preservam conteúdo e rótulos. Importação privada com prévia, repetição idempotente e desfazer conservador; edição offline, conflitos e migração aditiva. O autor recebe somente a versão e finalidade autorizadas, com retirada de derivados após alteração da fonte. [Identidade publicada e provas](docs/repertorio-historias-v2-provas.md).

## 0.8.1 — recuperação de erro ao trocar de categoria

Uma falha temporária de consulta não pode apresentar referências da categoria anterior sob um título novo. A lista agora informa que não pôde ser consultada e permite tentar novamente, sem apagar referências ou rascunhos. A correção também evita reapresentar histórico de outro detalhe durante uma falha. Duas regressões verificam o erro na consulta de versão e na consulta da lista, além da recuperação.

## 0.8.0 — repertório concreto

A identidade e a disponibilidade da versão distribuída estão em [Estado atual](docs/estado-atual.md). Esta seção descreve a alteração de funcionamento.

- Dez temas com inventário plural; 33 coleções de perguntas específicas. A última linha preenchida é incluída ao continuar. Vírgulas não dividem nomes e homônimos permanecem referências distintas.
- Aprofundamento facultativo na mesma tela: marcar um aspecto revela seus campos. Um aspecto sem detalhe permanece uma declaração parcial.
- **Continuar** navega mesmo sem resposta ou alteração. Rascunho, confirmação e sincronização têm estados distintos; busca, retorno, pausa e retomada conservam o contexto.
- Autorização por informação e revisão, com retirada de derivados pertinentes. Identificação autorizada não libera outros campos ou nomes em metadados.
- Migração aditiva preserva QFP, repertório anterior, cursos, progresso, prompts, autenticação e outros produtos. Não há novo reset.
- Guia de autoria explica o novo contexto sem substituir os dois prompts amadurecidos. Manuais, banco legível, contratos, privacidade e bibliografia acompanham a implementação.

## 0.7.1 — 7 de dezembro de 2026

Correção do leitor: atividades de aplicação conservam tabelas e contexto necessário na revisão; recuperação mantém a explicação oculta até a tentativa. [Relatório e identidade publicados](docs/repertorio-guiado-0.7.1.md).

## Versões anteriores

Consulte [Estado atual e histórico](docs/estado-atual.md) e os relatórios datados. Resultados de campanhas anteriores não equivalem a testes executados nesta revisão.
