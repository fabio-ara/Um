# Implantação preparada — ainda não autorizada nem executada

A candidata verificável está descrita em [candidata.json](candidata.json). Esta
ação final atualizaria o **Um existente**, mantendo os dados e o endpoint canônico.
Não é criação de outro aplicativo ou migração de outros produtos.

## Alvos exatos

- Repositório `fabio-ara/Um`; site `https://fabio-ara.github.io/Um/`.
- Projeto compartilhado Supabase `jrfkphuhcseqmratijjr`; somente domínio Um e
  função `um-api`, ID `9dc9a313-5fce-4711-8302-04f114aa9d8f`.
- MCP canônico:
  `https://jrfkphuhcseqmratijjr.supabase.co/functions/v1/um-api/mcp`;
  registro normal `plugin_asdk_app_6ae9a7f6d1dc8191a73612268066f74f`.
- Registro exclusivamente de teste a desconectar ao encerrar o ensaio:
  `plugin_asdk_app_6b0b85d1f88c81918d1134697f8c00bc`. Não remover por nome.

A consulta somente leitura atual confirmou `um-api` ativa na versão 8, com
SHA `8f843b9ec18d948492ab3078b06588b6ecda21b1d2ea16a7bef4533ade6368c3`.
O registro normal ainda descobre o contrato de novembro 1. O inventário contém
um único Um normal; não foi encontrada a segunda inscrição histórica mencionada
no pacote. [Evidência](evidencias/hosted-current.json).

## Migrações pendentes

O histórico remoto usa timestamps diferentes dos nomes locais para as migrações
de novembro 2. Não reaplicar a fundação comparando apenas o número no nome.
Os nomes e os objetos existentes precisam continuar conciliados no preflight.
As cinco evoluções locais ainda ausentes no remoto são:

1. `20261127230231_individual_courses.sql`
2. `20261127233647_transfer_labels.sql`
3. `20261128141510_rigorous_authoring_evidence.sql`
4. `20261128143718_rigorous_identity_and_response_guards.sql`
5. `20261128152933_canonical_prompt_identity.sql`

O ensaio local aplicou a sequência e comparou restauração/compatibilidade. O
clone sintético de 88 tabelas/5.651 linhas não é backup de produção. Nenhum dado
real foi copiado para fixtures ou publicado como evidência.

## Sequência após autorização específica

1. Reconferir HEAD remoto, configuração, contrato, histórico de migrações e
   destino. Fazer backup privado consistente de banco/Auth/Storage e guardar a
   versão anterior de `um-api`, web e APK. Comprovar restauração em ambiente
   isolado antes da primeira alteração remota. Se acesso/backup não estiverem
   disponíveis, manter este gate bloqueado; não improvisar perda de dados.
2. Comparar o esquema/dados Um e os domínios compartilhados antes/depois no
   clone. Aplicar somente as migrações ausentes, sem editar SQL histórico nem
   remover legado. Conferir RLS, usuários, direitos, Storage privado, callbacks
   e recuperação de acesso. Concluir T08 com resposta humana real.
3. Reconstruir artefatos identificados com o endpoint de produção. Os ZIPs/APK
   atuais apontam para localhost e **não devem ser distribuídos como produção**.
   Manter a assinatura Android existente. Registrar commit, bytes e SHA dos
   novos artefatos; compilação isolada não lhes concede homologação.
4. Atualizar somente `um-api`; confirmar saúde, identidade e contrato122 tarefas,
   OAuth, leitura/escrita sintética autorizada, recibos e proteção de dados.
   Distribuir o frontend/APK correspondente e repetir os riscos de ambiente
   hospedado. Os demais produtos do projeto compartilhado não são alvos.
5. Atualizar a descoberta no registro canônico, desconectar o temporário pelo
   ID exato e abrir sessão nova com somente o Um normal destinado ao estudo.
   Executar leitura funcional no contrato novo. Só então reavaliar T45/T46.

Interromper a implantação se a comparação mostrar perda, acesso ampliado,
quebra de recuperação ou incoerência de contrato. A recuperação deve restaurar
os artefatos anteriores sem apagar novas respostas; restauração de dados só
segue o plano verificado e sua autorização, nunca um reset genérico.

## Motivo da confirmação

O pedido §6 e o pacote restringem expressamente produção a autorização
específica vigente. A autorização geral de implementação e testes não removeu
essa restrição. Solicita-se apenas a ação final acima, com os gates de backup e
validação preservados. Implementação, migração local, correções e provas
independentes já foram executadas.
