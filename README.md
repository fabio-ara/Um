# Um

O Um é um aplicativo para preparar e estudar disciplinas de concursos públicos. Cada curso é desenvolvido integralmente para um perfil de estudante, a partir da disciplina real do edital, das fontes e do que já se conhece sobre a pessoa.

A preparação acontece na conversa com o ChatGPT conectado ao Um. O assistente reúne as informações, planeja o percurso, produz o conteúdo, relê o que foi salvo e corrige os problemas antes de publicar a edição completa. O estudo acontece no aplicativo, pelo navegador ou pelo Android, com explicações, exemplos, atividades e fontes já preparados. Quem estuda não precisa manter uma conversa com IA nem ter uma conta ChatGPT.

[Abrir o Um](https://fabio-ara.github.io/Um/) · [APK para Android](https://github.com/fabio-ara/Um/releases/latest) · [Manual do Um](docs/manual.md)

**16 de dezembro de 2026 — Um 0.12.0 publicado na web, no backend/MCP e no Android.** Coleção única, cadastro guiado compacto, leitura sem identificação duplicada e edição no próprio lugar. Perguntas progressivas, relações, tempo, originais e recuperação permanecem; listas não antecipam corpo privado. A autorização continua específica e revogável por curso.

Web e APK: `e6899cce956aa30d3b52e9a85f4f03dbfe386147`. Backend v34: `197b8e0`, com os mesmos 89 arquivos de runtime da revisão final. APK código 32 e assinatura existente. [CI](https://github.com/fabio-ara/Um/actions/runs/49909746107) e [Pages](https://github.com/fabio-ara/Um/actions/runs/49910819801) aprovados. Sem migração SQL, reset ou importação pessoal.

[Aplicativo](https://fabio-ara.github.io/Um/) · [APK 0.12.0](https://github.com/fabio-ara/Um/releases/tag/v0.12.0) · [Antes/depois e jornadas](docs/experiencia-0.12.0.md) · [Continuidade pública](docs/continuidade-0.12.0.md).

43 cenários selecionados de navegador e provas adicionais na web hospedada, MCP HTTPS/OAuth e Android 16 em emuladores, incluindo primeira instalação e atualização. Domínio, typecheck, build e CI conferidos no alcance da continuidade. **Sem aceite humano**, aparelho físico ou auditoria integral de leitor de tela; limitação da árvore dinâmica do UIAutomator documentada. Cursos comparativos somente no ambiente local fictício.

301 testes de domínio/integração e 41 cenários selecionados de navegador aprovados, além das provas hospedadas de web/MCP e do Android 16 em emulador. **Sem aceite humano**, aparelho físico ou auditoria integral de leitor de tela. Cursos comparativos publicados somente no ambiente local fictício.

## Como o Um procura ensinar

O percurso é organizado pelas relações que precisam ser compreendidas. Um exemplo apresenta uma situação; a explicação mostra o que acontece e por quê; a terminologia técnica nomeia o que foi construído; uma formulação mais geral permite reconhecer o conceito em outro contexto. Essa sequência orienta a autoria, sem impor o mesmo molde a todas as telas.

Simplicidade significa facilitar a compreensão. O texto conserva os conceitos, as condições e o vocabulário exigidos na prova. Quando uma relação precisa de mais desenvolvimento, a explicação pode ocupar mais espaço ou mais telas. Parágrafos, tabelas, diagramas e exemplos ajudam a tornar o raciocínio visível; uma tela não precisa conter uma pergunta para ter valor didático.

As atividades distinguem **aplicação**, que exige usar o conhecimento em uma situação nova, e **recuperação de memória**, na qual a informação procurada não deve ser antecipada antes da tentativa. Depois de responder, o estudante recebe um retorno que explica as alternativas. Errar não impede continuar.

O [guia pedagógico](docs/pedagogia-compreensao.md) desenvolve esses critérios com exemplos e limites.

## O papel da personalização

O perfil pode reunir experiências, interesses e referências familiares, além de conhecimentos declarados, respostas de diagnóstico e histórico de estudo. Essas informações têm procedências distintas: uma profissão não prova domínio de uma disciplina; uma tela percorrida não prova aprendizagem; a opinião de outra pessoa não vira resposta do estudante.

Pessoas, lugares e episódios significativos podem servir de apoio às explicações, quando o estudante quiser compartilhá-los. Esse convite é opcional e pertence à preparação do perfil. A personalização deve modificar os pontos de partida, as relações explicadas e os exemplos quando isso for pertinente. Trocar os nomes de personagens de um curso genérico é insuficiente.

O repertório é facultativo e pode ser respondido em pequenas etapas no Um. Autorizar uma referência exige uma escolha explícita para aquela preparação; guardar no aplicativo não equivale a enviar ao ChatGPT. Sem repertório, o curso conserva cobertura e rigor, usando exemplos claros sem alegar familiaridade.

Veja [perfis e questionários](docs/perfis-questionarios.md).

## Como estudar

Entre na conta ou use o código recebido; escolha um perfil somente quando houver mais de um. **Estudar** apresenta cursos, preparações e questionários diretamente. Abrir o cartão de uma edição pronta mostra seu índice. Um assunto retoma a posição registrada e abre em uma aba; assuntos e fontes podem permanecer abertos para consulta.

Três registros ajudam a organizar o estudo e têm significados diferentes:

| Registro | O que representa |
| --- | --- |
| Progresso | Telas efetivamente percorridas; saltar páginas não completa as intermediárias. |
| Revisar erros | Pendências decorrentes das respostas, ligadas ao conhecimento que precisa ser revisto. |
| Marcações | Escolhas voluntárias de telas às quais o estudante quer voltar. |

O estudo sem conexão exige conteúdo armazenado no dispositivo e direitos que permitam sua conservação. Abrir um material online não garante que ele ficará disponível offline. A sincronização envia os registros de estudo quando a conexão retorna; a organização das abas permanece local ao dispositivo. O [guia de estudo](docs/estudar.md) explica a navegação e esses cuidados.

## Preparar para si ou para outra pessoa

Uma conta pode administrar mais de um perfil. A preparação recupera as informações já existentes antes de solicitar novas respostas. Questionários podem conhecer o repertório geral do perfil ou investigar conhecimentos de uma disciplina específica.

Outra pessoa pode estudar por um código de acesso, sem criar conta. Esse acesso fica limitado ao estudo compartilhado e não concede poderes de administração. Também é possível transferir o mesmo perfil para uma conta, mediante aceite, conservando cursos e histórico.

O [guia de preparação](docs/preparar-cursos.md) acompanha a produção, a revisão integral e a publicação. A alteração das orientações de autoria vale para as preparações que as adotarem; ela não reescreve automaticamente cursos já publicados.

## O que está disponível

A web e o APK público oferecem a versão **0.12.0**. **Estudar** reúne cursos, projetos, preparações e questionários. **Meu repertório** abre Minha coleção; **Adicionar** conduz por perguntas progressivas, sem IA no preenchimento. Cada resposta ou ocasião pode ser corrigida separadamente, com referências reutilizáveis, originais e rascunhos preservados. Consulte as identidades, provas e limites no [status da entrega](STATUS.md).

O [estado atual](docs/estado-atual.md) identifica a versão web publicada, o backend, o APK público, as condições de uso e os limites. A documentação não promete aprendizagem garantida nem certifica automaticamente a qualidade de todo conteúdo produzido por IA.


## Documentação

- [Manual do Um](docs/manual.md): visão completa do funcionamento e regra de atualização da documentação.
- [Estado atual](docs/estado-atual.md): versão web e backend publicados, situação do APK e limites atuais.
- [Relatório 0.7.1](docs/repertorio-guiado-0.7.1.md) e [matriz focal](docs/repertorio-guiado-aceite.md): publicação, provas e limites do ensaio. O [relatório 0.6.0](docs/concursos-simplicidade-0.6.0.md) conserva o histórico anterior.
- [Relatório da consolidação 0.5](docs/consolidacao-0.5.0.md): evidências históricas daquela entrega.
- [Primeiros passos](docs/primeiros-passos.md): começar a preparar ou a estudar.
- [Pedagogia](docs/pedagogia-compreensao.md): compreensão, rigor, exemplos e atividades.
- [Revisão de literatura](docs/revisao-de-literatura.md): fundamentos, decisões de desenho e limites das alegações.
- [Bibliografia](docs/referencias.md): fontes, acesso registrado e limites de uso.
- [Rastreabilidade pedagógica](docs/rastreabilidade-pedagogica.md): ligação entre critérios, decisões e verificação.
- [Preparar cursos](docs/preparar-cursos.md): trabalho pelo ChatGPT e revisão antes da publicação.
- [Estudar](docs/estudar.md): índice, abas, fontes, progresso, revisão e retomada.
- [Perfis e questionários](docs/perfis-questionarios.md): personalização sem inventar informações.
- [Dados e acesso](docs/dados.md): compartilhamento, transferência, edição e exclusão.
- [Privacidade](docs/privacidade.md): autorizações, memória, evidência de estudo e limites da revogação.
- [Governança operacional](docs/governanca-operacional.md): responsabilidades, revisão e critérios de publicação.
- [Validação e entrega](docs/validacao-entrega.md): verificações técnicas, gates e condições de promoção.
- [Status da entrega](STATUS.md): canais publicados, provas locais fornecidas, pilotos e pendências.
- [Mapa da documentação](docs/README.md): guias atuais e referências históricas e técnicas.

## Licenças

O código é distribuído sob a [licença MIT](LICENSE). Componentes reaproveitados conservam os [avisos de terceiros](THIRD_PARTY_NOTICES.md). Os direitos de cada fonte de estudo são próprios e precisam ser respeitados; a licença do aplicativo não libera automaticamente os materiais utilizados em um curso.

## Repertório guiado — 7/12/2026

O [guia do repertório guiado](docs/repertorio-guiado.md) descreve os cartões de temas, as perguntas opcionais, a distinção entre rascunho e confirmação, a retomada e os controles de uso da versão 0.7.1. A atualização preserva os registros anteriores, sem novo reset. Confirmar uma resposta offline a salva no aparelho; após o recibo do servidor, a mensagem informa a sincronização. O [relatório da entrega](docs/repertorio-guiado-0.7.1.md) distingue publicação, testes e a autoria concluída no ChatGPT e retomada em outra conversa.
