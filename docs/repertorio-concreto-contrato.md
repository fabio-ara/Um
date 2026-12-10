# Contrato do repertório concreto

Evolução aditiva do [repertório guiado](repertorio-guiado-contrato.md), banco `UM-REPERTORIO-CONCRETO-20261207`, versão 2. O [catálogo legível](banco-repertorio-concreto.md) é gerado do mesmo JSON validado pelo cliente e pelo servidor. Dez temas abrem coleções iniciais; as 33 coleções contêm 198 aspectos e 257 campos específicos, além de quatro campos comuns facultativos.

> **Histórico da apresentação publicada.** A partir de 9/12/2026, o [contrato do repertório natural](repertorio-natural-contrato.md) descreve a evolução em implementação: 10 temas, 25 receitas internas, um relato e até três pistas por ficha. As rotas e os dados desta versão concreta continuam preservados para migração; esta página não descreve a nova interface como publicada.

## Operações e fronteira de acesso

| Operação | Canal e contrato |
| --- | --- |
| `concrete_bank` | Consulta pública do banco, sem respostas. |
| `concrete_reference_list` | App: coleção, busca literal, paginação e identificadores retirados daquele perfil. |
| `concrete_reference_get` | App: identificação, projeção ativa, itens, revisões, privacidade e histórico da referência. |
| `concrete_inventory_save` | App: lote atômico de IDs, identificações e revisões esperadas; operação, perfil, época e versão do banco obrigatórios. |
| `concrete_details_save` | App: aspectos selecionados, campos e privacidade, na revisão esperada da referência. |

O servidor aplica o acesso do estudante por conta ou código. O MCP não preenche nem enumera o repertório privado. O autor usa o `preparation_context` existente, com autor, destinatário, finalidade, item e revisão autorizados. Nenhuma dessas operações exige geração de IA.

## Identidade, significado e projeção

A referência tem UUID estável, independentemente do nome. Uma linha não vazia cria um registro; a última linha é incluída no lote. Vírgulas não dividem nomes, homônimos não são unidos e uma lista vazia não cria resposta. A referência conserva perfil, tema, coleção e versão. A migração `20261207184828_concrete_repertoire.sql` acrescenta coleção e revisão da referência; não reinterpreta registros QFP/RG, nem altera Auth.

Nome, seleção de aspecto, cada campo e cada resposta comum continuam como itens independentes de `um.memory_items`. A chave é `RC:<referência>:<campo-ou-aspecto>:2`. O snapshot conserva enunciado genérico, opções, origem e significado. Não expande a identificação pessoal em metadados de um campo: autorizar o campo não revela um nome privado.

Selecionar sem preencher produz `selected_without_detail`, apresentado ao estudante como aspecto selecionado sem detalhe informado. Não é resposta ao campo nem demonstração de domínio. Campos fora do ramo selecionado ficam ausentes da projeção; a UI pode conservar seu texto como rascunho. Confirmar a retirada desativa os itens, revoga os vínculos afetados e retira derivados pelos mecanismos existentes. História e rascunho não são contexto MCP autorizado.

Privacidade é granular. Preferência de uso `no` impede o uso autoral da referência; `yes` não concede autorização. Uma edição sem mudança preserva revisão, grants e derivados. Uma mudança relevante verifica época e revisão, atualiza somente o necessário e retira autorizações anteriores pertinentes. Renomear retira também dependências que usavam o contexto da identificação.

## Fila e concorrência

`concrete-workspace:2` guarda rota e rascunhos no armazenamento já particionado por conta/acesso e perfil. Não substitui `guided-workspace` nem a fila antiga. Cada confirmação registra ID e conteúdo imutáveis antes da transmissão. Recibos perdidos são recuperados antes de formar a intenção dependente; editar enquanto aguarda mantém um rascunho posterior separado.

Desmarcar todos os aspectos confirmados é uma mudança; um formulário inicialmente vazio é no-op. Revisões concorrentes não são combinadas silenciosamente. A UI permite conferir o estado atual e confirmar o próprio rascunho explicitamente. Exclusões e perda de acesso não são tratadas como simples falha de rede. Dispositivos permanentemente desconectados continuam sujeitos aos limites descritos em [privacidade](privacidade.md).

O ensaio `scripts/prove-concrete-migration.py` cria bases locais sintéticas, aplica o delta, compara registros e políticas de outros esquemas e restaura um dump. Não serve para migrar produção. Os testes de banco, integração e navegador são `tests/concrete-bank.test.ts`, `tests/concrete-repertoire.integration.test.ts` e `tests/concrete-repertoire.browser.ts`. Sua existência não certifica publicação, APK ou cliente MCP real; essas provas precisam ser registradas separadamente.
