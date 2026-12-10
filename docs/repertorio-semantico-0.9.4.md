# Repertório com campos compreensíveis — Um 0.9.4

**Candidata em validação; a versão efetivamente publicada está em [Estado atual](estado-atual.md).**

A versão 0.9.3 simplificou o cadastro novo, mas ainda mostrava muitas respostas antigas sob o mesmo rótulo “Seu relato”. Também abria um relato vazio antes do conteúdo já salvo e misturava perguntas gerais do tema à ficha do item. Esse percurso não atendia ao pedido do estudante.

A 0.9.4 usa o significado dos campos de origem para organizar o conteúdo já preenchido. Na comida, aparecem campos como sabor, preparo, pessoas e lugares, reunidos em seções legíveis. Os textos permanecem literais. O cadastro novo continua com os três campos naturais e um Salvar. Não se extrai nome de pessoa de uma narrativa nem se transforma lembrança em fato.

As respostas gerais de um tema passam fisicamente a entradas próprias. Preferências de estudo ficam em Mais opções. O catálogo semântico é persistido em cada fragmento, com mapa recuperável para sua origem. Valores, revisões, histórico e autorizações permanecem nos registros originais. Rascunhos da versão anterior continuam reconhecidos.

| Antes, com dados inventados | Depois, com os mesmos dados inventados |
| --- | --- |
| ![Formulário anterior com rótulos repetidos](repertorio-semantico-evidencias/antes-390.png) | ![Formulário com campos nomeados](repertorio-semantico-evidencias/depois-390.png) |

[Lembranças e significado](repertorio-semantico-evidencias/lembrancas-390.png) · [Pessoas e lugares](repertorio-semantico-evidencias/pessoas-lugares-390.png).

## Verificações da candidata

- 265 testes de domínio e integração aprovados, incluindo os ensaios explícitos de Storage e demonstração.
- 33 casos de navegador do repertório e percurso relacionado aprovados: itens antigos preenchidos, seis cadastros, edições, privacidade, histórico, rascunhos, offline e conflito entre aparelhos. O ensaio de largura cobre 320, 360, 390, 430 e 1.440 px, com fonte ampliada a 200%.
- Backup real restaurado somente em banco isolado, sem API: 85 tabelas, 3.039 registros e 174 chaves estrangeiras conferidos. Valores, histórico, direitos e módulos alheios ficam inalterados; alterações nos mapas canônicos são reconciliadas explicitamente. Repetição e rollback antes e depois do commit foram ensaiados.
- Revisão automatizada independente de migração e autorização; achados pertinentes corrigidos e verificados. Nenhuma captura ou relato real foi enviado ao revisor ou incluído neste relatório.

**Limites:** a inspeção hospedada e o APK desta candidata ainda aguardam publicação. O teste de compreensão com uma pessoa que desconhece o modelo permanece pendente. Testes automatizados e revisão por agente não substituem essa validação. A fonte ampliada e o teclado virtual em emulador não equivalem a um ensaio com aparelho físico ou auditoria integral de leitor de tela.

[Guia de uso](repertorio-natural.md) · [Manual](manual.md) · [Contrato técnico](repertorio-natural-contrato.md).
