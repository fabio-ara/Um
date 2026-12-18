# Usabilidade do Um 0.12.1

Esta revisão parte da 0.12.0 publicada e preserva as correções e a documentação posteriores. A ficha continua guiada, sem IA no preenchimento. Não há migração SQL, importação pessoal ou reset.

## Comportamento

- **Conta → Perfis**: comandos com texto têm largura e altura naturais; somente ícones isolados ficam quadrados. Titulares sem campos podem editar nome, apelido e descrição. Exclusão definitiva fica em uma seção separada, com foco inicial em Cancelar e retorno por Escape.
- **Estudar → Consultar materiais → Acervo**: Lista, Mapa e Rede são consultas opcionais. O endereço `#explore` permanece acessível. Uma busca vazia apresenta um só aviso, sem paginação inútil.
- **Meu repertório**: nome único, Adicionar e buscas distintas para tipos e itens salvos. O vocabulário aceita plurais, acentos e sinônimos. “filme” e “filmes” priorizam a obra audiovisual. Uma busca desconhecida oferece uma lembrança guiada, com resposta inicialmente vazia.
- **Resposta**: Quem estava lá?, Onde? e Quando? abrem referências e época sem sair da escrita. Fases vinculadas aparecem pelo nome na releitura. Uma ação Editar reúne correção, mudança, histórico e retirada. A mudança conserva a resposta anterior; uma ocasião começa sem copiar os participantes de outra.
- **Coleção**: títulos explícitos podem ser alterados sem reescrever o relato. Repetições e itens sem título recebem data e número neutros; corpo privado não vira prévia. Uma lembrança antiga independente é retirada como ficha, com o alcance declarado na confirmação.
- **Rascunhos**: a comparação usa conteúdo, vínculos e contexto; abrir e fechar sem alterar não cria rascunho. Cada cartão identifica ficha, pergunta e horário. Descarte exige confirmação e não se aplica a envios pendentes nem conflitos.
- **Valores anteriores**: selected/yes são apresentados em português quando a origem declara seleção/confirmação. Texto genuíno conserva as palavras literais. Original, histórico e permissões não são inferidos pela apresentação.

## Roteiro curto para repetir com dados fictícios

1. Abra Conta e edite um perfil vazio. Salve nome e apelido, reabra e cancele uma alteração. Abra a confirmação de exclusão e cancele.
2. Em Meu repertório, adicione música, filme e prato. No prato, registre três ocasiões com épocas e referências diferentes; corrija uma, registre uma mudança, retire outra e desfaça. Confira que as demais não mudaram.
3. Crie duas fases de infância e uma rotina. Use idade aproximada, pessoa sem nome, animal com apelido e lugar descrito por arredores. Reutilize a pessoa em outra cena, altere sua ficha enquanto escreve e confira a frase original. Homônimos devem continuar separados.
4. Abra uma resposta e saia sem alterar: nenhum rascunho novo. Crie dois rascunhos, descarte um e retome o outro. Salve offline, reconecte e confira o recibo. Um envio pendente não oferece descarte de rascunho.
5. Na preparação de um curso, escolha uma versão curta, confira a prévia e autorize somente esse curso. O MCP deve receber exatamente essa versão. Retire a autorização e confirme a recusa. Guardar uma resposta nunca concede autorização.

## Evidência e alcance

Os testes reproduzíveis estão em `tests/usability.browser.ts`, `tests/usability.test.ts` e nos contratos de ficha, perfil, recuperação, autorização e coleção. Novas fichas das jornadas de usabilidade são preenchidas pela interface; APIs e banco só preparam contas/dados legados fictícios e conferem a persistência. A instrumentação mede cada rótulo dentro do botão e a sobreposição entre controles, além da largura da página.

As capturas usam o retorno nativo do navegador ou os bytes do ADB; nenhum download foi iniciado pela interface. A execução, os canais efetivamente promovidos e os limites são registrados na continuidade desta versão. Automação e revisão por modelo não constituem aceite humano.

## Antes e depois

| Antes da correção | Depois da correção |
| --- | --- |
| [Perfis em 360 px](evidencias/0.12.1/before-profile-360.png): rótulos comprimidos em quadrados | [Edição em 360 px](evidencias/0.12.1/after-profile-edit-360.png): campos e comandos legíveis |
| [Busca por músicas](evidencias/0.12.1/before-search-musicas-360.png): nenhum tipo | [Busca publicada em 360 px](evidencias/0.12.1/after-search-musicas-360.png): plurais e prioridade por tipo específico |

Também foram inspecionados [texto ampliado a 200%](evidencias/0.12.1/after-profile-edit-200-320.png), [diálogo de título](evidencias/0.12.1/after-title-dialog-320.png) e [Acervo em 1440 px](evidencias/0.12.1/after-acervo-1440.png). Todas as imagens contêm dados fictícios.

A coleção foi conferida [em 360 px](evidencias/0.12.1/after-collection-360.png) e [com zoom de 200% em 320 px](evidencias/0.12.1/after-collection-zoom-320.png). Veja também [três ocasiões na mesma ficha](evidencias/0.12.1/after-three-occasions-360.png), [relação na outra referência](evidencias/0.12.1/after-relation-390.png) e [teclado Android aberto](evidencias/0.12.1/android-keyboard.png).
