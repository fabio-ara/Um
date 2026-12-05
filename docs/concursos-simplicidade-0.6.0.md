# Concursos, simplicidade e personalização — 0.6.0

Registro da revisão iniciada em 5 de dezembro de 2026. **A versão 0.6.0 está publicada para verificação final.** Web, backend e APK foram conferidos. Autoria real no ChatGPT, retomada em nova conversa e limpeza delimitada permanecem em execução; a publicação técnica não encerra esses critérios. Consulte também o [Estado atual](estado-atual.md).

## 1. O que muda

O estudante segue **Início → Concursos → concurso e cargo → disciplina → edições → índice**. Pedido, perguntas e curso pertencem à mesma disciplina. O cartão da edição pronta abre o estudo. Estudos anteriores e integração pessoal continuam acessíveis pela Conta; não formam um catálogo concorrente na entrada.

O repertório apresenta uma pergunta facultativa por etapa. Respostas anteriores ficam em uma consulta separada. É possível retomar rascunhos, manter um envio pendente intacto e seguir para outra pergunta. Omissão, desconhecimento e recusa permanecem distintos. Nenhuma preferência ou autorização vem marcada de antemão.

Um relato com vários nomes pode ser dividido em referências somente após confirmação. O relato original é preservado. Cada referência tem familiaridade e autorização próprias; o estudante conhece o autor e a finalidade antes de compartilhar. Salvar o mesmo conteúdo e a mesma privacidade conserva revisão, autorização e material publicado.

Os prompts pedagógico e editorial maduros foram preservados e receberam responsabilidades explícitas de investigação, personalização relacional e revisão. As edições de validação selecionaram deliberadamente a versão atual e conferiram o par realmente salvo. Explicar a partir de uma referência familiar exige uma relação útil, um conceito preciso, seus limites e aplicação em outro contexto; trocar nomes não basta.

## 2. Pilotos e revisão do conteúdo

O escopo confirmado é **Informática — Conhecimentos Básicos**, para **Analista de Tecnologia da Informação — Sistemas (Q)** da CETESB. Foram consultados o edital de abertura, o Anexo III e a retificação de calendário na [página oficial da FCC](https://www.concursosfcc.com.br/concursos/cetes126/index.html). Banco de Dados não foi usado como substituto da disciplina inteira.

Há três cursos completos no ambiente isolado: A parte de preparos e receitas sintéticas; B usa repertório contrastante de apresentação e organização de um espetáculo; C não pressupõe repertório pessoal. Todos cobrem os mesmos nove assuntos, em 90 telas cada, com 28 atividades. Esses números descrevem os pilotos: não são quota de conteúdo do Um.

As 270 telas, os gabaritos, os retornos e as fontes foram relidos na revisão salva. A coordenação rejeitou pareceres iniciais favoráveis após encontrar 37 problemas materiais, incluindo relações decorativas, exemplos que entregavam a resposta e saltos de explicação. Os trechos foram corrigidos, recuperados novamente e submetidos a novas inspeções. O piloto A foi percorrido integralmente pelos controles do leitor em Chrome DevTools MCP: nove assuntos a 100%, 28 atividades conferidas e rodapé estável em 390 × 844 CSS px.

Os exemplos e os dados de teste são fictícios. Essa prova demonstra funcionamento e qualidade examinada dos materiais; não mede aprendizagem, satisfação ou memorização do titular. O futuro curso pessoal depende de respostas novas dadas por ele no Um.

## 3. Verificações realizadas

Foram exercitados banco e autorização reais no ambiente isolado, concorrência, recibo perdido, no-op, revogação, referências separadas, transferência, reconstrução de cache, abas duplicadas, progresso próprio por edição, recuperação sem gabarito antecipado e estudo conjunto com três estudantes independentes.

O gate de domínio executou 170 casos: 167 passaram de imediato, uma falha de exportação foi corrigida e passou no recorte repetido, e os dois testes condicionais foram executados separadamente com Storage real e legado habilitados. A exportação agora conserva também a revisão da separação de referências, mantendo a igualdade verificada com a memória consultável.

No navegador foram conferidos o percurso novo, repertório por etapas, rascunhos offline, correção de respostas, acesso por código, revogação, transferência, fontes, imagens reais, listas, tabelas, código, fórmulas acessíveis, zoom/fonte ampliada e larguras de 320, 360, 390, 480 e desktop. Os testes antigos foram adaptados à nova hierarquia, preservando as asserções sobre direitos, progresso, leitura e continuidade.

## 4. Preservação e limpeza

A campanha autorizada tem corte e manifesto fixados antes da implementação. O mecanismo foi testado com dados sintéticos: proteção transacional, preservação de revisões posteriores ao corte, rejeição de filas antigas, retomada por recibo, conservação de Auth e fontes compartilhadas. **A limpeza do titular ainda não foi executada**: depende da conferência da publicação e dos clientes.

Sem conexão, um aparelho não conhece revogações posteriores. Ao reconectar, o Um confere a autorização e retira cópias controladas. Intenções locais posteriores ao corte podem ser conservadas em conflito para consulta; não são reenviadas automaticamente com uma autorização nova. Cópias exportadas e aparelhos permanentemente desconectados não são declarados apagados.

## 5. Documentação, modelos e identidade

Os [guias](README.md), o [manual](manual.md), a [revisão de literatura](revisao-de-literatura.md) e a [bibliografia](referencias.md) integram esta revisão. Pesquisa publicada, decisão de produto e hipótese a validar permanecem distintas. Consulte os [exemplos relacionais sintéticos](exemplo-de-percurso.md) e as orientações de [preparação](preparar-cursos.md), [repertório](perfis-questionarios.md) e [dados](dados.md).

O host resolveu a coordenação como `gpt-6-astra`, esforço `ultra`, e os workers pela rota `deepseek/deepseek-flash`, retornando `deepseek-flash`. Workers propuseram e revisaram recortes delimitados; a coordenação integrou, corrigiu e validou. Parecer de worker não foi tratado como aprovação humana ou teste executado.

| Componente | Identidade efetivamente conferida |
| --- | --- |
| Web e APK 0.6.0 | `b2b52427460de5653ef19f04fdbf6df959e58232`, PRs 25 e 26 integradas; Pages `47542137580` concluído. |
| Código carregado no navegador | `assets/index-BHlpMEpO.js`; sessão anterior atualizada ao fechar e reabrir, conservando o acesso e apenas um cache do Um. |
| Backend | `um-api` v19, fonte `95b5d0aff08be7e277d7a3505d1674d6ddafe608`; os ajustes posteriores são de interface. |
| Migração | `um_concursos_simplicidade_060`, versão remota `20261205160223`; 15 migrações ensaiadas antes da aplicação. |
| Prompts | Pedagógico e editorial template 8, recuperados no MCP canônico. |
| APK público | [Um-0.6.0.apk](https://github.com/fabio-ara/Um/releases/download/v0.6.0/Um-0.6.0.apk), 4.057.237 bytes; SHA-256 `86ee18a351190d057e6b6396a21598556b14113a9a546af57a4a2a706eabd0f2`. |
| Assinatura Android | Certificado original SHA-256 `c8006ea50cd05f74af7fffae44259767f49f132fc8be151fa034c48b22999b0e`; versão 16 instalada por atualização em Android 15/API 35 em emulador. |

A confirmação de exclusão foi conferida no APK instalado: cancelar preservou o registro. A prova de interrupção da conexão antes do commit da limpeza também passou: o banco desfez a manutenção e retomou o mesmo manifesto. O Auth permaneceu com as mesmas seis contas, e os hashes das estruturas, funções e permissões dos outros produtos compartilhados permaneceram iguais após a migração. O recibo final da limpeza será acrescentado quando a operação for concluída.

## 6. Minha avaliação geral

As notas finais ainda dependem da publicação, do APK, da autoria no ChatGPT e da limpeza conferida. A tabela registra o estado real desta candidata, sem atribuir “Boa base” por antecipação.

| Dimensão | Avaliação atual | Fundamento e limite |
| --- | --- | --- |
| D01 — Base existente, escopo e compatibilidade | Em validação | Evolução do Um existente; migrações isoladas testadas; promoção ainda pendente. |
| D02 — Simplicidade e clareza da interface | Em validação | Hierarquia única e questionários por etapas exercitados; falta conferir o cliente publicado. |
| D03 — Navegação, abas e geometria | Em validação | Regressões reais no Chrome aprovadas; APK desta candidata ainda pendente. |
| D04 — Conteúdo renderizado e acessibilidade | Em validação | Representações, foco, nomes e fonte ampliada conferidos; não equivale a acessibilidade universal. |
| D05 — Personalização e qualidade das explicações | Em validação | Três pilotos completos inspecionados; não se afirma aprendizagem humana. |
| D06 — Atividades, memorização e feedback | Em validação | 84 atividades revisadas nos três cursos; retomadas e discursivas exercitadas em testes. |
| D07 — Progresso, edições e estudo conjunto | Em validação | Edições independentes e grupo de três pessoas sintéticas testados. |
| D08 — Perfil, integração e memória | Em validação | Referências facultativas, relato preservado e retomada exercitados. |
| D09 — Acesso, privacidade e governança | Em validação | Isolamento/no-op/revogação testados; limpeza real ainda não realizada. |
| D10 — MCP, prompts e continuidade | Em validação | MCP local e snapshots conferidos; novo ciclo ChatGPT da candidata ainda pendente. |
| D11 — Produção integral, inspeção e publicação | Em validação | Publicações integrais isoladas feitas após revisão; promoção hospedada pendente. |
| D12 — Verificação integrada e entrega identificável | Em validação | Evidências locais preservadas; faltam identidades e recibos finais. |
