# Autoria orientada à compreensão — 29/11/2026

O uso real revelou que instruções gerais de clareza não impediam a produção de
resumos com conceitos acumulados e ligações omitidas. A revisão por tela podia
enumerar termos e repetir uma avaliação favorável sem examinar como o texto ensina.
Isso reabre a avaliação da qualidade pedagógica do fluxo; as evidências anteriores
de transporte, autorização e publicação não demonstram a qualidade de cursos futuros.

Os padrões pedagógico e editorial passam à revisão 3, com exemplos sintéticos de
aceitação e rejeição, limites para inferências diagnósticas e coleta opcional de
pessoas, lugares e experiências significativas. O critério é preservar as relações
necessárias à compreensão, sem impor uma quantidade fixa de palavras ou conceitos.

O MCP entrega instruções de coleta em `profile_context` e `course_prompt_get`, e
perguntas de revisão em `course_prompt_get`, `course_draft_get` e cada página de
`course_review_read`. Guias são orientações operacionais atuais, identificadas por
versão; o par de prompts efetivamente aplicado permanece no snapshot da edição.
Não há modelo de IA no aplicativo, mudança na interface ou certificação semântica
automática por preenchimento de campos. O autor deve examinar o conteúdo real.

A migração insere somente os dois novos padrões. Preserva os padrões anteriores,
as substituições da conta, os rascunhos, os pareceres e os cursos publicados.
Uma edição nova pode adotar os padrões atuais deliberadamente; a anterior continua
disponível durante a preparação. Respostas opcionais ausentes não são preenchidas
pela IA nem interpretadas automaticamente como recusa.

## Validação do delta de código

- Tipos, build web e verificação Deno aprovados.
- Sete testes focais aprovados, sem skips: coleta opcional, releitura paginada,
  retomada, recibos, prompts, publicação atômica e preservação dos controles existentes.
- Suíte geral: 104 aprovados, zero falhas, dois testes com ativação explícita.
  Storage real foi executado separadamente e aprovado. O outro depende da antiga
  demonstração de humanidades, removida na limpeza solicitada; não foi recriado
  nem usado como evidência desta alteração.
- Dois testes de navegador Chrome aprovados: questionário com rascunho/retomada e
  percurso com índice, abas, fontes, feedback, revisão, marcação e acesso offline.
- Clone local de base preenchida: atualização revisão 2→3 preservou exatamente
  personalização, rascunho, publicação e respostas. Corpos/hashes canônicos conferidos;
  execução duplicada falhou sem novas linhas; hash incorreto e escrita/exclusão pelo
  papel autenticado foram recusados.
- Cliente MCP HTTP/OAuth real confirmou descoberta e entrega dos novos guias.

Essas provas verificam engenharia e compatibilidade. A qualidade pedagógica deve
ser avaliada no conteúdo salvo, em sua revisão exata; nenhum build ou contagem de
testes substitui esse exame. Evidências de cursos pessoais permanecem privadas.
