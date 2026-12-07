# Repertório concreto — Um 0.8.0 e correção 0.8.1

7/12/2026. O Um 0.8.1 está publicado na web e em APK assinado, com backend compatível 0.8.0. A autoria real, a releitura dos três blocos focais e o estudo foram concluídos. Os 41 critérios da [matriz de aceite](repertorio-concreto-aceite.md) passaram no alcance declarado, incluindo a documentação pública. Não houve reset dos dados pessoais.

## 1. Resultado e uso

Abra [o Um](https://fabio-ara.github.io/Um/) e escolha **Conta → Meu repertório e privacidade**, ou **Meu repertório (opcional)** na preparação da disciplina. Escolha um tema, liste referências e use **Continuar**. Depois, abra apenas a referência que quiser detalhar. Marcar um aspecto revela seus campos logo abaixo, sem trocar de página. Campos vazios, seleção parcial e ausência de alterações não impedem continuar. **Pausar e voltar ao estudo** conserva o rascunho.

Dez temas abrem 33 coleções, com 198 aspectos e 257 campos específicos. Uma descrição basta; vírgulas não dividem nomes e nomes iguais não fundem referências. Não há geração de perguntas por IA nesse percurso. Gostar, lembrar, detalhar e autorizar o envio continuam sendo decisões distintas. O autor recebe pelo MCP somente informações confirmadas e autorizadas para a preparação.

O [guia](repertorio-concreto.md), o [banco integral](banco-repertorio-concreto.md), o [manual](manual.md) e o [contrato](repertorio-concreto-contrato.md) descrevem o funcionamento. As respostas QFP/RG conservam seus enunciados, versões e significado em **Respostas e rascunhos anteriores**.

## 2. Diagnóstico e correções

Na interface anterior, um ensaio sintético reproduziu a mensagem “Resposta confirmada” remanescente de outra pergunta, com a pergunta atual vazia. O botão estava ativo, mas recusava o avanço sem escolher, escrever ou pular. Isso comprova um estado confuso e a necessidade de uma ação de navegação independente; não comprova a causa do botão aparentemente desativado na captura particular do usuário.

O percurso novo separa listar, detalhar, confirmar e sincronizar. A intenção é guardada antes do envio; uma edição posterior não modifica uma operação já pendente. Foram corrigidos também o retorno do histórico ao estudo, o foco ao voltar a uma lista filtrada e a abertura de uma referência durante uma busca em andamento. Testes que falharam antes dessas correções foram repetidos no recorte afetado; os logs originais foram conservados.

A verificação hospedada encontrou ainda uma falha após o limite de consultas: o título mudava de categoria, mas referências anteriores permaneciam visíveis quando a leitura falhava. A 0.8.1 limpa esse estado transitório, informa a indisponibilidade e permite tentar novamente. Dois testes reproduzem as falhas de leitura; a suíte de 18 percursos passou depois da correção. O controle de limite de consultas foi preservado.

## 3. Identidade publicada

| Componente | Identidade conferida |
| --- | --- |
| Fonte revisada | `5923f87385cd7accbfe29d0b5d8c703e56da866e`, integrada em main; cliente 0.8.1. |
| CI e Pages | [CI main 47914926496](https://github.com/fabio-ara/Um/actions/runs/47914926496) e [Pages 47915710827](https://github.com/fabio-ara/Um/actions/runs/47915710827), sucesso. Deploy despachado explicitamente. |
| Web carregada | `index-DkF1YtFu.js`; `build-identity.json` servido com a fonte acima e árvore limpa. |
| Backend | `um-api` v22, runtime 0.8.0, fonte `dd92f1d78850b4e7da6f0f4ad6ba797823ec6aa0`; arquivos recuperados comparados ao estágio revisado. |
| Migração | `20261207184828_concrete_repertoire.sql`, registrada remotamente como `um_concrete_repertoire_080`; aditiva. |
| Banco e prompts | Banco concreto versão 2; perguntas históricas preservadas; templates pedagógico/editorial 8 sem alteração. |
| Android | [APK 0.8.1](https://github.com/fabio-ara/Um/releases/tag/v0.8.1), código 21, 4.113.349 bytes, release com a assinatura existente. |

SHA-256 do APK: `0fd0695c8715a9121564d14674b12a965053c459748da5e969d71267cdcc6257`. Certificado: `c8006ea50cd05f74af7fffae44259767f49f132fc8be151fa034c48b22999b0e`. O arquivo público, obtido por HTTP, é idêntico ao instalado. Documentação posterior não muda os bytes desses artefatos.

A aba web antiga manteve a versão anterior enquanto havia um Service Worker aguardando. Fechar a última aba antiga e reabrir ativou 0.8.0, preservando sessão e rascunho. Não foi necessário apagar dados da origem. No Android, as atualizações 0.7.1 → 0.8.0 → 0.8.1 preservaram a sessão por código e o rascunho antigo. O mesmo procedimento de fechar/reabrir a web ativou 0.8.1 sem limpar armazenamento.

## 4. Verificações e alcance

Passaram 34 testes do banco, sete de integração concreta e sete de integração guiada. A suíte adicional de 113 testes determinísticos passou. No Chrome real, 18 cenários concretos percorreram os dez temas e renderizaram todas as coleções: lote plural, última linha, homônimos, campos opcionais, no-op, falhas de armazenamento/sessão, recibo perdido, concorrência, busca, foco, exclusão e replay offline. Os testes incluem larguras 320, 360, 390, 430 e 1440 CSS px e fonte ampliada.

As regressões focais verificaram acesso por código, QFP/RG anteriores, grupo com três estudantes e quatro cenários do leitor: contexto de aplicação e recuperação, geometria, abas/paginação, progresso, erros por conhecimento, marcações, edições e offline. Isso não representa nova homologação integral de todas as campanhas históricas.

O APK assinado foi atualizado no emulador Android 15/API35. Houve interação nativa com lista, checkbox e campos, teclado virtual, rolagem até Continuar, confirmação offline, encerramento do processo, retomada e reconexão. A fila chegou a zero pendências e a resposta persistida manteve a revisão correta. A ampliação do sistema a 200% conservou campos e ações; a configuração original foi restaurada. Não houve teste em aparelho físico, pesquisa de usabilidade com participantes nem validação de eficácia de aprendizagem.

Os três percursos publicados foram concluídos no Chrome real: 20 telas de cozinha, 21 de livro e 20 de música, com as nove aplicações respondidas e seus retornos conferidos. Cabeçalho, abas e rodapé conservaram a posição no mesmo viewport, inclusive no percurso móvel. No APK 0.8.1, as 21 telas de livro foram percorridas com toques e rolagem nativos; as telas 8–12 foram lidas offline, e a conexão voltou na tela 13. Os resultados das atividades realizadas na web foram recuperados no Android. O índice registrou 100% percorrido e a reconexão terminou com zero operações pendentes. A hierarquia nativa e as capturas foram inspecionadas; isso não equivale a homologação com usuário de TalkBack.

Três personas sintéticas responderam pelo formulário publicado: cozinha pela web, obra/personagens pelo APK e música pela web. As autorizações foram escolhidas no app. Um campo de companhia, marcado como privado na persona musical, ficou fora das concessões e do contexto autoral. A descoberta real no ChatGPT confirmou o contrato `um-course/2`, 130 tarefas e a evolução desta entrega. O ChatGPT produziu, salvou, releu e publicou três blocos focais do mesmo conceito: organizar, classificar e filtrar tabelas no Excel 2024. Cozinha tem 20 telas (rascunho 7), livro 21 (rascunho 5) e música 20 (rascunho 4), todos na publicação inicial 1. Os 61 conteúdos publicados foram comparados às revisões inspecionadas, incluindo gabaritos e retornos. A diferença entre os hashes de aprendizagem e os hashes integrais de inspeção foi respeitada; a comparação integral conferiu os conteúdos, sem tomar apenas um recibo por qualidade.

A relação de partida muda substantivamente: disponibilidade e quantidades de ingredientes; ordem cronológica e consulta de visitas de uma personagem; duração e presença de voz em faixas musicais. Os dados acrescentados aos exemplos são explicitamente hipotéticos. Cada bloco inclui três aplicações em uma tabela nova e duas variantes autoradas de recuperação, com feedback para todas as opções. A revisão acrescentou ao bloco de livro uma explicação de limites inclusivos antes da transferência numérica. Não se trata de três disciplinas completas nem de material preparado para o titular.

O recorte pertence às planilhas do programa de Informática do cargo Q, Analista de Tecnologia da Informação — Sistemas. O coordenador recuperou o edital e a retificação diretamente da FCC; a conversa autoral consultou a publicação do DOE e um espelho da retificação, registrando a procedência das suas notas. Os comandos foram confrontados com documentação primária da Microsoft. A correspondência com o programa não transforma filtragem em expressão literal do edital nem equivale a cobertura integral de Informática.

Em uma conversa nova, o MCP recuperou a preparação e o rascunho existentes. Outra fixture de 13 referências e 52 informações autorizadas demonstrou a distinção entre nome conhecido, aspecto marcado sem detalhe, personagem, autor, ator, voz lírica, interpretação, vivência relatada, história ouvida e hipótese. Conhecer um lugar por um mapa não foi tratado como visita.

## 5. Preservação, documentação e limites

O ensaio local de migração preservou e restaurou registros de 113 tabelas. Em produção, 15 conjuntos críticos tiveram contagem e hash iguais antes/depois da migração. O resumo de permissões e estrutura dos outros esquemas permaneceu idêntico. Autenticação e dados das contas legítimas, aplicações vizinhas, cursos reais e prompts maduros foram preservados. As contas usadas nos ensaios são exclusivas e identificadas como sintéticas.

Após as provas, foram removidos somente os objetos desta fixture: quatro perfis, quatro preparações, três cursos com seus derivados, cinco fontes e uma conta de autenticação exclusiva. A leitura posterior confirmou ausência desses objetos e zero arquivos pendentes; o token antigo recebeu 401 e a consulta administrativa da conta, 404. O cadastro vazio criado automaticamente para essa conta também foi removido. A auditoria de 27 vínculos com outros produtos não encontrou uso dessa identidade; os 15 conjuntos críticos voltaram exatamente às contagens e hashes anteriores. Os clientes de teste saíram do acesso por código, sem limpeza global do aplicativo ou da origem.

A conexão adicional temporária foi desconectada pelo seu registro exato. O plugin Um e sua conexão principal permaneceram no endpoint canônico. Não foi criada outra integração para o uso normal. Nenhuma resposta ou curso demonstrativo foi acrescentado ao espaço do titular. Os recibos detalhados e as capturas ficam no checkpoint privado `UM-REPERTORIO-CONCRETO-20261207-02`; a matriz pública apresenta somente resultados sanitizados.

O dump completo remoto não pôde autenticar. Foi preservada a definição exata da única função substituída e sua restauração foi demonstrada em banco isolado; a reversão aditiva conserva as colunas e os dados novos. Não se apresenta um arquivo vazio como backup. O descarte histórico anteriormente recusado não foi repetido, e esta entrega não recebeu autorização para novo reset.

A [revisão de literatura](revisao-de-literatura.md) e a [bibliografia](referencias.md), com [BibTeX](referencias.bib), conservam a pesquisa do Um e a consulta ao AraLearn, somente leitura. As orientações de formulários GOV.UK e WAI sustentam decisões de controles e acessibilidade; não comprovam aprendizagem pela personalização. Manual, primeiros passos, perfis, preparação, privacidade, arquitetura, contratos e validação acompanham a alteração.

A conferência pública recuperou 25 documentos por HTTP e comparou seus bytes aos arquivos do commit documental `e6e4503601b4b909fd41571880b41e69d4718dde`. O guia e o relatório também abriram pelas páginas públicas de main no GitHub. O fechamento da matriz é uma alteração documental posterior; não reconstrói nem troca os artefatos publicados já examinados.

O coordenador executou com `gpt-6-astra`, esforço `ultra`, conforme configuração do host. Oito frentes e revisões usaram a rota `deepseek/deepseek-flash`, com retorno `deepseek-flash`, ferramentas desativadas e revisão pelo coordenador. O alias não comprova independentemente a versão upstream 4.1. A interface do ChatGPT na prova autoral exibiu “6 Pro”; não se atribui esse trabalho aos workers DeepSeek.

## 6. Minha avaliação geral

A avaliação se refere ao delta de repertório concreto e às regressões pertinentes. Não substitui a avaliação do titular sobre familiaridade, simplicidade ou aprendizagem. As evidências correspondentes estão na [matriz](repertorio-concreto-aceite.md).

| Dimensão | Avaliação | Fundamentação e alcance |
| --- | --- | --- |
| D01 Base e compatibilidade | Boa base | Migração aditiva, restauração isolada, hashes hospedados e atualização de web/APK com rascunho antigo preservado. |
| D02 Simplicidade | Boa base | Dez entradas de tema, inventário plural, detalhes opcionais na mesma tela e Continuar disponível sem alteração. Avaliação técnica; sem participantes. |
| D03 Navegação e geometria | Boa base | Retorno, pausa, retomada, busca e paginação; larguras estreitas e moldura estável nos percursos completos. |
| D04 Renderização e acessibilidade | Boa base | Controles nomeados, foco, teclado, campos expansíveis, tabelas e fonte ampliada. Inspeção visual e de hierarquia; sem teste humano de tecnologia assistiva. |
| D05 Personalização | Boa base | Três blocos comparáveis com relações distintas, limites explícitos e transferência para contexto novo; 61 telas revistas. |
| D06 Atividades | Boa base | Nove aplicações e seis variantes autoradas resolvidas editorialmente; nove aplicações exercitadas na web. Recuperação conserva ocultação e distância; variantes não foram artificialmente antecipadas. |
| D07 Progresso, edições e estudo conjunto | Boa base | Regressões de páginas realmente percorridas, abas duplicadas, edição, erros independentes e grupo com três estudantes. Sem nova homologação integral de campanhas anteriores. |
| D08 Perfil e memória | Boa base | Identidades independentes, 33 coleções, rascunhos, versões, parcialidade, homônimos e distinções semânticas recuperadas em nova conversa. |
| D09 Acesso e privacidade | Boa base | Permissão por campo/revisão, canário privado excluído do contexto real, isolamento, retirada, concorrência e replay antigo recusado. Dados legítimos preservados. |
| D10 MCP e prompts | Boa base | Contrato descoberto no ChatGPT real, contexto autorizado, retomada e templates maduros 8 preservados. Conexão principal canônica mantida. |
| D11 Produção, inspeção e publicação | Boa base | Rascunhos 7/5/4 relidos integralmente, achados corrigidos, pareceres específicos e comparação exata das publicações 1. Web/backend/APK identificados e usados. |
| D12 Entrega integrada | Boa base | Web e APK publicados e usados, 25 documentos públicos conferidos, matriz com evidências e limpeza exclusiva da fixture concluída. Dados legítimos e conexão principal preservados. |

Implementado e testado: repertório concreto, compatibilidade e regressões descritas. Publicado: web 0.8.1, backend 0.8.0/v22 e APK 0.8.1. Homologado tecnicamente no escopo focal: funcionamento e autoria relatados. Não demonstrado: satisfação, ganho de memorização, aprendizagem do titular ou uso em aparelho Android físico. O curso pessoal depende de respostas novas e autorizadas, sem participação inventada.
