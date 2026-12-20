# Instalação e corte

Use o [ambiente local](../README.md) em uma instância dedicada. O executável `scripts/migrate.ts` restringe a execução direta a `APP_MODE=local` e ao banco `um` em `127.0.0.1:57432`. O serviço da aplicação usa um papel de privilégios limitados. A conexão administrativa é exclusiva da instalação e das tarefas de manutenção.

## Base vazia

A única base SQL está em `supabase/migrations`. Ela instala o esquema privado do Um, as políticas e as funções. Autenticação e Storage são serviços da plataforma. O executor registra o resumo da base e os dois modelos internos de orientação de curso. Não há criação de conta, perfil, curso, relato ou arquivo de demonstração. Execute o instalador completo, pois aplicar somente a definição do esquema deixa o diário e as orientações sem inicialização.

## Base existente

Antes do corte, suspenda escritores e filas de manutenção, inventarie o diário, as sessões, os perfis e os objetos, e faça cópia consistente do banco e dos arquivos. Valide uma restauração isolada. Não altere um diário divergente para forçar a conversão.

A origem reconhecida é o diário de 118 migrações do histórico de desenvolvimento. Em uma transação, o executor confere o diário e bloqueia os registros necessários, cria as tabelas de destino, captura os consentimentos vigentes, converte o repertório e os questionários, confere o progresso por edição, instala as projeções e recompõe as regras de retenção. Os arquivos de corte em `scripts` só participam dessa transformação.

Um projeto sem destino unívoco, uma citação incompatível com a origem, uma autorização sem correspondência verificável ou um progresso divergente interrompem a transação. Investigue o inventário e ensaie a transformação específica em uma cópia. O executor compara os totais por titular e os metadados dos arquivos antes de confirmar.

Um trecho que já passou a ser exclusivamente privado após a retirada de uma autorização conserva a redação e a revisão em um rascunho de relato. Ele fica fora das opções de autoria. Uma concessão ativa para esse trecho bloqueia a transformação.

Com o Storage inicializado, a transação aplica `supabase/storage/um-private.sql` e compara o inventário do bucket do Um. Ela recusa inicialização parcial, bucket incompatível e colisão de políticas. Confira também os bytes pelo cliente autenticado. O ensaio com armazenamento em disco cobre um caminho diferente.

## Recuperação

Antes da confirmação, reverta toda a transação em caso de divergência. Após a confirmação, mantenha os escritores fechados até verificar login, titularidade, revogação, progresso, leitura de objetos e repetição de operações em duas sessões. Se a validação falhar, recupere a cópia coerente do banco e dos objetos, reaplique as exclusões legítimas posteriores à cópia e valide novamente. Preserve as operações locais pendentes para conciliação.
