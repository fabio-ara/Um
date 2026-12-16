# Continuidade do Um 0.12.0 — experiência e edição

Este registro acompanha a candidata de publicação. Os recibos dos canais serão acrescentados após a conferência da distribuição. A versão anterior publicada e suas identidades estão em [0.11.1](continuidade-0.11.1.md); não confundir a revisão de código com implantação já confirmada.

## O que foi integrado

Minha coleção é o destino único de Meu repertório, também no perfil vazio. Adicionar abre famílias compactas e perguntas progressivas; experiência e rotina começam pela pergunta natural. Identificação aparece uma vez, edição ocorre no lugar da resposta, opções secundárias ficam no menu contextual e retiradas distinguem resposta, ocasião e ficha. Busca abre a ocasião correta e Voltar restaura filtro, foco e rolagem.

Listagens e seleção de fontes deixaram de antecipar corpo privado. Referências podem ser conferidas antes de reutilizar; relações manuais, fases e ocasiões conservam papéis, palavras e proveniência. A prévia por curso coincide com o contexto do MCP; não há novo acesso do autor às fichas privadas. Rascunhos antigos, offline, conflitos, originais, importação privada existente e autorização revogável permanecem.

Veja [decisões, medidas e jornadas](experiencia-0.12.0.md), [manual](manual.md) e [primeiros passos](primeiros-passos.md). N01 exige coleção e Adicionar; U01 é seletiva, com nomes visíveis nas decisões e ícones contextuais apenas quando claros. Não há migração SQL, reset ou importação pessoal nesta versão.

## Verificação local

TypeScript, build web e Deno aprovados. A suíte de domínio executou 329 testes: 326 passaram, dois foram dispensados por configuração opcional e um revelou erro na recuperação de dados antigos. A comparação indevida de revisões de contratos diferentes foi substituída pela comparação dos instantes de retirada; os 17 testes pertinentes passaram após a correção. O apresentador passou em 20 testes, incluindo tempo composto e enunciado próprio literal. O registro final consolida as jornadas de navegador e Android sem alegar execução integral de toda a suíte histórica.

As provas usam perfis fictícios vazios, oito e 28 itens, 21 registros antigos e três formatos de rascunho. Cobrem originais, retirada e recuperação, vínculos, relações, busca, composição de texto, ocasião encontrada, perfil, códigos restritos, conexão lenta, offline e conflitos. A interface foi medida em 320, 360, 390, 768 e 1440 px, com teclado, alvos de toque, tema escuro e texto ampliado. Capturas são de viewport e dados sintéticos.

Foram produzidas, relidas, revisadas e estudadas duas edições locais sobre listas e três sobre SELECT DISTINCT. Autorização, transporte MCP HTTP/OAuth e persistência são reais; composição de conteúdo é determinística e declarada. A comparação musical é substantiva, tem limite explícito e é retirada na transferência. Tentativas só orientam a atividade seguinte após autorização. Nenhum curso real foi publicado.

Workers oficiais DeepSeek 4.1 Flash receberam código público e situações inventadas, sem contexto herdado ou ferramentas. Propostas e críticas foram verificadas pelo coordenador, que corrigiu e integrou. Não houve avaliação humana, aparelho físico ou auditoria integral de leitor de tela. O aviso de tamanho do bundle permanece.

## Onde continuar

`src/web/ficha-view.ts` concentra a interface compartilhada por web e Android. `src/repertoire-display.ts` apresenta valores por metadados; `src/repertoire-relations.ts` implementa relações manuais sobre as tabelas existentes. `src/repertoire-ficha.ts`, `repertoire-collection.ts`, `repertoire-stories.ts` e `preparations.ts` preservam compatibilidade, privacidade e consentimento. `tests/experience.*`, os testes anteriores atualizados e `scripts/prove-list-courses.ts` documentam o contrato sem depender de material privado.

Uma continuação deve partir do commit distribuído conferido, preservar a assinatura Android, direitos e recibos e respeitar o novo pedido. Publicar software não autoriza publicar cursos particulares nem enviar repertório privado ao MCP.
