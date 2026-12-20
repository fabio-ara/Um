# Registros, posições e vínculos

A identificação de um registro inclui o perfil. `um.entries` contém a versão atual. `um.entry_versions` associa o conteúdo à revisão e à operação. As duas pontas de `um.entry_links` pertencem ao mesmo perfil. O banco indexa também o sentido inverso. Os corpos aceitos e a extração das ligações estão em `src/entries.ts`.

| Registro | O que representa |
| --- | --- |
| Relato | Texto na ordem em que foi evocado. A revisão identifica o original de um recorte. |
| Evento | Cena com título e texto próprios. Pode ter significado, perspectiva e passagens de uma ou mais fontes. |
| Ficha | Identidade reutilizável de alguém, lugar, tempo ou assunto. A forma usada numa frase pode diferir do nome da ficha. |
| Marca | Ocorrência vinculada ao evento. Pode conter vários alvos, papel, obra, perspectiva e preferência situada. Uma participação implícita pode ficar sem posição textual. |
| Ligação | Relação declarada entre registros. A composição de cenas preserva a identidade das partes. |
| Nota | Informação anexada ao registro escolhido. |
| Rascunho | Escrita em curso, com destino e revisão de base quando conhecidos. O rascunho de evento também pode guardar perspectiva, marcações em revisão e alterações de notas, fichas e ligações até a confirmação. |

Os intervalos contam pontos de código Unicode desde zero. O início é inclusivo e o fim exclusivo. O serviço compara o trecho exato à revisão correspondente. A seleção em JavaScript precisa ser convertida de unidades UTF-16. Guarde a forma digitada. Não normalize o texto para determinar posições.

A consulta de uma obra junto de um papel exige que ambos pertençam ao mesmo alvo da mesma marca. O serviço aplica a autorização antes da paginação. O cursor é o último identificador devolvido. Uma consulta composta reúne eventos distintos.

Uma exclusão definitiva remove as versões do registro e pode retirar citações ou derivados. Confira o impacto antes de aplicar. Desfazer uma escrita usa as versões anteriores disponíveis e depende da ausência de edições ou vínculos posteriores incompatíveis. A retirada de conteúdo não permite apagar cópias externas já entregues.

A preparação usa `um.preparation_grants` por perfil, autor, finalidade, destinatário, item e revisão. Uma mudança invalida os usos dependentes e exige nova seleção para uso futuro. O curso distingue edição, publicação e progresso. O acesso ao estudo não confere leitura do repertório.
