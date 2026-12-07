# Repertório guiado — candidata 0.7.0

Registro de 7/12/2026. **Implementado, revisto e testado em ambiente isolado; ainda não publicado nem homologado como entrega completa.** A versão pública continua 0.6.0. A revisão independente e a correção do diagnóstico de modelos estão descritas ao fim deste relatório.

## 1. Resultado para o estudante

O repertório passa a começar por cartões de temas. Um cartão abre uma sessão curta, com uma pergunta por vez, alternativas sem seleção inicial e texto livre facultativo. Abrir Música, Cozinha ou Pessoas e experiências não declara um gosto nem compartilha uma resposta.

O começo contém até cinco perguntas. Depois, a pessoa pode concluir, acrescentar uma relação concreta que recorda ou escolher um aprofundamento. Ela pode usar um apelido, uma descrição parcial, registrar incerteza ou pular. As perguntas não classificam inteligência, personalidade ou domínio do conteúdo.

O rascunho fica no aparelho; a resposta confirmada só muda mediante confirmação. Sem rede, a interface informa que aguarda sincronização. Busca, consulta, edição e privacidade ficam fora da primeira pergunta. Referências de mesmo nome continuam distintas. A autorização para autoria continua separada da resposta e da preferência por um exemplo.

Na candidata, a entrada é **Conta → Meu repertório**, ou **Meu repertório (opcional)** na preparação da disciplina. O [guia de repertório](repertorio-guiado.md) explica confirmar, pausar, retomar e controlar o uso. Essa descrição não afirma que os controles novos já estejam disponíveis no [site público](https://fabio-ara.github.io/Um/).

## 2. Identidade e preservação

| Componente | Estado observado |
| --- | --- |
| Base local e remota inicial | `9f429d358e00006d9f749cdbb72af0f975f0c41c`, sem alterações iniciais. |
| Candidata | 0.7.0, Android código 17; branch `feat/repertorio-guiado-20261207`. O commit e os artefatos finais ficam no checkpoint da execução. |
| Web pública carregada | 0.6.0, `b2b52427460de5653ef19f04fdbf6df959e58232`, asset `index-BHlpMEpO.js`; conferida em sessão real do Chrome. |
| APK público preservado | 0.6.0, código 16. SHA-256 `86ee18a351190d057e6b6396a21598556b14113a9a546af57a4a2a706eabd0f2`. |
| Certificado release existente | SHA-256 `c8006ea50cd05f74af7fffae44259767f49f132fc8be151fa034c48b22999b0e`. Nenhuma chave substituta. |
| Backend da candidata | Local, HTTP MCP e API real sobre PostgreSQL isolado. Nenhum deploy hospedado nesta execução. |
| Banco de perguntas | `UM-REPERTORIO-GUIADO-20261207`, versão 1, 129 perguntas, dez temas. |
| Migrações | `20261207132657_guided_repertoire.sql`, `20261207133603_guided_reference_privacy.sql` e `20261207153108_guided_identity_guard.sql`, aplicadas somente localmente. |
| Prompts | Pedagógico/editorial, templates 8, preservados integralmente; snapshots atuais escolhidos e conferidos nos dois blocos. |

As respostas guiadas reutilizam memória, autorização, recibos, retirada de derivados e fila existentes. O novo identificador de referência não depende de nome nem de posição. QFP antigo mantém seus valores e sua versão; a consulta antiga permanece disponível. O [contrato](repertorio-guiado-contrato.md) descreve as fronteiras de acesso e a compatibilidade.

**Reset pessoal: não autorizado e não executado nesta revisão.** Não houve leitura de respostas reais para fixtures, edição de cursos reais, modificação de Auth compartilhado, criação de MCP duplicado ou descarte do backup histórico bloqueado. Dados sintéticos ficaram no ambiente local, com manifesto privado próprio.

O ensaio físico de migração comparou 111 tabelas anteriores, permissões e estruturas de uma base local reconstruída pelas migrações existentes, preservou registros QFP sintéticos e um esquema alheio de controle, e restaurou um dump sintético. Muitas tabelas estavam vazias; isso não é prova de uma migração de todos os dados reais. Uma prova de execução separada conservou curso publicado, progresso e grant durante no-op e retirou apenas o derivado pertinente após mudança real.

## 3. Verificação realizada

A [matriz focal](repertorio-guiado-aceite.md) relaciona os 42 casos às observações e aos testes. Logs, recibos, snapshots e hashes recuperáveis ficam na execução privada `UM-REPERTORIO-GUIADO-20261207-01`; não contêm respostas do titular. Não se somam testes sobrepostos como se fossem casos independentes.

- Verificação estrutural do pacote: 129 perguntas, dez temas, seis percursos, 32 regras e 42 casos; não equivale a teste do app.
- Domínio e fronteira HTTP: suíte de 78 testes aprovada; o acréscimo posterior de identidade e catálogo MCP passou em três testes focais, incluindo dois já existentes. TypeScript e build web também passaram.
- Persistência guiada: sete integrações sobre instâncias, tipos, no-op, histórico, autorização, correção, exclusão, transições, identidade legada, colisão entre contas e preservação de edição/progresso.
- Navegador Chrome real: 12 testes guiados, além das regressões pertinentes de repertório antigo e dos seis casos de recuperação de sessão por código. Abrangem rascunho, foco, três temas, 150 referências, conflito, quota local, sessão expirada, rede inacessível, recibo perdido e exclusão remota.
- Geometria: 320, 360, 390, 430 e 1440 CSS px, fonte 200%, controles de pelo menos 44 × 44 CSS px, foco e rolagem. Inspeção visual por capturas nativas do instrumento, além das asserções de geometria.
- Android: APK **debug** 0.7.0 instalado/atualizado no emulador Android 15/API 35. Rascunho anterior, acesso, confirmação offline, fechamento/reabertura, reconexão e exatamente uma resposta no servidor foram observados. Fonte 200%, teclado/Back e árvore acessível foram conferidos. Não é teste em aparelho físico, avaliação humana de TalkBack ou prova de release publicada.
- MCP: cliente HTTP real com OAuth PKCE, descoberta do catálogo, leitura de contexto autorizado e ciclo autoral completo local. **Não substitui a prova no host ChatGPT**, ainda bloqueada para a candidata.

O roteamento usa condições estáticas e respostas explícitas. Nenhuma chamada a modelo é necessária para abrir a próxima pergunta. Os testes de banco incompatível exercitam reconciliação de uma intenção com versão divergente; não afirmam uma atualização real para uma segunda versão editorial ainda inexistente.

Os testes antigos que esperavam gravação de rascunho como substituição da resposta foram adaptados ao contrato novo: digitação e saída preservam a confirmação, o grant e o curso; confirmação continua sujeita a revisão/época. Não foram removidos testes nem desativadas asserções para esconder falhas.

### Falhas encontradas e corrigidas

A interação revelou avanço desabilitado após salvar, retorno incorreto após concluir, busca que bloqueava sua própria fila, reaproveitamento indevido de variante, mensagem de pendência apagada na próxima pergunta e tentativa de rede que impedia criar uma referência local. Os recortes afetados foram corrigidos e retestados. Uma consulta de 150 referências repetia a verificação de acesso por pares de linhas; materializar os rótulos autorizados reduziu a medição local de aproximadamente 12,24 s para 247 ms, sem retirar RLS.

A descoberta MCP mostrou identidade 0.6.0 apesar do incremento do aplicativo. A configuração foi corrigida para 0.7.0 e ganhou regressão de identidade. Isso não altera retroativamente a evidência anterior: o registro da descoberta final identifica a versão efetivamente observada.

A revisão independente apontou três correções pertinentes: impedir no banco a reclassificação de uma resposta legada como guiada por `UPDATE`; retornar conflito controlado quando um identificador já pertence a outra referência; e rejeitar rotas de aprofundamento com perguntas de outro tema. Foram corrigidas e retestadas. A primeira falha foi reproduzida antes da correção. Sugestões que contrariavam os contratos completos foram recusadas com justificativa, incluindo a retirada de registros de exclusão que protegem contra a restauração de respostas antigas.

## 4. Prova autoral focal

Foram preparados **dois blocos de sete telas**, sobre dados, informação, processamento, entrada, saída e armazenamento. São recortes de Informática, não cursos da disciplina inteira. O recorte foi conferido no edital CETESB 01/2026, Anexo III, para Analista de Tecnologia da Informação — Sistemas, código Q, e na retificação 03. Os dois PDFs oficiais foram reconferidos por hash; não se declarou que essa consulta isolada comprova a inexistência de retificação posterior.

| Perfil fictício | Declaração e relação utilizadas | Explicação e limite |
| --- | --- | --- |
| Música | Playlist para trajetos, consulta de durações, escolha e ordenação. | Selecionar faixas que cabem no tempo; distinguir registros, soma e conclusão; generalizar para consulta de inscrições. Nomes e durações das faixas foram apresentados como hipotéticos. |
| Cozinha | Descrição sem nome formal de um pão; misturar, amassar e assar. | Distinguir transformar a massa de operar sobre registros de ingredientes; calcular quantidades para outra produção; generalizar para estoque de cadernos. Nenhuma técnica culinária foi atribuída à pessoa além do relato. |

O estudante fictício respondeu pelos controles do Um: Chrome DevTools MCP no primeiro caso e controles nativos do Android no segundo. Preparações e permissões foram selecionadas na interface. Só quatro respostas autorizadas de cada referência chegaram ao contexto autoral. A entrada do tema, a preferência e uma referência adicional privada não foram incorporadas automaticamente.

O cliente MCP recuperou contexto, prompts, fontes e todo o conteúdo salvo. O coordenador leu as 14 telas, os gabaritos e todos os retornos. Na aplicação de Música, a primeira questão repetia uma operação já exemplificada. O achado impeditivo foi registrado; a publicação foi recusada. A correção passou a exigir duas condições sobre quatro inscrições, com um caso no limite da data. O conteúdo alterado foi reaberto, revisto na revisão exata e só então publicado localmente. A revisão final é 3 para Música e 2 para Cozinha.

Ambos os blocos foram encontrados pela navegação Concursos → concurso/cargo → Informática → edição → índice. Todas as telas foram percorridas, as quatro atividades respondidas e os retornos conferidos. Os dois índices mostraram 100%. Na recuperação, título, árvore acessível e fontes não anteciparam a solução antes da tentativa. Isso prova operação e consistência do ensaio, não aprendizagem, satisfação ou familiaridade de uma pessoa real.

## 5. Documentação e fontes

Foram evoluídos o [manual](manual.md), [primeiros passos](primeiros-passos.md), [perfis e questionários](perfis-questionarios.md), [preparação de cursos](preparar-cursos.md), [pedagogia da compreensão](pedagogia-compreensao.md), [dados](dados.md), [estado atual](estado-atual.md), [autoria/MCP](cursos-mcp.md), arquitetura, backend e validação. O [guia novo](repertorio-guiado.md) e seu [contrato](repertorio-guiado-contrato.md) distinguem candidata e publicação.

A [revisão de literatura](revisao-de-literatura.md), a [bibliografia legível](referencias.md), o [BibTeX](referencias.bib) e a [rastreabilidade](rastreabilidade-pedagogica.md) incorporam a base consultada do AraLearn e as fontes pertinentes do pacote. GOV.UK, W3C, Pew e CDC foram consultados em suas páginas primárias. Uzer/Brown e Garry et al. tiveram somente resumos/metadados acessíveis, limite explicitado na documentação. Não foi inventada leitura integral de artigos por assinatura.

Perguntas curtas, pistas facultativas e ausência de quotas são decisões de desenho fundamentadas, não demonstrações de eficácia. Recuperação de lembranças, facilidade de responder e aprendizagem com personalização ainda dependem de observação de usuários. A documentação deve acompanhar cada mudança da implementação e a identidade efetivamente publicada.

## 6. Minha avaliação geral

Esta é uma avaliação provisória da candidata. A entrega completa **ainda não merece “Boa base”**: falta a comprovação hospedada da versão nova.

| Área desta revisão | Avaliação | Evidência e limite |
| --- | --- | --- |
| Facilidade de responder e navegação no celular | Base local verificada | Uma tarefa, três temas, pausa, foco, geometrias e Android debug; sem estudo humano de usabilidade. |
| Banco amplo e perguntas pertinentes | Base local verificada | 129 perguntas lidas e validadas, condições determinísticas e pistas facultativas; revisão estática independente integrada, sem entrevista humana. |
| Persistência, migração e offline | Base local verificada | PostgreSQL real, migração/restauração sintéticas, no-op, conflitos, fila e atualização debug; promoção pendente. |
| Significado declarado e privacidade | Base local verificada | Incerteza, passado/preferência, permissões exatas, exclusão e retirada de derivados; sem certificação jurídica. |
| Personalização real de conceitos de concurso | Prova local parcial | Dois blocos completos distintos, revistos e estudados; autoria no host ChatGPT da candidata ainda não comprovada. |
| Documentação e versão publicada | Bloqueada | Documentação atualizada e explicitamente identificada; aplicativo público continua 0.6.0. |

Correspondência com as doze dimensões históricas, sem usar média nem reabrir a campanha anterior:

| Dimensão | Alcance desta execução |
| --- | --- |
| D01 Base e compatibilidade | Migração local, restauração e consumidores anteriores exercitados; produção pendente. |
| D02 Simplicidade | Repertório guiado verificado localmente; avaliação do titular não substituída. |
| D03 Navegação e geometria | Foco, retorno, telas estreitas e leitor preservados nos percursos exercitados. |
| D04 Renderização e acessibilidade | Texto, tabelas, conceitos, controles e árvore acessível conferidos; sem ensaio humano. |
| D05 Personalização | Relações distintas e contexto autorizado nos dois blocos; prova hospedada pendente. |
| D06 Atividades | Quatro questões, gabaritos, retornos e revisão da aplicação repetitiva conferidos. |
| D07 Progresso, edições e estudo conjunto | No-op preserva edição/progresso; ambos os blocos a 100%; estudo conjunto não foi alterado nem recebeu nova homologação integral. |
| D08 Perfil e memória | Identidades estáveis, rascunhos, histórico, ausências e variantes exercitados. |
| D09 Acesso e privacidade | Autorização, conflito e retirada locais testados; descarte histórico bloqueado continua separado. |
| D10 MCP e prompts | Contrato HTTP real e templates 8 preservados; prova ChatGPT da candidata pendente. |
| D11 Produção, inspeção e publicação | Gate autoral local exercitado; revisão independente integrada; publicação pendente. |
| D12 Entrega integrada | Ainda bloqueada: não há publicação web/APK 0.7.0 homologada. |

## 7. Pendências e correção do diagnóstico de modelos

O HTTP 403 inicial veio da rota `opencode-go/deepseek-v4.1-flash`, configurada como padrão dos subagentes: a assinatura encerrada era a do OpenCode Go. Esse fato não significava indisponibilidade do DeepSeek direto. A rota existente `deepseek/deepseek-flash` foi verificada e retornou `model: deepseek-flash`, sem alterar configuração global, comprar serviço ou pedir outra credencial. O coordenador foi `gpt-6-astra`, esforço `ultra`, conforme configuração/catalogação observada.

As primeiras chamadas grandes, com esforços `high` e `low`, esgotaram a saída sem entregar parecer e não contam como revisão concluída. Recortes menores entregaram pareceres: backend e correções com `low`; motor, banco/rotas e interface/offline também receberam revisão estática no modo sem raciocínio (`none`) da API Responses. Os recibos identificam modelo, configuração, conteúdo e limites reais. Três achados foram confirmados, corrigidos e testados; os demais foram confrontados com o código completo. Nenhuma dessas sessões teve ferramentas ou dados pessoais. Não se atribui aos revisores execução de testes ou avaliação humana.

A sessão autenticada do ChatGPT abriu via Chrome DevTools MCP, mas o instrumento recusou anexar o pacote de revisão por restrição de raízes de arquivos. Nenhum anexo foi enviado; não houve tentativa de contornar a recusa por outro caminho. A revisão independente exigida foi obtida pelo executor DeepSeek existente. Isso não substitui o percurso autoral pelo conector no ChatGPT, ainda pendente.

Não é necessário renovar o OpenCode Go para usar o acesso DeepSeek existente. A execução mantém checkpoint e evidências para continuar a revisão e a publicação. Não deve haver novo reset nem repetição do descarte histórico bloqueado. A publicação requer resolver os achados da revisão, promover pelos workflows existentes e comprovar web, MCP e APK servidos; CI verde isoladamente não conclui a entrega.
