# Operação, retenção e recuperação

Este guia descreve a operação do **Um 0.6.0**, preservando as responsabilidades e os limites definidos na consolidação 0.5. Consulte a revisão efetivamente distribuída, as provas e os limites em [Estado atual](estado-atual.md) e no [relatório corrente](concursos-simplicidade-0.6.0.md).

## Responsabilidade e alcance

Fabio Ara é o responsável indicado pelo mantenedor. Pedidos sobre dados: **fabioeidiara@gmail.com**. O mesmo responsável coordena a resposta a incidentes e a decisão de restaurar o serviço. Não há empresa, encarregado contratado, equipe jurídica ou plantão permanente identificados nesta entrega; não se atribuem esses papéis a um modelo de IA.

A preparação contempla estudo adulto de concursos, inicialmente Informática para a CETESB, e integração pessoal facultativa. O uso comercial, institucional ou exclusivamente doméstico não foi definido. Por isso, a documentação não invoca a exceção doméstica como dispensa de direitos. Não estão homologados atendimento dirigido a menores, diagnóstico psicológico, inferência de características sensíveis ou classificação de capacidade pela escrita.

O desenho separa o serviço solicitado — acesso, persistência e estudo — dos usos opcionais: repertório, envio de contexto ao autor no ChatGPT, avaliação discursiva e compartilhamento de posição. Esses usos têm controles específicos. O enquadramento jurídico definitivo depende do alcance efetivo do serviço e das pessoas atendidas; os controles técnicos não são uma certificação de LGPD ou RGPD. Ampliação de público ou finalidade exige rever esse enquadramento antes de abrir o fluxo correspondente.

### Acesso possível por menores

A análise de 2 de dezembro considerou a oferta efetiva: site público, cadastro por e-mail e códigos que um administrador pode fornecer a terceiros. Não há verificação de idade. Portanto, embora o percurso ensaiado seja adulto, um adolescente pode alcançar o aplicativo; o tema concurso não impede esse acesso. Não se mediu a idade do público nem se presume que uma frase “18+” resolva a questão.

As salvaguardas existentes incluem repertório facultativo, nenhuma resposta pré-marcada, contexto externo desautorizado por padrão, controles de retirada, ausência de anúncios comportamentais e de classificação psicológica. Elas reduzem exposição, mas não substituem uma avaliação específica do melhor interesse e das hipóteses legais. A [orientação da ANPD](https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-divulga-enunciado-sobre-o-tratamento-de-dados-pessoais-de-criancas-e-adolescentes) exige que esse interesse prevaleça no caso concreto. Oferta dirigida a menores e coleta sistemática de informações sensíveis permanecem fora da homologação desta entrega. O responsável deve avaliar esses fluxos antes de ampliá-los, sem usar dados reais de menores como ensaio de software.

## Inventário operacional confirmado

| Componente | Fato confirmado | Limite |
| --- | --- | --- |
| Banco, Auth e Storage | Projeto Supabase compartilhado existente, região `sa-east-1`, plano Free | Outros produtos e contas compartilhadas devem ser preservados. A região do banco não descreve todo o processamento do fornecedor. |
| Distribuição | GitHub, repositório público `fabio-ara/Um` e Pages | Não colocar respostas, dumps, tokens ou evidências pessoais no repositório, artefatos públicos ou logs de CI. |
| Autoria externa | ChatGPT, iniciado por operador com autorização vigente | O operador pode ver o contexto recebido. Não há exclusão remota garantida de uma conversa ou exportação externa. |
| Desenvolvimento | Modelos e workers recebem código e fixtures sintéticas | Não é autorização para encaminhar respostas pessoais a outros modelos. |
| Acesso a dados | Responsável e credenciais operacionais existentes | Não foram criadas contas de fornecedores, serviços pagos ou contratos adicionais nesta entrega. |

O [DPA do Supabase](https://supabase.com/legal/customer-resources/data-processing-addendum), sua [explicação de transferências](https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq), a [declaração do GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) e a [retenção do ChatGPT](https://help.openai.com/en/articles/8983778-chat-and-file-retention-in-chatgpt) foram consultados. Isso não comprova aceitação contratual, configuração da conta de cada autor ou mecanismo jurídico para toda transferência. Não enviar dados sensíveis de terceiros como se essas questões estivessem resolvidas.

## Prazos e descarte

| Registro | Comportamento vigente |
| --- | --- |
| Perfil, repertório, respostas e cursos | Permanecem enquanto o perfil os conserva; não existe expiração automática por inatividade. Exclusão e retirada atingem os derivados identificados. |
| Cache e fila offline | Persistem no aparelho para estudo e sincronização. Mudanças de autorização/exclusão invalidam operações antigas quando o aparelho reconecta. Um aparelho permanentemente desconectado não é declarado apagado. |
| Tokens MCP | Acesso de 15 minutos, renovação limitada à autorização de até 30 dias; a revogação é conferida no servidor. |
| Convites e códigos | Prazo registrado em cada emissão e revogação própria. Vencimento não equivale à eliminação de todos os recibos. |
| Logs de API e banco do fornecedor | A documentação atual informa **1 dia no plano Free**. Essa duração não se estende por analogia a todo log de suporte, segurança, autenticação ou do dispositivo. |
| Recibos e registro de exclusões | Identificadores, revisões e resultados mínimos; sem cópia da resposta excluída. Não há expiração automática do registro de exclusões: ele precisa sobreviver às cópias que ainda poderiam ser restauradas. |
| Cópias privadas desta entrega | Inventário privado com finalidade, hash, acesso e destinação. Não há política de backup automático contínuo contratada ou habilitada pela consolidação. |

A retenção de logs vem da [documentação de observabilidade](https://supabase.com/docs/guides/observability/logs). A [documentação de backups](https://supabase.com/docs/guides/platform/backups) recomenda exportação própria no Free e esclarece que o backup do banco não inclui os bytes dos objetos de Storage. Não anunciar recuperação em qualquer instante nem uma janela automática de backups que o plano não fornece.

Cópias anteriores desta operação pertencem ao inventário privado existente. Esta entrega não autoriza apagar indiscriminadamente backups de outros produtos. O descarte de uma cópia só pode ocorrer após identificar seu escopo e a necessidade de preservação; uma data planejada não é prova de descarte executado. Uma cópia que continue guardada mantém a obrigação de reaplicar exclusões em qualquer recuperação.

## Recuperação sem ressuscitar dados

O banco registra exclusões de perfil e arquivo, retirada/alteração de referências e revogação de autorizações em `um.erasure_journal`. O registro conserva os identificadores e localizadores necessários à retirada; não conserva o valor anterior da resposta. Não está disponível para clientes normais ou pelo MCP. Os dados do diário também são privados: um identificador ou nome de campo não é informação pública.

O procedimento é deliberadamente separado do aplicativo em funcionamento:

1. Interromper a promoção da cópia a serviço ativo. Identificar backup, revisão, corte e armazenamento associado. Não restaurar todo o projeto compartilhado por conveniência.
2. Obter o registro de exclusões mais recente por acesso operacional autorizado e conservá-lo fora da cópia que será restaurada. Registrar instante da exportação e hash. Se o registro atualizado não puder ser recuperado, manter a cópia isolada; o backup antigo não é prova de ausência de exclusões posteriores.
3. Restaurar em banco isolado, aplicar migrações compatíveis e executar `um.replay_erasure_journal` com o diário. Essa rotina exige sessão de superusuário, não apenas um papel autenticado, token MCP ou variável de configuração.
4. Conferir referências, origens, derivações, autorizações, perfis preservados e fila de remoção de arquivos. Remover bytes pendentes pela API de Storage e confirmar o resultado; recriar metadados não restaura bytes ausentes.
5. Repetir as verificações de acesso e os invariantes dos demais produtos. Registrar a identidade exata do resultado antes de vinculá-lo a uma API ou cliente. Não servir a cópia intermediária.

`scripts/prove-erasure-restore.ts` executa a prova local com `pg_dump` e `pg_restore`, dados sintéticos e banco de nome aleatório sem API. A prova observou: perfil excluído ausente; referência e campo de origem apagados; publicação dependente retirada; autorização revogada; outro perfil idêntico; identidade Auth preservada; repetição segura. O dump e o diário ficam em pasta ignorada pelo Git. Essa prova não é uma restauração executada em produção nem demonstra recuperação de um diário que tenha sido perdido.

## Atendimento a um pedido

O responsável recebe o pedido pelo contato público, verifica a relação com o perfil pelo acesso existente e registra o escopo mínimo. Consulta/exclusão não requer autorização de envio ao ChatGPT. Se a identidade Auth for compartilhada, retira-se somente o vínculo e os dados próprios do Um. Uma dúvida sobre titularidade ou direitos de terceiros restringe o conjunto ambíguo, sem autorizar exclusão por semelhança de nome.

A resposta deve distinguir dados removidos da base ativa, derivados suspensos, arquivos com remoção confirmada, caches que reconectaram e cópias externas fora do controle do Um. Não prometer prazo legal universal: o responsável deve avaliar a legislação aplicável e registrar as datas e justificativas do caso.

## Incidente concreto

Fabio Ara coordena a contenção: revogar a sessão ou autorização afetada; preservar recibos e metadados mínimos; determinar quais perfis, arquivos e destinatários foram alcançados; corrigir a causa e testar o caminho negado antes de restabelecê-lo. Não enviar respostas pessoais a workers ou anexá-las a uma issue pública para facilitar a investigação.

O registro privado do incidente deve conter descoberta, alcance, medidas, responsável, avaliações de comunicação e datas. A orientação da [ANPD sobre comunicação de incidentes](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis) prevê a regra aplicável de três dias úteis, com condições e exceções a conferir. Não transplantar o prazo de outro regime como regra universal. Comunicação ao titular, autoridade ou fornecedor depende da análise concreta; a ferramenta não envia mensagens automaticamente.

Depois de corrigir, verificar a recuperação e registrar o risco residual. Atualizar o aviso público e os guias se o funcionamento mudou. Nenhum teste sintético substitui avaliação jurídica, consentimento real ou relato de aprendizagem do estudante.
