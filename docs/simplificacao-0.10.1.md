# Simplificação do Um — 0.10.1 publicada

Correção sobre `ceb7170bd156ef4eddfa0fb5d146d603de9eb9af`, de 15/12/2026. Publicada na web, no backend/MCP e no Android; fonte dos artefatos `8daa091dc2dd23775fc3820a5ad407c260faeeb7`. Nenhum pacote privado ou dado pessoal foi aberto, importado ou enviado nesta execução. Todos os ensaios usam contas e situações sintéticas.

## Comportamento

A entrada apresenta E-mail, Senha e Entrar, com Criar conta e Usar código. Estudar mostra os cursos, projetos, preparações e questionários pelo nome. Meu repertório abre a pergunta “O que você quer contar?”, o campo de escrita e a coleção. Conta fica em segundo plano; múltiplos perfis exigem uma escolha explícita. A intenção do primeiro toque é preservada durante carregamento e sincronização.

Salvar confirma a entrada e limpa o campo; a entrada aparece uma vez na coleção. Marcar no texto abre Pessoa, Personagem ou Lugar, com busca e criação. Descrições, homônimos, apelidos, animais, personagens sem obra e períodos vagos conservam suas identidades. Renomear uma ficha não altera o original da cena; retirar um vínculo preserva os dois registros. A pergunta para aprofundar um gosto é opcional e dispensável. Título, tema e data não são obrigatórios.

Tudo, Pessoas e personagens e Lugares ocupam a mesma área. Os catálogos vazios permitem cadastrar diretamente. Respostas antigas, gostos, fatos e fichas são consultáveis pela coleção e pelos editores existentes; perguntas específicas ficam em Detalhar por tema. Os mecanismos de histórico, privacidade, rascunho, fila offline, conflito e importação privada permanecem disponíveis. Rascunhos dos formatos anteriores são localizados junto do trecho e abertos diretamente; não é preciso escolher uma versão de formulário. A leitura não confirma nem duplica esses registros.

**U01 substituído:** ações que mudam destino, salvam, compartilham ou excluem têm nome visível. Ícones isolados somente para efeitos inequívocos. Não há dependência de mouse suspenso ou toque prolongado. **N01 atualizado:** Meu repertório abre a área de escrita, inclusive no primeiro carregamento; a antiga grade de temas não é o destino exigido. Os testes de simplicidade e geometria passam a conferir texto visível, foco, toque, largura, navegação e operações.

## Dados e autorização

`repertoire_collection_list` compõe a leitura autorizada antes de paginar. Busca e filtros consideram o conjunto; ordenação usa atualização e identidade estável. Continuação exige a geração observada. Mudança durante a leitura ou entre páginas pede atualização, sem misturar páginas de versões diferentes. Busca não funde nomes. Histórias e detalhes privados só entram na leitura do titular autenticado no aplicativo, nunca no MCP ou em código de estudo.

Não há migration nova nem reescrita de dados existentes. A coleção é uma projeção dos registros atuais. A edição continua usando revisões, gerações e recibos. Referências locais pendentes são recuperáveis mesmo quando a lista geral ainda não foi armazenada. A verificação de sessão por código ocorre sem aguardar consultas de conteúdo, e a reconexão já é observada durante a abertura inicial.

Na preparação, Usar exemplos do meu repertório permite escolher e adaptar um trecho. Guardar versão conserva o rascunho e a identidade da operação; não concede autorização. O titular confere o texto exato, autoriza para aquele curso e pode retirar a autorização. Continuar sem repertório permanece disponível. Prévia e contexto MCP usam a mesma projeção existente; o MCP não ganhou operações de leitura das fichas privadas. Revisões e finalidade continuam limitando o uso derivado.

## Provas

| Jornada | Evidência reproduzível |
| --- | --- |
| Entrada, primeiro toque com atraso, frase, vizinha e pátio, seleção exata, personagem sem relato, correção, retirada de vínculo e rascunho | `tests/simplified-repertoire.browser.ts`, em 360 e 1440 px |
| Resposta antiga, troca de perfil e código restrito | `tests/simplified-scopes.browser.ts`; negativa de acesso conferida pela API real local |
| Busca paginada, identidades e isolamento | `tests/repertoire-collection.integration.test.ts`; 27 registros, páginas de sete, filtros, busca, mudança de geração e negativa MCP |
| Trecho adaptado, prévia igual ao contexto e revogação | `tests/preparation-excerpt.browser.ts` e contratos de divulgação existentes |
| Comida, coautoria, edição direta e preferências | `tests/natural-repertoire.browser.ts`, incluindo offline e confirmação perdida |
| Original, procedência, texto longo, conflito, referência extensível e importador | `tests/repertoire-stories.browser.ts`, exclusivamente fixture fictícia |
| Entrada, teclado, toque e ampliação | `tests/accessibility.browser.ts`; leitores claros/escuros e controles com texto |
| Conta, códigos, conteúdo recebido e rotas | `account-isolation`, `code-session-recovery`, `first-access`, `navigation`, `layout`, `frame` e `simplicity` |
| Histórico, temas anteriores e resposta offline | `repertoire-history`, `repertoire-offline`, `repertoire-coherent` e `repertoire-continuity` |
| Rascunhos locais de formatos anteriores | `tests/simplified-drafts.browser.ts`; abertura direta, retorno, preservação e confirmação sem duplicação |
| Android instalado | `scripts/prove-simplified-android.ts`; emulador Android 16/API 36, teclado nativo, Voltar, 200%, edição offline, morte de processo, reconexão e leitura de conferência |

Suíte de domínio/integração: **283 testes, 281 aprovados, zero falhas, duas dispensas opcionais preexistentes**. **59 cenários selecionados de navegador aprovados**, com retestes das falhas corrigidas; não é uma execução integral de todos os testes de navegador históricos. TypeScript e compilações web/Android conferidos. O recibo local relaciona as execuções e os artefatos. Capturas e logs ficam em `.local/simplification-proofs/`, ignorados pelo Git. Capturas usam Playwright/ADB nativos, sem downloads pela interface.

`scripts/prove-distinct-courses.ts` prepara, produz, revisa e publica apenas em ambiente local isolado três edições: figurinhas, bilhetes e nenhuma referência pessoal. A versão autorizada é “Eu trocava figurinhas”; quem estava presente e o lugar ficam fora da prévia e do MCP. A consulta real sobre 7, 7 e 12 retorna 7 e 12 e conserva três linhas. O conteúdo explica o limite da comparação, retira pistas e aplica a distinção a dados diferentes. A próxima atividade só muda após autorização de evidência de estudo; retirada dessa autorização bloqueia novo acesso. Não se afirma eficácia pedagógica ou aprendizagem observada.

## Revisão e limites

Workers DeepSeek 4.1 Flash, via `deepseek/deepseek-flash` do provedor direto, trabalharam sem contexto herdado, somente com código público e casos fictícios. O coordenador integrou as alterações e executou as provas. Revisões independentes identificaram riscos de persistência do trecho e paginação, tratados com rascunho durável, recibo e geração. A revisão de pixels, sem legenda explicativa, apontou a proximidade entre “Detalhar” e “Detalhes”; as ações passaram a “Responder uma pergunta” e “Opções da lembrança”, e Salvar ganhou destaque. Uma captura vazia da entrada foi rejeitada e refeita após esperar a tela. A revisão seguinte motivou destaque em Entrar e a colocação do estado de rascunho antes da coleção, ao lado da escrita. Os alvos foram medidos em pelo menos 44 px; a estimativa visual de tamanho menor não se confirmou. A revisão da recuperação motivou uma lista local por carregamento, comparação independente da ordem das propriedades e distinção de versão local ainda não conferida offline.

Não houve observação por uma pessoa, aparelho Android físico nem auditoria integral com leitor de tela. O aviso preexistente de tamanho do bundle continua. Esta correção atualizou GitHub Pages, backend/MCP hospedado e APK público. Não publicou curso real e não repetiu incorporação pessoal. A publicação foi autorizada posteriormente pelo titular e conferida com conta e dados fictícios. Identidades, canais, provas hospedadas e ponto de continuidade estão em [continuidade 0.10.1](continuidade-0.10.1.md).

## Conferência local

Web em `http://127.0.0.1:4419/`. Bundle em `.local/simplification-build/`; APK debug 0.10.1, código 29, em `android/app/build/outputs/apk/debug/app-debug.apk`. O pacote usa o backend local e não substitui o aplicativo público. O arquivo `.local/simplification-proofs/receipt.json` registra o commit integrado, hashes e limites.
