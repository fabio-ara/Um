# Instalação e corte

Use o [ambiente local](../README.md) em uma instância dedicada. O executável `scripts/migrate.ts` restringe a execução direta a `APP_MODE=local` e ao banco `um` em `127.0.0.1:57432`. O serviço da aplicação usa um papel de privilégios limitados. A conexão administrativa é exclusiva da instalação e das tarefas de manutenção.

## Base vazia

O instalador percorre `supabase/migrations` em ordem. A primeira migração cria o esquema privado do Um, suas políticas e funções. O instalador registra o resumo de cada arquivo e cria os dois modelos internos de orientação de curso uma única vez. Uma instalação nova começa sem contas, perfis, cursos, relatos ou arquivos de demonstração.

## Base existente

Antes de atualizar uma instalação em uso, suspenda os escritores e a manutenção, inventarie o diário, as sessões, os perfis e os objetos. Faça uma cópia consistente do banco e dos arquivos e valide uma restauração isolada.

O instalador exige que o diário contenha a base consolidada e verifica cada arquivo aplicado desde essa base. Uma lacuna, alteração de conteúdo ou migração desconhecida nessa sequência interrompe a transação. O histórico anterior fica arquivado. Uma instalação que ainda carece da base consolidada exige análise separada.

As tentativas guardam a edição, a seleção completa e o apoio recebido. A atualização preserva uma escolha individual se faltar a lista de opções e interrompe o processo se as escolhas divergirem. Verifique previamente as origens das respostas e os tipos de apoio existentes. Atualize o serviço junto com o esquema, pois a versão anterior ainda escreve na coluna de escolha individual.

A instalação não importa respostas como fichas ou anotações. A exclusão de conteúdo do repertório segue a autorização do titular e o diário de exclusões. A atualização local do navegador preserva as operações atuais e os recibos pendentes, descarta dados de tarefas retiradas e renova o cache do repertório.

Com o Storage inicializado, a transação aplica `supabase/storage/um-private.sql` e compara o inventário do bucket do Um. Ela recusa inicialização parcial, bucket incompatível e colisão de políticas. Confira também os bytes pelo cliente autenticado. O ensaio com armazenamento em disco cobre um caminho diferente.

## Recuperação

Antes da confirmação, reverta toda a transação em caso de divergência. Após a confirmação, mantenha os escritores fechados até verificar login, titularidade, revogação, progresso, leitura de objetos e repetição de operações em duas sessões. Se a validação falhar, recupere a cópia coerente do banco e dos objetos, reaplique as exclusões legítimas posteriores à cópia e valide novamente. Preserve as operações locais pendentes para conciliação.
