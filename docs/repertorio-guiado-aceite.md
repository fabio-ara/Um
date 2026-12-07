# Matriz focal — repertório guiado 0.7.1

7/12/2026. **42 casos com prova focal aprovada. Web e APK0.7.1 publicados e conferidos; autoria real no ChatGPT e retomada concluídas.** A aprovação refere-se ao alcance explicitado, não a avaliação humana ou eficácia pedagógica. O [relatório](repertorio-guiado-0.7.1.md) distingue ambientes e limitações.

Os identificadores E01–E16 apontam para grupos de evidências recuperáveis no manifesto privado da execução. Os arquivos de testes e o ensaio de migração estão no repositório; dados pessoais, credenciais e capturas privadas não são publicados.

| Grupo | Evidência |
| --- | --- |
| E01 | Banco e semântica |
| E02 | Persistência e autorização |
| E03 | Navegador: percurso, geometrias, rascunho, fila e coleção |
| E04 | Navegador: correções e regressões finais |
| E05 | Compatibilidade QFP e migração física |
| E06 | Android instalado, offline e acessibilidade |
| E07 | MCP HTTP real, contextos, revisão e publicação locais |
| E08 | Percursos dos blocos no Chrome DevTools MCP |
| E09 | Regressões existentes e build |
| E10 | Documentação, fontes e avaliação |
| E11 | Revisão independente e correções integradas |
| E12 | CI: contratos e Android |
| E13 | Migrações, backend e web hospedados; identidade e preservação |
| E14 | Defeito de sincronização: reprodução, correção, revisão e retestes |
| E15 | APKrelease18 instalado; prova inicial do host, bloqueio histórico e documentação |
| E16 | Host completo e nova conversa; correção do leitor; web0.7.1, APK19, offline/reconexão e limpeza sintética |

| Caso | Resultado focal | Observação | Evidência |
| --- | --- | --- | --- |
| UXG-01 | Aprovado no alcance descrito | Música, Cozinha e Pessoas: navegação e seleção sem confirmar deixam zero respostas. Uma entrada por tema; volta e origem preservadas. | E03 E04 |
| UXG-02 | Aprovado no alcance descrito | Três temas exercitados; núcleo de até cinco tarefas, complemento voluntário e conclusão. Música e Cozinha respondidos integralmente; Pessoas admite relato parcial. | E01 E03 E04 E06 |
| UXG-03 | Aprovado no alcance descrito | Checkboxes coexistentes, alternativa exclusiva, radio sem seleção e confirmação explícita testados; seleção isolada não grava. | E01 E03 E04 |
| UXG-04 | Aprovado no alcance descrito | Pistas do banco lidas; apelido e relato incerto aceitos. Cozinha sem nome formal produz contexto limitado às quatro respostas autorizadas. | E01 E04 E07 |
| UXG-05 | Aprovado no alcance descrito | Ação principal e menu secundário com nomes acessíveis; confirmação, pendência e erro distintos. Inspeção visual web/Android. | E03 E04 E06 |
| UXG-06 | Aprovado no alcance descrito | Rascunho sobrevive a pausa/reload/atualização debug. Não altera confirmação; no-op conserva curso, progresso, epoch e grant. | E02 E03 E06 |
| UXG-07 | Aprovado no alcance descrito | Ausências tipadas; ramo transitivo inativado sem reaproveitar variante antiga. Histórico conserva enunciado; exclusão apaga conteúdo pertinente. | E01 E02 E04 |
| UXG-08 | Aprovado no alcance descrito | Plano de sessão fixo, contador de etapas; nova referência abre nova sessão, sem porcentagem global do perfil. | E01 E03 |
| UXG-09 | Aprovado no alcance descrito | Origem, pausa, histórico, filtro e retorno conferidos. Back nativo fecha teclado sem encerrar a pergunta. | E03 E04 E06 |
| UXG-10 | Aprovado no alcance descrito | 320/360/390/430/1440 CSSpx e fonte200%; toque>=44CSSpx; rolagem alcança ações. Android debug e release assinados instalados, offline e leitor final inspecionados; não aparelho físico. | E03 E06 E16 |
| UXG-11 | Aprovado no alcance descrito | Foco em pergunta nova, checkbox estável, Escape devolve ao menu; grupos/rótulos/estados na árvore Chrome e Android. Sem avaliação humana da fala do TalkBack. | E03 E04 E06 |
| UXG-12 | Aprovado no alcance descrito | 150 referências, dez por página, busca e tema preservados ao editar, nomes repetidos com IDs distintos. Latência da consulta corrigida sem retirar RLS. | E03 |
| UXG-13 | Aprovado no alcance descrito | Quota local, 401, falha de transporte, conflito e recibo perdido: sem falso sucesso, rascunho preservado e uma intenção por confirmação. | E03 E04 E09 |
| UXG-14 | Aprovado no alcance descrito | Interesse passado e preferência atual não se sobrescrevem; correção tem proveniência e retira grants pertinentes. | E02 E04 |
| TEC-01 | Aprovado no alcance descrito | Web0.7.1 dc2009f servida/carregada com asset index-CgOfePF6; SW atualizado ao reabrir sem apagar sessão/progresso. APKcode19 instalado sobre18 com assinatura existente. Backend0.7.0/v21 compatível, sem novas migrações. | E06 E09 E13 E14 E15 E16 |
| TEC-02 | Aprovado no alcance descrito | Condições tipadas e determinísticas; ciclos e IDs/opções inválidos rejeitados. Percurso funciona offline sem geração por IA. | E01 E03 |
| TEC-03 | Aprovado no alcance descrito | Tipos, cardinalidade, exclusão, referência, versão e perfil validados no servidor; MCP não pode responder e outro usuário não acessa. | E01 E02 |
| TEC-04 | Aprovado no alcance descrito | Migração aditiva/restauração preservam dados QFP sintéticos e esquema de controle. Consumidores antigos testados; nenhum reset real executado. | E05 E09 |
| TEC-05 | Aprovado no alcance descrito | No-op de multi como conjunto e privacidade preserva revisão/epoch/grant/curso/progresso. Digitação só cria rascunho local; mudança real retira derivado. | E02 E03 |
| TEC-06 | Aprovado no alcance descrito | Referências homônimas têm UUIDs independentes. Contexto dos blocos contém só as quatro respostas selecionadas, com revisão e variante exatas. | E02 E03 E07 |
| TEC-07 | Aprovado no alcance descrito | Três respostas offline e duas referências; reinício, criação ordenada e recibo perdido sem duplicação. Android atualizado reconecta uma resposta revisão 1. | E03 E04 E06 |
| TEC-08 | Aprovado no alcance descrito | Dois clientes: sobrescrita recusada, comparação do rascunho e nova intenção explícita. Exclusão remota retira rascunho e impede replay. | E03 E04 |
| TEC-09 | Aprovado no alcance descrito | Versão divergente de banco na fila gera conflito recuperável, sem reinterpretar opção; confirmação atual cria intenção nova. Versão futura simulada, não lançamento editorial real. | E01 E02 E03 |
| TEC-10 | Aprovado no alcance descrito | Coleta/navegação/preferência não geram grant. Contexto autorizado, retirada de referência e curso derivado exercitados no banco real. | E02 E04 E07 |
| TEC-11 | Aprovado no alcance descrito | Dois blocos locais completos e contrastantes, revisados independentemente, estudados a100%. Após autorização do usuário, ChatGPT canônico produziu/salvou/releu/corrigiu/publicou bloco16telas; nova conversa retomou estado e publicou revisão editorial2 na mesma edição. Leitor web/APK concluído; prompts8 e quatro respostas autorizadas conferidos. Ensaios focais, não disciplina integral. | E07 E08 E13 E14 E15 E16 |
| TEC-12 | Aprovado no alcance descrito | Web/Pages e APKrelease0.7.1 code19 publicados, hash público igual ao instalado, offline/reconexão conferidos. Guias/bibliografia públicos atualizados; prompts8 preservados. Um conector canônico, conexão temporária removida. Manifesto sintético limpo, Auth removida/token antigo401, sem reset pessoal. | E05 E06 E09 E10 E13 E14 E15 E16 |
| SEM-01 | Aprovado no alcance descrito | Só o nome não abre complemento relacional; ausência de familiaridade não vira domínio. Conteúdo focal não atribui experiência além do relato. | E01 E03 E07 |
| SEM-02 | Aprovado no alcance descrito | Três cartões abertos sem confirmação não criam nenhuma resposta nem grant. | E03 E04 |
| SEM-03 | Aprovado no alcance descrito | Alternativas coexistentes/exclusivas exercitadas na UI e rejeitadas quando incompatíveis no servidor. | E01 E03 |
| SEM-04 | Aprovado no alcance descrito | Apelido, relato breve incerto e descrição sem nome formal aceitos; nenhum mínimo de palavras/referências. Autoria preserva limites do repertório parcial. | E04 E07 |
| SEM-05 | Aprovado no alcance descrito | Interesse passado conserva significado; preferência atual Não é registrada separadamente e impede uso autoral da referência. | E02 E04 |
| SEM-06 | Aprovado no alcance descrito | Correção do nome é vigente; antigo permanece somente em histórico acessível ao estudante até exclusão. Grants antigos são retirados. | E02 E03 |
| SEM-07 | Aprovado no alcance descrito | Banco conserva auto-relato, sem nota ou classificação; contextos não substituem diagnóstico. Blocos mantêm as distinções técnicas sem inferir domínio pela preferência. | E01 E07 E09 |
| SEM-08 | Aprovado no alcance descrito | Motor comum local, rede bloqueada/offline e Android nativo avançam sem chamadas de IA. Relato não é classificado por linguagem. | E01 E03 E06 |
| SEM-09 | Aprovado no alcance descrito | Acho que era Nô; conheço só pelo relato preservado literalmente com origem holder_code e meaning self_report. Hipóteses didáticas marcadas nos blocos; não gravadas de volta como memória. | E04 E07 |
| SEM-10 | Aprovado no alcance descrito | Leitura editorial das 129 perguntas: pistas facultativas, sem pressupor episódio, trauma ou quota; parentesco/apelido/descrição aceitos. Não é entrevista cognitiva humana. | E01 E04 |
| SEM-11 | Aprovado no alcance descrito | Playlist seleciona/soma/ordena; cozinha distingue transformação física de registros e cálculo de quantidades. Relações sustentadas pelo contexto autorizado; hipóteses identificadas. | E07 E08 |
| SEM-12 | Aprovado no alcance descrito | Salvar/gostar não autoriza contexto MCP. Referências privadas não chegam à autoria; exportação própria continua direito separado do titular. | E02 E04 E07 |
| SEM-13 | Aprovado no alcance descrito | Não sei, não lembro, pular, recusar e exclusão conservam estados diferentes e valor nulo. Não lembrar não abre aprofundamento coercitivo. | E01 E02 E04 |
| SEM-14 | Aprovado no alcance descrito | Rotina de trajetos/cozinha aceita sem critério de antiguidade ou intensidade; não há escore de permanência ou emoção. | E01 E07 |
| SEM-15 | Aprovado no alcance descrito | Edição e exclusão retiram grants/derivados e purgam rascunho ao reconectar; identificador não restaura texto. Cópias externas/offline permanentes não declaradas apagadas. | E02 E04 |
| SEM-16 | Aprovado no alcance descrito | Sessões finitas, complemento escolhido, pausa/retomada determinística. Nenhum preenchimento total obrigatório nem biografia criada ao navegar. | E01 E03 E04 E06 |

A revisão independente é um gate adicional de promoção: nenhum caso local substitui esse gate. Falhas iniciais de produto, ambiente ou fixture e seus retestes continuam registrados, sem apagar resultados desfavoráveis. Dados e cursos reais não foram alterados.
