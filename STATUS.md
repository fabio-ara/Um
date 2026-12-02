# Status da entrega do Um

**Publicado: Um 0.4.5 para web e Android, na revisão 36077252f851e9370fd984bd3c244667d12ce7fc.**

**Candidata de consolidação: ainda não publicada.** A implementação está na candidata local em revisão; a promoção ainda não foi executada. O número da candidata em package.json é 0.5.0. Portanto, esta página não declara 0.5.0 publicada e não considera todos os aceites concluídos.

[Aplicativo web](https://fabio-ara.github.io/Um/) · [APK e evidências da versão](https://github.com/fabio-ara/Um/releases/tag/v0.4.5) · [Estado atual](docs/estado-atual.md) · [Manual](docs/manual.md)

## Canais publicados

| Canal | Versão | Situação |
| --- | --- | --- |
| Web | 0.4.5 | Publicado na revisão 36077252f851e9370fd984bd3c244667d12ce7fc. |
| Android | 0.4.5 | APK publicado na mesma revisão; não há nova release Android desta consolidação. |

O [estado atual](docs/estado-atual.md) descreve o que está publicado, o que pertence à candidata e quais condições e limites se aplicam. O [manual](docs/manual.md) e os guias de [preparação](docs/preparar-cursos.md) e [estudo](docs/estudar.md) descrevem o funcionamento da consolidação em revisão.

## Candidata local

A árvore de trabalho consolida edições com cartão e progresso próprios; preparação persistente, retomável e sujeita a consentimento por preparação, finalidade e autor; repertório facultativo; recuperação sem rede; estudo conjunto por blocos compatíveis; e atividades discursivas com avaliação facultativa em lote. Edições novas preservam acesso à anterior durante a atualização, e correções editoriais menores mantêm o percurso.

Esses recursos existem na candidata e têm provas locais. A candidata ainda não recebeu promoção, versão publicada nem conclusão dos aceites.

## Provas locais registradas

Os resultados abaixo são os informados para a árvore local em 2 de dezembro de 2026. Uma suíte omitida ou um skip condicionado não conta como aprovação do critério correspondente.

| Prova | Resultado local registrado |
| --- | --- |
| Suíte coordenadora | 145 testes: 143 aprovados e 2 skips condicionados. |
| Storage condicionado e legado | 2 aprovados à parte. |
| Offline com IndexedDB | 12 provas no Chrome. |
| Repertório offline | 1 prova no Chrome contra API local e PostgreSQL. |
| Estudo conjunto no navegador | 1 cenário real com 2 atores. |
| Edições de curso | 3 provas em PostgreSQL. |

Os 2 skips da suíte coordenadora correspondem a critérios condicionados; os 2 resultados de Storage e legado foram obtidos à parte. As provas locais usaram ambiente de teste e não comprovam o host nem a produção.

## Pilotos locais

Os pilotos abaixo foram executados localmente, sem dados pessoais.

- **Informática — CETESB, Analista de TI, Sistemas (Q):** duas edições piloto com 79 e 81 telas e 9 assuntos. A revisão r5 registrou 22 achados bloqueantes e impediu a publicação. A revisão r6 foi corrigida e reaberta; houve publicação local em ambiente sintético.
- **Português:** piloto de 6 telas com recorte da regra geral do sujeito simples. Foram registrados 2 achados, inclusive um gabarito controlado; a publicação foi bloqueada, o conteúdo foi corrigido e a versão corrigida foi publicada apenas no ambiente local.
- **Integração pessoal facultativa:** piloto local de 4 telas.

Publicação local sintética não é publicação de produto. Os pilotos não demonstram eficácia pedagógica nem tornam os cursos exemplos disponíveis aos usuários da versão publicada.

## Pendências antes da promoção

O Marco A permanece pendente. Faltam a publicação Android de release, a prova do Chat MCP e os últimos controles de privacidade. Ainda não há deploy, publicação de Pages, release Android ou promoção de backend desta candidata.

A conclusão exige a implementação estabilizada, os gates e evidências correspondentes, revisão dos controles de privacidade e nova verificação dos canais promovidos. Nenhum dos resultados locais acima substitui essas provas.

## Documentação, fundamentação e limites

A [revisão de literatura](docs/revisao-de-literatura.md) separa resultado externo, decisão de desenho, hipótese local e resultado observado. A [bibliografia](docs/referencias.md) registra fontes, acesso e limites. A [rastreabilidade pedagógica](docs/rastreabilidade-pedagogica.md), a [governança operacional](docs/governanca-operacional.md), a [privacidade](docs/privacidade.md) e a [validação e entrega](docs/validacao-entrega.md) completam os critérios de manutenção.

O [estado registrado até 0.3.0](docs/historico/estado-ate-0.3.0.md) e o [relatório de aceite v3](docs/aceite-v3/RELATORIO_FINAL_MODELO.md) conservam entregas e avaliações anteriores. Hashes comprovam identidade e integridade do artefato; não comprovam correção semântica, aprendizagem ou eficácia. A documentação deve acompanhar cada implementação e distinguir o publicado da candidata.
