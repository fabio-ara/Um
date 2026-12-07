# Repertório guiado — entrega concluída em 0.7.1

7/12/2026. **Implementado, testado e publicado na web e em APK assinado. Os 42 casos focais desta revisão foram aprovados no alcance documentado.** A autorização dada pelo usuário permitiu concluir a autoria real pelo ChatGPT e a retomada em outra conversa. O bloqueio registrado no [relatório inicial 0.7.0](repertorio-guiado-0.7.0.md) foi resolvido, sem contornar o host.

## 1. Funcionamento e pedagogia

O [repertório guiado](repertorio-guiado.md) começa por cartões de temas e apresenta uma pergunta de cada vez. O núcleo contém até cinco perguntas facultativas, seguido de conclusão ou aprofundamento escolhido. Abrir um tema não declara interesse, conhecimento ou autorização. É possível pular, pausar, usar uma descrição parcial e voltar depois. O rascunho permanece separado da resposta confirmada.

As referências ajudam a construir relações compreensíveis, sem atribuir lembranças ou capacidades que a pessoa não declarou. Uma playlist pode ajudar a entender seleção, ordenação e soma; a cozinha permite distinguir uma transformação física de uma operação sobre registros. A explicação chega ao conceito técnico, explicita limites e propõe aplicação em outro contexto. Familiaridade declarada não é domínio demonstrado.

O estudante responde e estuda no Um. O autor usa ChatGPT/MCP para preparar, salvar, reler, corrigir e publicar. Não há geração de IA a cada pergunta nem dependência de assinatura ChatGPT durante o estudo. Dados guardados não são automaticamente enviados à autoria.

Para começar, abra [o Um](https://fabio-ara.github.io/Um/), entre na sua conta e escolha **Conta → Meu repertório e privacidade**. O repertório também aparece como opção na preparação da disciplina. Concursos continua sendo a única área ativa. Consulte o [manual](manual.md), [primeiros passos](primeiros-passos.md) e [guia de preparação](preparar-cursos.md).

## 2. Identidade publicada

| Componente | Identidade conferida |
| --- | --- |
| Web e APK | 0.7.1; fonte `dc2009fa492abd3ce777b0cb00ad6d8e9a30cbde`, árvore limpa, [PR33](https://github.com/fabio-ara/Um/pull/33) integrado. |
| Web efetivamente carregada | Asset `index-CgOfePF6.js`, identidade servida igual à fonte; [Pages concluído](https://github.com/fabio-ara/Um/actions/runs/47877699641). |
| APK release | Código 19, 4.084.897 bytes; [download e hashes](https://github.com/fabio-ara/Um/releases/tag/v0.7.1). SHA-256 `8955248fdabfa22ccbc14e7d3ed4ce41a3c413f9f23e429ad5a5638f8a56591e`. |
| Assinatura preservada | Certificado SHA-256 `c8006ea50cd05f74af7fffae44259767f49f132fc8be151fa034c48b22999b0e`. Atualização instalada sobre código 18. |
| Backend | `um-api` v21, 0.7.0, fonte `e92afca38ae2f3425e67df32dc76baf31ee2cdb5`. A correção do leitor não exigiu novo deploy nem migração. |
| Banco e prompts | Banco guiado versão 1: 129 perguntas, dez temas, seis percursos. Prompts pedagógico/editorial template 8 preservados integralmente. |
| Integração | Mesmo registro canônico e endpoint MCP. Conexão temporária sintética removida; conexão principal preservada. |

A publicação web exigiu despacho explícito do workflow; push não foi tomado como deploy. A aba antiga conservava o Service Worker anterior; sair e reabrir ativou a nova versão sem apagar a origem, a sessão, as abas ou o progresso. O APK público foi obtido por HTTP direto e comparado ao artefato instalado. Documentação posterior não muda os bytes dessa publicação.

## 3. Verificações e correções

A [matriz de 42 casos](repertorio-guiado-aceite.md) liga cada critério à evidência. Permanecem válidas as provas da implementação guiada: 79 testes de domínio/HTTP, sete integrações de persistência, 12 testes guiados de navegador, regressões de acesso por código e ensaio físico de migração/restauração. As evidências de preservação hospedada e seus limites estão no relatório inicial.

O ensaio real encontrou **HOST-REVIEW-02**: “Revisar erros” ocultava os blocos de uma questão de aplicação, inclusive a tabela necessária para respondê-la. A correção preserva esse contexto. Somente atividades de recuperação escondem a explicação até a tentativa. O novo teste reproduziu a falha antes da alteração e passou depois; o teste existente de leitor, abas, fontes, revisão e offline também passou. TypeScript, catálogo MCP e CI final passaram, sem enfraquecer asserções.

No site publicado, a revisão exibiu os chamados A/C/D pendentes, com 8/5/4 minutos, e B concluído, com 6. Responder 17 resolveu a pendência e conservou 100% percorrido. No APK release atualizado, a mesma tabela apareceu sem rede; a resposta correta foi salva, sobreviveu ao fechamento/reabertura e chegou ao servidor após reconexão. A interface terminou com zero operações pendentes; o servidor confirmou 16 telas percorridas e nenhuma pendência de revisão.

O APK foi exercitado em emulador Android 15/API35. Inspeção visual usou capturas nativas, além da árvore de acessibilidade. A automação da árvore omitiu um texto visível de revisão concluída; a captura e o estado salvo comprovaram o resultado. Uma tentativa de sincronização imediatamente após ligar a rede falhou; nova sincronização após reconexão confirmou o recibo. Não se declarou uso de aparelho físico ou avaliação humana de TalkBack.

## 4. Autoria e retomada reais

Os dois blocos locais completos de sete telas, Música e Cozinha, conservam relações explicativas diferentes, quatro atividades resolvidas e revisão independente. São ensaios focais, não a disciplina inteira de Informática. Seu escopo foi conferido no edital CETESB 01/2026 para Analista de Tecnologia da Informação — Sistemas, código Q, e na retificação 03/2026.

Após a autorização do usuário, o ChatGPT utilizou a conexão sintética do registro canônico, recuperou quatro respostas autorizadas de Música e os dois prompts 8 completos, produziu um bloco de 16 telas e quatro atividades, salvou e releu o conteúdo. A inspeção registrou uma síntese conceitual ambígua e alternativas fracas; ambas foram corrigidas e reabertas antes da publicação. O coordenador conferiu conteúdo, fontes, cobertura e gabaritos; DeepSeek fez revisão editorial independente.

Uma nova conversa recuperou o estado persistido e corrigiu a data da retificação para **26/11/2026**, conforme o texto do PDF oficial. Releu as 16 telas e publicou a revisão técnica 2 na mesma edição. Conteúdo e progresso foram preservados. O leitor percorreu todas as telas, resolveu as quatro atividades e alcançou 100%; rolar as telas longas até o fim foi necessário, como exige o critério de leitura. Títulos e fontes de recuperação não revelaram a solução antes da tentativa.

Foram usados documentos oficiais e fontes primárias NIST/RFC, com sínteses editoriais identificadas e âncoras. A importação de arquivo pela interface do host havia sido recusada e não foi contornada; esta prova não é apresentada como homologação dessa importação. As fontes foram obtidas por caminhos permitidos. Nenhuma resposta do titular foi usada ou reconstruída a partir de conversas.

## 5. Preservação, documentação e modelos

Não houve novo reset pessoal. Dados, cursos, prompts e autenticação preexistentes foram preservados. Ao terminar o ensaio hospedado, o manifesto sintético delimitou a remoção de um curso com suas revisões, uma preparação, quatro fontes e um perfil com suas respostas/derivados. Zero arquivos ficaram pendentes. A conta Auth exclusiva de teste foi removida; o token anterior recebeu 401 e a consulta administrativa confirmou 404. Os clientes saíram pelo controle de limpeza local da própria conta. A conexão principal do titular e os outros produtos não foram removidos.

Os guias de [estudo](estudar.md) e [autoria](cursos-mcp.md) explicam a revisão com contexto e a preservação literal do escopo curricular. A [revisão bibliográfica](revisao-de-literatura.md), [referências legíveis](referencias.md), [BibTeX](referencias.bib) e [rastreabilidade pedagógica](rastreabilidade-pedagogica.md) continuam ligados às decisões de desenho. A consulta anterior ao AraLearn e às fontes do pacote é preservada, com atribuição e limites de acesso. Evidência publicada, decisão de produto e hipótese de aprendizagem continuam distintas. A documentação deve acompanhar a implementação.

Coordenador: `gpt-6-astra`, esforço `ultra`, conforme configuração/catalogação observada. Revisões independentes: rota existente `deepseek/deepseek-flash`, modelo retornado `deepseek-flash`, esforços `low` ou `none` registrados por recibo; sem ferramentas ou credenciais e somente entradas sintéticas/código. A rota OpenCode Go teve assinatura encerrada, mas a rota direta funcionou. No ChatGPT autoral, a interface mostrou GPT-6 Extra alto e GPT-6 Pro. Nenhuma identidade foi inferida do texto do prompt.

## 6. Minha avaliação geral

Avaliação do **delta de repertório guiado e da correção do leitor**, conforme os 42 casos focais e evidências apropriadas. Não reabre nem certifica por analogia campanhas históricas. Não é avaliação humana de utilidade, familiaridade, satisfação ou eficácia de memorização.

| Dimensão | Avaliação | Evidência e limite |
| --- | --- | --- |
| D01 Base e compatibilidade | Boa base | Migração/restauração isoladas, preservação hospedada, RLS e atualização assinada; limites do dump remoto explicitados no registro inicial. |
| D02 Simplicidade | Boa base | Etapas facultativas, rascunho, pausa e retorno exercitados em celular/desktop. Sem estudo humano de usabilidade. |
| D03 Navegação e geometria | Boa base | Foco, fonte ampliada, larguras estreitas, índice, abas e leitor; regressão final em web/APK. |
| D04 Renderização e acessibilidade | Boa base | Tabelas, textos, feedback e ações alcançáveis; contexto necessário na aplicação e explicação oculta na recuperação. |
| D05 Personalização | Boa base | Dois blocos contrastantes completos e ciclo adicional real no ChatGPT; relações e limites revistos, sem dados pessoais reais. |
| D06 Atividades | Boa base | Gabaritos e retornos conferidos; questões fracas corrigidas; erro não bloqueia e acerto resolve a pendência pertinente. |
| D07 Progresso, edições e estudo conjunto | Boa base | No-op e revisão editorial preservam edição/progresso; leitura real, saltos e abas protegidos. Estudo conjunto não foi alterado nem re-homologado integralmente. |
| D08 Perfil e memória | Boa base | Instâncias estáveis, ausências distintas, confirmação, histórico e retomada testados. |
| D09 Acesso e privacidade | Boa base | Grants exatos, retirada e concorrência; ensaio próprio limpo, acesso antigo rejeitado. Pendência histórica de descarte não foi repetida nem declarada resolvida. |
| D10 MCP e prompts | Boa base | Contrato canônico, prompts 8 completos, contexto autorizado e retomada em nova conversa comprovados. Sem homologação fictícia de importação de anexo. |
| D11 Produção, inspeção e publicação | Boa base | Conteúdo salvo relido, achados corrigidos, revisão exata e publicação real; software servido conferido separadamente. |
| D12 Entrega integrada | Boa base | Web/APK assinados disponíveis, provas hospedadas, documentação pública, matriz focal aprovada e limpeza sintética concluída. |

Recibos, hashes e evidências recuperáveis ficam no checkpoint privado `UM-REPERTORIO-GUIADO-20261207-01`. Conteúdo sintético serve como prova de operação e revisão; o curso pessoal continua dependendo das respostas e autorizações reais do estudante.
