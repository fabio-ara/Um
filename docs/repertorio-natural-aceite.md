# Verificação dos 63 casos — repertório natural 0.9.1

A especificação trouxe 16 casos ED, 16 MEM, 13 PED e 18 TEC. Esta matriz registra a verificação de seus comportamentos por testes existentes, ensaios adaptados e revisão do artefato. **Não são 63 testes automatizados novos nem 63 entrevistas humanas.** Quando o roteiro literal foi substituído pela prova do mesmo mecanismo, isso aparece na evidência. A revisão de código não é apresentada como interação observada.

As provas de execução e seus limites estão no [relatório 0.9.1](repertorio-natural-0.9.1.md). A referência de código distribuído é `7704fe103a9c1d7c4cbf6c6a29ab6a2a9631747c`.

| Evidência | Instrumento e alcance |
| --- | --- |
| I1 | [Integração natural](../tests/natural-repertoire.integration.test.ts): operações, relações, privacidade e concorrência no PostgreSQL local. |
| B1/B2 | [Navegador natural](../tests/natural-repertoire.browser.ts): seis percursos, incluindo contexto em lote e conflito manual; capturas inspecionadas. |
| L | Ensaio dos 198 aspectos/257 campos, projeções RG/RC e duas regressões de cliente legado offline. |
| M | [Integração do plano](../tests/memory-plan.integration.test.ts) e [contrato](../tests/memory-plan-contract.test.ts): escala, revisão, finalidade e retirada. |
| P | Preferências de explicação nos testes de navegador e plano: autoria própria, finalidade, offline e revogação. |
| H | Dois cursos reais pelo ChatGPT/MCP canônico em conta sintética; 27 telas publicadas, revisão salva e nova conversa. |
| A | APK assinado 0.9.1 no emulador Android 15/API35: atualização, teclado, fonte, fila offline e estudo. |
| E | Conferência documental das fontes oficiais, programa e versões; sem amostra empírica de questões da banca. |
| G | [Grupos](../tests/study-groups.integration.test.ts): regressões de privacidade e blocos na suíte; nenhuma inferência de aprendizagem coletiva. |
| S | Inspeção do banco, renderização determinística, contrato e prompts integrais v9. |

| Caso | Comportamento | Evidência e alcance |
| --- | --- | --- |
| ED-01 | Três pratos e três músicas sem seis entrevistas | B1 + H: três nomes por tema, última linha incluída; zero detalhes obrigatórios. |
| ED-02 | Toda a lista vazia e retomada sem alterações | I1 + B1: lista vazia e no-op; abrir/voltar não grava recusa. |
| ED-03 | Culinárias múltiplas, adaptação pessoal e ausência | B2 + I1: aplicar a duas linhas, acrescentar segunda culinária e quarta linha independente. |
| ED-04 | Entrada pelo artista e entrada pelas músicas | I1 + revisão do banco: relações inversas explícitas e papéis preservados; percursos equivalentes pelo modelo, sem inferência. |
| ED-05 | Uma música com vários artistas e papéis por versão | I1 + banco: linhas com papel/versão, revisão e dependências próprias; ausência é unspecified. |
| ED-06 | Coautoria e partes de obra com contexto declarado | B1 + I1: dois autores selecionados; vínculo independente por linha, sem herança para entradas posteriores. |
| ED-07 | Personagem, cena, ator e experiência real não se confundem | I1 + banco: IDs distintos por tipo e homônimos; cena, personagem e pessoa não são fundidos. |
| ED-08 | Uma ação local vazia não é afirmação de conhecimento | I1 + B1: ação vazia não cria item; relato parcial pode ser confirmado. |
| ED-09 | Lista e contexto juntos; não repetir o já informado | B2: lista e ficha compartilham campos; contexto junto do nome; rótulos por tema revisados. |
| ED-10 | Acentos, vírgulas, homônimos e texto literal | I1 + B1: vírgula literal, duas Sopas distintas, texto longo e escape; nenhuma divisão por hífen. |
| ED-11 | Remover associação conserva as referências e respostas | I1: retirada por campo/linha com preservação da origem e invalidação de dependências. |
| ED-12 | Papel não informado e pares de nomes/ações | I1 + contrato do banco: pares com UUID, role unspecified e ordem separada da revisão semântica. |
| ED-13 | Dez temas; escolha de detalhe sem exigência íntima | I1: 33 entradas tema/receita com nome e relato facultativo; revisão editorial dos dez temas. |
| ED-14 | 198 perguntas retiradas; nenhuma resposta apagada | L: todos os 198 aspectos e 257 campos comparados; RG/RC preservados. |
| ED-15 | Sem IA entre perguntas; contexto só na autoria posterior | S + H: fluxo determinístico; somente itens autorizados chegaram à autoria; amostra dispensada. |
| ED-16 | Leitura e edição no celular e teclado | B1/B2 + A: larguras 320/360/390/430/1440, fonte 200%, texto longo, teclado e foco observados. |
| MEM-01 | Plano global persistido antes das unidades | M + H: gate antes das telas, matriz/associações persistidas, conversa nova paginada. |
| MEM-02 | Escala de mil alvos com cobertura e conflitos | M: 1.000 alvos, paginação de 100, duplicata condicional, conflito concorrente, exportação e retomada. |
| MEM-03 | Banca sem amostra suficiente | H + E: boardEvidence vazio e lacuna explícita; quatro cargos conferidos, sem frequência inventada. |
| MEM-04 | Repertório pequeno e ausência voluntária de dados | B1 + H + S: nomes bastam; suficiência por alvo e apoio normativo autossuficiente. |
| MEM-05 | Complemento finito sem IA entre perguntas | S + regressão de questionários: complemento finito determinístico e pulável; os pilotos não precisaram de complemento. |
| MEM-06 | Mnemônico convencional sem falsa explicação | H: art.19 e convenção S/C separados; fonte, marco inicial e ressalva setorial conferidos. |
| MEM-07 | Reutilização e concorrência de pistas | M + H: conflito de pista detectado; reutilização qualificada e acesso isolado ao bloco. |
| MEM-08 | Nova versão factual e continuidade entre edições | M: mudança factual invalida dependentes, wording conserva identidade; publicação anterior identificada. |
| MEM-09 | Registro comum respeita finalidade e retirada | M + I1: retirada transitiva, escopo exato e publicação dependente indisponível; sem acesso por ID histórico. |
| MEM-10 | Prática independente sem vazamento de resposta | H + leitor: tabela/código necessários visíveis; gabarito oculto e ajuda registrada separadamente. |
| MEM-11 | Estratégia selecionada por finalidade e disciplina | M: estratégia incompatível rejeitada; personal_integration distinta de contest; nenhum novo módulo. |
| MEM-12 | Proveniência não vira biografia ou domínio | H + S: situações adicionais fictícias; associações separadas do repertório; tentativa não vira atributo. |
| MEM-13 | Revisão em telas e offline preservam intenção | Leitor + regressões: retomadas por telas, correção local e fila; navegação não equivale a intervalo temporal. |
| MEM-14 | Simplicidade preservada após ampliar a autoria | B1/B2 + H: plano interno não vira ficha do aluno, cota ou entrevista adicional. |
| MEM-15 | Blocos compartilhados sem pistas pessoais compartilhadas | G: regressões de blocos, autores distintos, entrada tardia e privacidade; não houve novo curso conjunto hospedado. |
| MEM-16 | Relatório distingue especificação, teste e aprendizagem | Este relatório: distingue engenharia, revisão editorial, observação de interface e aprendizagem não medida. |
| PED-01 | Gostar de um prato não comprova saber prepará-lo | H + S: apenas relato fornecido usado; não se atribui preparo por gostar de prato. |
| PED-02 | Personalização relacional e transferência | H: receitas/colunas/filtros e música/booleano/contraexemplo; transferência para chamados/tarefas. |
| PED-03 | Prazo não recebe justificativa inventada | H + E: art.19 oficial, regra exata e pista convencional sem motivo legislativo inventado. |
| PED-04 | Dados adicionais têm função explícita | H: tabelas e cenários explicitamente hipotéticos com função no problema. |
| PED-05 | Interpretação pessoal não vira fato da obra | I1 + prompts v9: interpretação conservada na origem; não convertida em fato ou psicologia. |
| PED-06 | Amostra de escrita distingue texto próprio e citado | P: próprio/citado distinguido por confirmação; modo texto salvo reaproveita origem autorizada. |
| PED-07 | Finalidade de estilo não amplia acesso | P + M: finalidade separada, grant não herdado e revogação da origem. |
| PED-08 | Questionário realmente determinístico | S + B1: banco determina perguntas; rascunho e confirmação separados, sem IA no percurso. |
| PED-09 | Relato no campo inadequado é preservado | L + B1: relato RG longo e campos antigos íntegros, edição na origem canônica. |
| PED-10 | Retomada mantém dados e resposta oculta | Leitor + regressões: dados necessários preservados, retorno oculto e progressão sem contagem de saltos. |
| PED-11 | Editais preservam limites de cargo e edição | E: fontes oficiais CETESB/Osasco e retificações; versões e limites dos quatro cargos registrados. |
| PED-12 | Significado pessoal não obriga uso de relato íntimo | H + M: nenhum critério de intimidade; retirada específica de dependentes. |
| PED-13 | Prévia parcial não autoriza relato oculto | Regressões de autorização + I1: grants por item/revisão, prévia integral e dependências compostas. |
| TEC-01 | Inventário mínimo e ausência legítima | I1 + B1: última linha estável, replay, vazio sem item/grant. |
| TEC-02 | Reutilização explícita, vírgulas e homônimos | I1 + B1: seletor de referência, novo UUID explícito, homônimos e vírgulas. |
| TEC-03 | Prato e culinária opcionais e muitos-para-muitos | I1 + B2: culinárias plurais, opcionais, sem classificação inferida nem grants herdados. |
| TEC-04 | Música, artista e versão mantêm seus papéis | I1 + L: papel declarado, unspecified, créditos por linha e known_versions legado intacto. |
| TEC-05 | Livro, autor, narrador e personagem permanecem distintos | B1 + banco: autoria plural, livro só com nome e tipos separados de narrador/personagem. |
| TEC-06 | Redistribuição fiel automática, sem nova revisão de todo o acervo | L + migração: originais/grants e 12 agregados hospedados iguais; edição na origem. |
| TEC-07 | Texto misto e legado ambíguo não são reinterpretados | L + B1: relato misto integral; projeção de leitura não executa extração semântica nem memory_reference_confirm. |
| TEC-08 | Coexistência de bancos e clientes | I1 + L: bancos RG/RC/natural coexistem; roteamento por versão, erro preserva rascunho. |
| TEC-09 | Mudança de significado exige identidade semântica nova | M + banco: identidade/versão semântica distinta; nova relação sem herança, wording preserva ID. |
| TEC-10 | No-op preserva revisões, grants e derivados | I1: no-op conserva itens/grants/derivados; ordem visual não muda revisão semântica. |
| TEC-11 | Agrupamento com permissões diferentes e relações sem vazamento | I1 + M: ambas as dependências autorizadas, rótulo privado ausente, perfil cruzado negado. |
| TEC-12 | Plano idempotente e retomada após interrupção | I1 + migração: operação atômica, replay, concorrência e hashes preservados; projeção sem cópia de item. |
| TEC-13 | Reversão sem ressuscitar dados ou permissões | Migração + regressões de retirada: rollback e restauração física de 113 tabelas iguais; nenhum restore em produção. |
| TEC-14 | Operação atômica, concorrência e isolamento de perfil | I1 + M: um concorrente vence, outro conflita; lote sem gravação parcial e isolamento SQL. |
| TEC-15 | Edição offline antes/depois da migração, recibos e origem única | B2 + legado + A: intenção antiga/recibo mantidos, comparação explícita, atualização offline 0.9.0→0.9.1. |
| TEC-16 | Retirada e exportação completas das relações | M + suíte de exportação/retirada: quatro seções do plano, origem, histórico e dependências específicas. |
| TEC-17 | Escrita facultativa e IA somente na autoria posterior | P + H + S: preferências facultativas, QFP preservado, nenhum modelo entre campos. |
| TEC-18 | Apresentação progressiva e retomada acessíveis | B1/B2 + legado: apresentação progressiva, conflito visível, categoria anterior isolada e estado do rascunho. |

Os exemplos autorais foram resolvidos por IA e executados por automação. A verificação sustenta integridade e qualidade editorial focal; não mede retenção, satisfação ou eficácia humana. Os limites de acessibilidade observada e dos dois testes externos ignorados estão no relatório.

