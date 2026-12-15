# Ficha guiada do Um 0.11.0

A entrada e as abas Estudar e Meu repertório permanecem. No repertório vazio, a pessoa escolhe o assunto e responde a uma pergunta. Quando há registros, vê a coleção e Adicionar. O preenchimento não usa IA, extração de nomes nem classificação pelo texto digitado. Uma resposta pode ser curta, incompleta ou extensa; nome civil, título, data e endereço não são obrigatórios.

Cada resposta e ocasião tem identidade e revisão próprias. A mesma pergunta pode receber Azul numa ocasião e Verde em outra. Corrigir ou retirar Verde conserva Azul. Perguntas pessoais têm alcance escolhido, versões e retirada das sugestões; as respostas guardam o enunciado e as opções da versão respondida. O original e o histórico ficam disponíveis. Registrar mudança cria outra resposta, distinta de corrigir a anterior.

Vincular permite buscar, criar e editar uma referência sem sair da resposta. Participações guardam papel, direção, expressão, época e, quando escolhido, o trecho marcado. Homônimos conservam IDs diferentes; duas participações podem usar a mesma pessoa. As vistas inversas abrem a resposta original. Desvincular não exclui a ficha. Há pessoas, personagens sem obra, animais, grupos e lugares descritos por pistas. A época literal permanece mesmo quando um marco é retirado; precedências circulares são recusadas.

O banco em `src/repertoire-question-bank.ts` reaproveita as definições anteriores: 25 modelos, 33 rotas, 19 variantes e 142 campos, além dos novos assuntos de vida, habilidades, organizações, animais e grupos. A interface interpreta texto, referência, época, opções, colunas e listas ordenadas. Não existe uma tela nova por tema. Respostas anteriores, três formatos de rascunho, histórias anotadas e incorporação privada continuam acessíveis a partir da coleção e de Mais opções.

## Persistência e privacidade

As tabelas de ficha, perguntas, ocasiões, respostas, participações, histórico e dependências de recortes ficam no esquema `um`, com perfil e acesso do titular. As operações `ficha_*` são exclusivas do aplicativo. Não entram no catálogo MCP e não concedem acesso novo aos códigos de estudo. A coleção combina registros anteriores e novos antes de ordenar, filtrar e paginar; a geração da consulta impede continuar uma página desatualizada.

Rascunho local, envio pendente e gravação confirmada são estados distintos. A intenção e seu identificador são persistidos antes do envio. Repetir recupera o recibo e conserva o efeito único. Respostas e vínculos usam revisão; a comparação preserva texto e relações antes de uma nova confirmação. Uma geração invalidada não recebe reaplicação automática. A retirada é recuperável e a restauração não reautoriza compartilhamento.

As migrações são aditivas, sem importação automática, dedução biográfica ou reset. A adaptação de respostas antigas ocorre ao editar, preservando identidade, original e contrato anterior. Os arquivos de migração aplicados não são reescritos. Exportação pessoal inclui os novos registros, sempre no perfil autorizado. O executor administrativo de reset mantém sua lista delimitada anterior; esta versão não amplia essa autorização.

## Da ficha ao curso

Usar exemplos do meu repertório aceita uma resposta, uma ocasião ou uma combinação escolhida. O titular prepara uma versão textual, vê exatamente o que irá ao autor e confirma para aquele curso. Guardar a resposta ou guardar a versão ainda não autoriza o envio. É possível seguir sem repertório. As fontes e revisões ficam no serviço privado; o MCP recebe somente a projeção autorizada. Mudança ou retirada pertinente invalida usos derivados; outra ficha sem relação não revoga a seleção.

`scripts/prove-distinct-courses.ts` agora começa nos controles reais da ficha e da autorização, por `scripts/guided-course-input.ts`. `UM_FICHA_SYNTHETIC_TOPIC` varia um dado fictício fora das constantes. O texto efetivamente recebido pelo MCP aparece nos artefatos relidos. A produção de conteúdo nesse ensaio é determinística, explicitamente simulada; transporte HTTP/OAuth, persistência, inspeção, publicação local e estudo usam o serviço real de teste.

As três edições comparam figurinhas, bilhetes e ausência de repertório. Explicam por que `SELECT DISTINCT numero` sobre 7, 7 e 12 retorna dois valores e conserva três registros. Expõem os limites da comparação, retiram a pista e testam outro contexto. A atividade seguinte só usa tentativas depois da autorização específica. Nenhum curso real é publicado por esses scripts.

## Provas e limites

| Jornada | Evidência reproduzível |
| --- | --- |
| Entrada, primeiro toque atrasado, escolha explícita, coleção, teclado, 360/1440 | `simplified-repertoire.browser.ts`, `simplified-scopes.browser.ts` |
| Pergunta, duas ocasiões, exclusão individual, conflito entre aparelhos, fila e recibo perdido | `ficha-recovery.browser.ts`, `ficha.integration.test.ts` |
| Catálogo inteiro, variantes e persistência de todos os campos | `ficha-catalog.integration.test.ts`, `repertoire-question-bank.test.ts` |
| Paginação mista, homônimos, isolamento entre perfis do mesmo titular, fontes e gerações | `ficha-edge.integration.test.ts`, `repertoire-collection.integration.test.ts` |
| Colunas, repetição e ordem, perguntas locais, coautoria anterior, 320/360/390/1440, escuro e 200% | `natural-repertoire.browser.ts` |
| Recuperação de três formatos, histórias anotadas, importação fictícia e retorno à preparação | `simplified-drafts.browser.ts`, `repertoire-stories.browser.ts`, `simplicity.browser.ts` |
| Escolha de fontes na web, prévia idêntica ao MCP e revogação | `ficha.browser.ts`, `preparation-excerpt.browser.ts` |
| Teclado e Voltar nativos, offline, processo encerrado, recuperação e recibo único | `scripts/prove-simplified-android.ts` |
| Migração, preservação, reversão e restauração em bancos descartáveis | `scripts/prove-natural-migration.py` |

O ensaio Android usa emulador Android 16/API 36. Digitação, teclado, Voltar e encerramento do processo são nativos via ADB; navegação e inspeção usam também CDP. Capturas são bytes retornados pelos instrumentos, nunca downloads pela interface. Não houve acesso a pacotes pessoais, importação real, reset real ou uso de credencial de serviço para agir como titular.

Workers DeepSeek 4.1 Flash receberam somente arquivos de código e casos inventados, sem ferramentas ou contexto herdado, pela API oficial. O coordenador verificou as propostas, corrigiu erros e executou os testes. Revisão automática e interação automatizada não são aceite humano. Avaliação com participantes, aparelho físico e auditoria integral por leitor de tela permanecem pendentes.

A versão final distribuída é a 0.11.1. A conferência nativa levou à preservação do campo de busca durante a digitação; o teclado deixa de perder letras quando os resultados mudam. A [continuidade](continuidade-0.11.1.md) e o [recibo](evidencias/0.11.1/publicacao.json) registram identidades, gates, canais publicados e limites.
