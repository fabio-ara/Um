# Privacidade e pedidos sobre dados

Este guia descreve, para o **Um 0.0.1**, quais informações o serviço utiliza, como você controla o que sai do aplicativo e quais limites existem na correção, retirada e exclusão.

## Responsável e contato

O responsável indicado para o Um é **Fabio Ara**, mantenedor do projeto `fabio-ara/Um`. O canal para pedidos sobre dados é **[fabioeidiara@gmail.com](mailto:fabioeidiara@gmail.com)**.

Para pedir acesso, correção, exportação, retirada de autorização ou exclusão, informe o perfil e o pedido. Não envie senha, código de acesso, documento de identidade ou dados pessoais desnecessários por iniciativa própria. Quando for preciso confirmar a titularidade, use o acesso autenticado da conta ou o vínculo já registrado e solicite somente o indispensável.

## O que o Um utiliza

| Finalidade | Dados e observações |
| --- | --- |
| Entrar e manter a conta | E-mail, senha ou sessão, dados de autenticação e registro de acessos. A autenticação pode ser compartilhada com outros serviços; excluir um perfil do Um não exclui automaticamente a identidade de acesso. |
| Manter perfis | Nome ou apelido, descrição, campos preenchidos, procedência quando disponível, visibilidade e histórico de edições. |
| Guardar o repertório | Relatos, eventos, fichas, marcações, ligações, notas e rascunhos, com revisões, relações e histórico. É facultativo e privado do perfil titular. |
| Planejar e preparar cursos | Objetivo da preparação, etapa, autorizações, fontes e versões, plano de cobertura, alvos, apoios e registros de revisão. |
| Entregar exemplos ao autor | Somente as projeções mínimas autorizadas na preparação, na revisão exata, com o texto recortado que você conferiu na prévia. |
| Responder questionários | Enunciados, versões, regras de exibição, rascunhos e respostas, com origem, respondente e histórico de envios. |
| Acompanhar o estudo | Telas percorridas, tentativas, alternativas escolhidas, acertos e erros de atividade, revisões, marcações, posições e, quando ativadas, respostas discursivas. |
| Estudo em grupo | Nome escolhido, participação nos grupos, bloco e progresso compartilhado, indicação de posição recente ou última posição conhecida, convites e autorização para reelaboração conjunta. |
| Avaliar respostas discursivas | Resposta, rubrica e parecer localizado, quando o estudante autoriza esse uso na preparação. |
| Guardar arquivos e fontes | Arquivos anexados ou preparados, metadados, direitos de uso, estado de remoção e registro de exclusão pendente. |
| Executar e proteger o serviço | Recibos de operação, identificadores, estados de sincronização e registros técnicos de erro. O código do Um não registra o corpo das respostas nem credenciais nesses registros. |

Os dados guardados no aparelho dependem do uso. O navegador mantém um armazenamento local por conta ou sessão e perfil para acelerar leituras, guardar rascunhos e enfileirar alterações sem conexão. Os arquivos públicos do aplicativo podem ficar guardados para abrir sem conexão; respostas privadas não entram nesse cache público.

## O que fica privado e o que pode ser compartilhado

O repertório é privado do perfil titular. Ele não aparece para outros perfis, não é aberto por um código de estudo e não é entregue automaticamente ao ChatGPT ou a um cliente conectado. Editar ou excluir uma entrada muda a revisão e pode retirar versões e derivados controlados pelo Um.

Os campos do perfil, as respostas dos questionários e o histórico de estudo são registros diferentes do repertório. Uma resposta de questionário não vira automaticamente uma lembrança, um interesse ou uma prova de domínio. Um questionário pode ser respondido no aplicativo sem que o autor receba as respostas na conversa. Para levar uma informação à conversa de preparação, registre-a no repertório e escolha-a na autorização da preparação, ou descreva-a você mesmo no chat.

Aquilo que você envia em uma conversa com o ChatGPT ou entrega a um cliente conectado passa a depender também das regras desse serviço e do operador da conversa. Excluir uma entrada no Um não apaga uma cópia que já foi para uma conversa, um arquivo exportado ou outro sistema.

## Autorizações em camadas

O Um separa três decisões que podem ser concedidas e revogadas em momentos diferentes:

1. **Conexão do cliente por MCP.** A tela **Conectar ao Um** mostra o nome do cliente, o destino da autorização e se ele pede somente leitura ou leitura e alteração. Use **Autorizar conexão** ou **Negar conexão**. Em **Conta → Autorizações**, abra o aplicativo e use **Desconectar** para encerrar a conexão com a conta. O Um pede confirmação.
2. **Acesso ao repertório pelo cliente.** Em **Conta → Autorizações**, abra o aplicativo. Escolha o acesso ao repertório do perfil e use **Salvar acesso**. É possível autorizar a leitura de um relato, a leitura do repertório ou a leitura e edição, se a conexão permitir. Para retirar apenas essa autorização, escolha **Sem acesso**, salve e confirme. Esse acesso dura 24 horas. Alterações propostas pelo cliente no repertório aparecem para você conferir; elas só são gravadas com **Autorizar este conjunto**. Sem essa permissão, o cliente não lê nem organiza o acervo pessoal.
3. **Uso de cada entrada em um curso.** Na preparação, **Usar entradas do meu repertório** escolhe entradas específicas e mostra a prévia real do texto recortado que o autor receberá. **Salvar autorização** confirma apenas aquela seleção, revisão, finalidade e autor. **Retirar autorização** encerra o uso. O autor recebe uma projeção mínima, sem o restante da ficha, do relato ou do evento, sem rascunhos e sem identificadores de vínculos, obras ou familiares.

Na preparação também existem autorizações opcionais para a avaliação posterior de respostas discursivas avaliativas e para o uso de tentativas, apoios e percurso na preparação de novas explicações e atividades. Elas não são necessárias para estudar nem para autorizar a escrita sem esses dados.

A projeção enviada ao autor contém um texto recortado de até 500 caracteres por entrada selecionada, além do tipo, da revisão e de uma identificação técnica usada para controlar o curso. Rascunhos não são aprovados. Se uma entrada for alterada, excluída ou tiver uma nova revisão, ou se você retirar a autorização, as autorizações antigas deixam de valer; rascunhos de curso, publicações, questionários e fontes pessoais controlados pelo Um que dependiam deles são suspensos ou retirados. Uma edição já entregue a outro serviço ou guardada fora do Um não pode ser apagada pelo aplicativo.

O acesso por código de estudo é limitado aos cursos e questionários liberados para aquele código. Ele não acessa o repertório nem a administração da conta. O estudo em grupo compartilha somente o nome escolhido e a posição por bloco; colegas não recebem suas respostas, referências ou mapa de erros.

## Onde ficam os dados e por quanto tempo

Conta, banco de dados e arquivos privados usam a infraestrutura do projeto Supabase do Um. O fornecedor possui políticas próprias de localização, suporte, segurança e transferência de dados; o GitHub hospeda o código e a documentação pública, que não devem conter dados pessoais de perfis. O ChatGPT e outros clientes conectados tratam os dados recebidos conforme suas próprias condições e políticas de retenção.

Cursos, respostas, repertório e histórico ficam disponíveis até correção, retirada compatível ou exclusão do perfil ou dos dados pertinentes. Não há expiração automática por inatividade implementada. A exclusão de uma entrada do repertório pode retirar versões e derivados, mas não recupera nem apaga cópias externas. A exclusão de um perfil remove os dados vinculados a ele no serviço e interrompe o acesso; a identidade de autenticação da conta e eventuais dados de outros perfis não são apagados por isso.

Recibos de operações conservam identificadores e o resultado mínimo necessário para reconhecer repetições e recuperar envios; não são cópias do texto das respostas. A remoção de arquivos pode ficar pendente até ser confirmada pelo armazenamento, e o aplicativo mostra o estado dessa remoção. Não há promessa de retenção infinita nem de recuperação automática de cópias de backup.

O responsável pode manter cópias de preservação fora do ambiente de produção para recuperação e auditoria. Essas cópias devem ser privadas, identificadas e descartadas quando não forem mais necessárias. Antes de restaurar uma cópia, exclusões e retiradas posteriores devem ser reaplicadas para não voltar a servir dados que já tinham sido removidos.

## Dispositivos, uso sem conexão e revogação

O conteúdo guardado no aparelho depende dos direitos de cada fonte. Abrir um curso ou uma fonte com conexão não garante que todo o material possa ser conservado para uso offline. O aplicativo guarda o que foi aberto e permitido, mantém uma fila de alterações pendentes e tenta enviá-la quando a conexão volta.

Quando uma autorização é retirada, uma fonte é alterada ou uma limpeza de dados acontece, os aparelhos reconectados retiram as cópias locais antigas dos derivados afetados. Um aparelho que nunca reconecta, uma cópia exportada ou um arquivo guardado fora do Um não podem ser apagados remotamente pelo serviço. Se uma alteração local ainda não confirmada tiver sido feita antes de uma limpeza, ela pode aparecer em **Rascunhos preservados neste aparelho** para você copiar ou excluir, sem reenvio automático.

Sair da conta limpa os dados locais daquele acesso no aparelho. Limpar os dados do navegador, desinstalar o aplicativo ou perder o aparelho antes de sincronizar pode eliminar rascunhos e operações que nunca chegaram ao serviço.

## Correção, exportação, exclusão e transferência

Em **Conta → Perfis**, o titular pode editar os campos do perfil, exportar os dados em partes JSON, tornar o perfil privado, retirar o acesso do criador e excluir o perfil. A exportação pode ser copiada para a área de transferência; arquivos preparados podem ter restrições de cópia. Cópias exportadas para fora do Um não são recolhidas nem protegidas por controles do aplicativo.

No repertório, você pode corrigir uma entrada, descartar um rascunho, desfazer uma alteração quando disponível e excluir entradas ou marcações. Uma exclusão definitiva não tem desfazer. Alterar ou retirar uma autorização impede novos usos e retira os derivados controlados pelo Um, mas não apaga o que já saiu para conversas ou outros sistemas.

A transferência de um perfil para outra conta preserva cursos, progresso e histórico. O administrador anterior perde o acesso, e as autorizações de autoria externa concedidas antes da transferência deixam de valer; o novo titular precisa autorizar novamente o que desejar compartilhar. Para encerrar a identidade de autenticação da conta ou fazer um pedido que não esteja disponível no aplicativo, use o contato indicado acima.

## Terceiros, cuidados e limites

Não é necessário fornecer endereço, documento, saúde, religião ou detalhes íntimos para estudar ou preparar um curso. Ao mencionar outras pessoas, prefira apelidos, relações ou descrições mínimas e evite dados que não sejam necessários ao exemplo. Quem registra uma informação sobre terceiro deve respeitar os direitos dessa pessoa; o consentimento de quem responde não substitui automaticamente os direitos de quem é citado.

O Um não deve ser usado para diagnosticar personalidade, crença, saúde ou capacidade, nem para inferir domínio a partir de gosto, reconhecimento de nome, percentual percorrido ou uma resposta isolada. O serviço não verifica idade e não foi desenhado especificamente para crianças e adolescentes; uso nesse público exige avaliação própria antes de ampliar a oferta.

A LGPD e o RGPD são referências de proteção de dados, sem que se possa afirmar que todas as suas regras se aplicam automaticamente a qualquer operação do projeto. O enquadramento depende da oferta e das pessoas atendidas. Em caso de suspeita de acesso indevido, entre em contato com o responsável para conter o acesso, avaliar o alcance e orientar as medidas cabíveis; não há notificação automática a terceiros nem contratação de serviços de resposta a incidentes em nome do responsável.

Veja também [Manual do Um](manual.md), [Perfis, repertório e questionários](perfis-questionarios.md), [Preparar e revisar um curso](preparar-cursos.md) e [Estudar no Um](estudar.md).
