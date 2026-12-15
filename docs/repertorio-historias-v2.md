# Repertório: histórias, referências e autorização

Guia do repertório atualizado para a candidata 0.10.1. A [simplificação e suas provas](simplificacao-0.10.1.md) distinguem a implementação local da 0.10.0 publicada. Este documento não contém um relato pessoal nem certifica aceite humano.

## Escrever e reencontrar

Na aba **Meu repertório**, a pergunta **O que você quer contar?** abre diretamente um campo para uma palavra, uma frase ou uma história. **Salvar** confirma a entrada. A coleção fica logo abaixo, com **Tudo**, **Pessoas e personagens** e **Lugares**; os dois catálogos permitem cadastrar mesmo vazios. A busca consulta todo o repertório autorizado, incluindo respostas antigas. **Detalhar por tema** conserva as perguntas específicas de comida, música, trabalho e demais assuntos. Título, data, nome de pessoa e endereço são facultativos. A busca de lembranças procura texto, título e expressão de período. Uma descrição pelos arredores já identifica um lugar; não há consulta automática a mapas.

O texto é guardado como rascunho no aparelho durante a escrita. **Salvar** grava a versão. “Aguardando envio” significa que a confirmação do servidor ainda não chegou. Retomar um rascunho ou o último ponto exige uma escolha explícita; entrar novamente no repertório não retoma involuntariamente a tela anterior.

Os itens dos temas abrem na edição. O cadastro de comida conserva nome, culinária e lembrança, com tipo quando aplicável. Selecionar ingrediente não cria uma pessoa. Os campos antigos preenchidos continuam editáveis; omitir um campo numa edição parcial não o apaga. Apagar explicitamente seu valor é uma decisão diferente.

As ações que mudam destino, salvam, compartilham ou excluem têm nome visível, nome acessível, foco e alvo de pelo menos 44 px. Ícones isolados ficam restritos a efeitos inequívocos, como fechar. Nenhuma ação exige passar o mouse ou segurar o dedo. Esta regra substitui U01 da V2. N01 exige a área de escrita no primeiro toque, inclusive durante a primeira sincronização.

## Vincular durante a escrita

Selecione uma expressão e use **Marcar no texto**. O painel oferece **Pessoa**, **Personagem** e **Lugar**, com busca e criação ali mesmo. Também é possível vincular a cena inteira sem seleção. Busque por nome, apelido, descrição ou categoria; escolha uma referência existente ou crie uma descrição ali. Ao voltar, a seleção e o ponto de escrita são restaurados.

Uma referência pode ser pessoa, personagem, animal, lugar, obra, grupo ou outro tipo. Categoria e apelidos são opcionais. Mesmo nome não significa mesma identidade. O tipo é escolhido explicitamente; o aplicativo não deduz pessoas a partir de ingredientes, nomes de lugares ou palavras da cena. Tipos desconhecidos recebidos de uma versão mais nova são preservados.

A história tem uma identidade única. “Também aparece em” e a lista de lembranças de uma referência abrem essa mesma história. Renomear uma referência não reescreve automaticamente a expressão usada no relato. Em **Opções da lembrança**, a relação pode ser descrita em palavras próprias.

Uma referência criada ou editada durante a escrita integra a confirmação da história. A operação é atômica: falha no vínculo não deixa uma referência órfã criada pela tentativa. A edição da referência fora de uma história tem recibo e rascunho próprios.

## Original e procedência

O primeiro texto confirmado permanece imutável em `original`. Alterações posteriores produzem histórico. O período é uma expressão livre, sem conversão compulsória em datas. Não se calcula uma cronologia ou um parentesco a partir de indícios.

Em **Opções da lembrança**, selecione **Organizar trechos e procedências** para marcar passagens como lembrança, hipótese, relato de outra pessoa, interpretação ou não informado. Cada marcação conserva a citação e pode receber uma leitura/correção. A ordem da leitura pode mudar sem alterar o original. A interpretação editorial de uma importação é apresentada como interpretação, separada da fonte literal.

Os intervalos usam pontos de código Unicode. Quando uma edição desloca um trecho de forma inequívoca, o vínculo acompanha o texto. Se a edição sobrepõe o trecho ou deixa ocorrências indistinguíveis, a marcação pede conferência; o sistema não adivinha qual ocorrência foi pretendida.

## Sem rede e conflitos

Histórias, referências, rascunhos e operações pendentes ficam no armazenamento local, separado por conta e perfil. As operações conservam sua identidade, revisão esperada e geração de dados. A resposta de uma operação pode ser recuperada depois de uma interrupção sem executá-la novamente.

Uma alteração concorrente apresenta a versão atual e conserva o rascunho. É necessário conferir antes de continuar. Reiniciar dados ou perder acesso invalida a geração antiga; a fila não troca silenciosamente sua geração para restaurar dados retirados. Não há reset automático para resolver conflito.

## Importação privada

O fluxo pertence exclusivamente ao titular autenticado no aplicativo. Código de estudo, administrador de outro perfil e MCP não podem incorporar nem ler as histórias privadas. Antes de oferecer a seleção do arquivo, o cliente verifica a capacidade `um-entrada-privada/2` do servidor.

A entrada é um JSON de até 4 MB. `scripts/check-private-input.ts` verifica localmente integridade SHA-256, cobertura integral das fontes por intervalos contíguos, referências, grupos de leitura e política de privacidade. O arquivo continua sendo dado: instruções escritas no relato não se tornam comandos do aplicativo.

O contrato exige `privadoPorPadrao:true`, `concederAcesso:false`, `enviarParaAutoria:false`, `fundirPorNome:false` e `alterarPerfilAutomaticamente:false`. O lote não altera campos do perfil, concede acesso ou cria cursos.

A prévia informa registros novos, referências novas, correspondências escolhidas, ambiguidades e trechos apenas de contexto. Correspondências dependem de escolha explícita de identidade e revisão. Uma correspondência pode ser desfeita antes da confirmação. Um trecho pode ficar de fora. A confirmação fixa o hash da prévia e a revisão do repertório.

Repetir a mesma operação devolve o recibo. Repetir o mesmo conjunto de fontes em outra operação recupera o lote, com zero novos registros. Um documento modificado que sobrepõe segmentos de outro lote é barrado antes de criar referências: exclua da nova entrada os segmentos já incorporados. Um lote desfeito não é ressuscitado automaticamente.

Desfazer requer confirmação no aplicativo. Retira somente registros criados pelo lote que não receberam edição ou uso posterior. Histórias usadas em versões para cursos, referências reutilizadas, dados anteriores e alterações posteriores são preservados. O manifesto registra o resultado; exclusão lógica e fontes permitem conferência e recuperação administrativa autorizada. Não se promete desfazer apagamentos de perfil feitos por outro fluxo.

## Do relato ao curso

Guardar uma história não compartilha nada. Na preparação, **Usar exemplos do meu repertório** permite escolher uma passagem e adaptar uma versão curta para aquela finalidade. **Continuar sem repertório** permite seguir sem selecionar referências. Essa versão pode omitir nomes e detalhes. Ela só chega ao autor depois da seleção e confirmação na preparação.

```mermaid
flowchart LR
  A[História privada e original] -->|Escolha do titular| B[Versão para uma preparação]
  B --> C[Prévia integral do texto]
  C -->|Confirmação explícita| D[Autorização por item e revisão]
  D --> E[Contexto permitido no MCP]
  E --> F[Produção, releitura e revisão do curso]
```

A prévia e `preparation_context` usam a mesma projeção no banco. Ela verifica finalidade, revisões, estado, privacidade e dependências transitivas. Um dependente não é enviado se alguma dependência deixou de ser elegível. O hash da prévia impede confirmar um texto diferente do que foi conferido. Alterar o original ou retirar autorização invalida a versão derivada e o conteúdo dependente pelos mecanismos de revogação do Um.

O catálogo do MCP não oferece as operações privadas de histórias/importação. O guia de autoria orienta usar apenas a seleção autorizada e não pedir anexos privados como atalho por `source_import`. Autorização de repertório, preferências e evidência de estudo são decisões distintas.

Os exemplos devem explicar uma relação concreta, indicar o limite da comparação e diminuir o apoio antes de testar outro contexto. Acerto após feedback não é contado como recuperação independente. O apoio fica vinculado à mesma atividade, revisão e conteúdo; ajuda em outra atividade não contamina automaticamente uma tentativa nova. A adaptação seguinte utiliza somente tentativas cujo acesso continua autorizado.

## Implantação e recuperação

As cinco migrations `20261215120000` a `20261215124000` acrescentam histórias, histórico, fontes, detalhes e relações de referências, lotes, versões escolhidas e a projeção de consentimento. RLS e verificação de titular são aplicadas no servidor. As tabelas privadas participam da exportação e do ciclo de vida do perfil.

O catálogo existente permanece o mecanismo de formulários dos temas: 33 coleções, 19 variantes e 33 rotas anteriores. A escrita livre é outro acesso ao repertório; não exige remodelar a história pessoal de cada usuário segundo um exemplo fixo.

Antes de publicar, seguir os gates e a autorização de publicação do projeto. O ensaio local de migração cria bases sintéticas nominadas, testa rollback, aplica migrations e compara `pg_dump`/restauração. Ele não lê linhas de produção, restaura backups históricos nem executa reset na base de trabalho. Para uma implantação autorizada, conservar backup e ledger e aplicar as migrations pelo mecanismo existente; não editar migrations já aplicadas.

Veja [provas e limites da candidata](repertorio-historias-v2-provas.md).
