> **Histórico da revisão estrutural 0.9.1.** A correção de leitura e a revisão editorial posterior dos 25 tipos estão no [relatório 0.9.2](repertorio-legivel-0.9.2.md). A tabela abaixo registra destinos de campos; não demonstra usabilidade humana.

# Decisões dos 198 aspectos anteriores

A implementação retira as perguntas de autoafirmação e conserva os valores na referência original. A tabela registra a decisão editorial de cada aspecto; o destino novo só recebe uma declaração explícita. A apresentação automática usa a anotação de origem, sem copiar semanticamente nem herdar grants.

| Aspecto anterior | Modelo atual | Decisão | Destinos opcionais |
| --- | --- | --- | --- |
| coz_pratos.componentes | comida | oferecer detalhe por acao local | comida.action.preparo.componentes |
| coz_pratos.sabor | comida | incorporar ao unico convite inicial | comida.detail |
| coz_pratos.preparo | comida | oferecer detalhe por acao local | comida.action.preparo.uso, comida.action.preparo.uso |
| coz_pratos.lugares | comida | retirar pergunta especifica manter nota e historico | common.note, common.note |
| coz_pratos.pessoas | comida | oferecer detalhe por acao local | comida.action.ocasiao.contexto, comida.action.ocasiao.contexto |
| coz_pratos.ocasiao | comida | oferecer detalhe por acao local | comida.action.ocasiao.contexto |
| coz_ingredientes.aparencia | comida | incorporar ao unico convite inicial | comida.detail |
| coz_ingredientes.pratos | comida | oferecer detalhe por acao local | comida.action.preparo.componentes |
| coz_ingredientes.uso | comida | oferecer detalhe por acao local | comida.action.preparo.uso |
| coz_ingredientes.mudanca | comida | oferecer detalhe por acao local | comida.action.preparo.uso, comida.action.preparo.uso |
| coz_ingredientes.escolha | comida | retirar pergunta sem novo convite |  |
| coz_ingredientes.lembranca | comida | oferecer detalhe por acao local | comida.action.ocasiao.contexto |
| coz_preparos.etapas | preparo | incorporar ao unico convite inicial | preparo.detail |
| coz_preparos.espera | preparo | oferecer detalhe por acao local | preparo.action.ordem_ponto.ordem |
| coz_preparos.utensilios | preparo | oferecer detalhe por acao local | preparo.action.utensilios.itens, preparo.action.utensilios.itens |
| coz_preparos.ponto | preparo | oferecer detalhe por acao local | preparo.action.ordem_ponto.ponto |
| coz_preparos.variacao | preparo | oferecer detalhe por acao local | preparo.action.origem_variacao.variacao |
| coz_preparos.aprendi | preparo | oferecer detalhe por acao local | preparo.action.origem_variacao.origem, common.note |
| mus_faixas.som | musica | incorporar ao unico convite inicial | musica.detail |
| mus_faixas.letra | musica | oferecer detalhe por acao local | musica.action.letra.ideia, common.note |
| mus_faixas.voz | musica | oferecer detalhe por acao local | musica.action.letra.vozes, musica.action.letra.vozes |
| mus_faixas.versoes | musica | coletar contexto ou ligacao na mesma ficha | musica.facet.creditos, musica.action.versoes.comparacao |
| mus_faixas.escuta | musica | oferecer detalhe por acao local | musica.action.escuta.contexto, musica.action.escuta.contexto |
| mus_faixas.trecho | musica | retirar pergunta sem novo convite |  |
| mus_albuns.faixas | selecao_musical | coletar contexto ou ligacao na mesma ficha | selecao_musical.facet.musicas |
| mus_albuns.ordem | selecao_musical | oferecer detalhe por acao local | selecao_musical.action.organizacao.ordem |
| mus_albuns.capa | selecao_musical | incorporar ao unico convite inicial | selecao_musical.detail |
| mus_albuns.participantes | selecao_musical | coletar contexto ou ligacao na mesma ficha | selecao_musical.facet.creditos |
| mus_albuns.contraste | selecao_musical | oferecer detalhe por acao local | selecao_musical.action.comparacao.diferenca, selecao_musical.action.comparacao.diferenca |
| mus_albuns.historia | selecao_musical | retirar pergunta especifica manter nota e historico | common.note |
| mus_artistas.obras | criador | coletar contexto ou ligacao na mesma ficha | criador.facet.trabalhos |
| mus_artistas.som | criador | incorporar ao unico convite inicial | criador.detail |
| mus_artistas.apresentacao | criador | oferecer detalhe por acao local | criador.action.registro.fonte, criador.action.registro.detalhe |
| mus_artistas.mudanca | criador | retirar pergunta especifica manter nota e historico | common.note, common.note |
| mus_artistas.interesse | criador | retirar pergunta especifica manter nota e historico | common.note |
| mus_artistas.contato | criador | oferecer detalhe por acao local | criador.action.contato.origem |
| mus_playlists.musicas | selecao_musical | coletar contexto ou ligacao na mesma ficha | selecao_musical.facet.musicas |
| mus_playlists.escolha | selecao_musical | oferecer detalhe por acao local | selecao_musical.action.organizacao.criterio |
| mus_playlists.ordem | selecao_musical | oferecer detalhe por acao local | selecao_musical.action.organizacao.ordem |
| mus_playlists.uso | selecao_musical | incorporar ao unico convite inicial | selecao_musical.detail |
| mus_playlists.encontro | selecao_musical | oferecer detalhe por acao local | selecao_musical.action.organizacao.ordem |
| mus_playlists.pessoas | selecao_musical | retirar pergunta especifica manter nota e historico | common.note, common.note |
| liv_obras.personagens | obra_escrita | oferecer detalhe por acao local | obra_escrita.action.personagens.itens, obra_escrita.action.personagens.itens |
| liv_obras.cena | obra_escrita | oferecer detalhe por acao local | obra_escrita.action.passagens.itens, obra_escrita.action.passagens.itens |
| liv_obras.ideia | obra_escrita | incorporar ao unico convite inicial | obra_escrita.detail |
| liv_obras.narracao | obra_escrita | retirar pergunta especifica manter nota e historico | common.note, common.note |
| liv_obras.partes | obra_escrita | retirar pergunta especifica manter nota e historico | common.note |
| liv_obras.leitura | obra_escrita | retirar pergunta especifica manter nota e historico | common.note |
| liv_personagens.obra | personagem | coletar contexto ou ligacao na mesma ficha | personagem.facet.obras |
| liv_personagens.acao | personagem | oferecer detalhe por acao local | personagem.detail, personagem.action.cena.situacao |
| liv_personagens.companhia | personagem | oferecer detalhe por acao local | personagem.action.relacoes.itens, personagem.action.relacoes.itens |
| liv_personagens.fala | personagem | oferecer detalhe por acao local | personagem.action.mudanca_fala.detalhe, personagem.action.cena.situacao |
| liv_personagens.mudanca | personagem | oferecer detalhe por acao local | personagem.action.mudanca_fala.detalhe |
| liv_personagens.impressao | personagem | retirar pergunta especifica manter nota e historico | common.note |
| liv_passagens.obra | parte_obra | coletar contexto ou ligacao na mesma ficha | parte_obra.facet.obras |
| liv_passagens.conteudo | parte_obra | incorporar ao unico convite inicial | parte_obra.detail |
| liv_passagens.envolvidos | parte_obra | oferecer detalhe por acao local | parte_obra.action.participantes.itens, parte_obra.action.participantes.itens |
| liv_passagens.contexto | parte_obra | oferecer detalhe por acao local | parte_obra.action.sequencia.contexto |
| liv_passagens.leitura | parte_obra | oferecer detalhe por acao local | parte_obra.action.leitura.interpretacao |
| liv_passagens.vida | parte_obra | retirar pergunta especifica manter nota e historico | common.note |
| fil_obras.personagens | audiovisual | oferecer detalhe por acao local | audiovisual.action.personagens.itens, audiovisual.action.personagens.itens |
| fil_obras.cena | audiovisual | oferecer detalhe por acao local | audiovisual.action.partes.itens |
| fil_obras.episodio | audiovisual | oferecer detalhe por acao local | audiovisual.action.partes.itens, audiovisual.action.partes.itens |
| fil_obras.som_imagem | audiovisual | incorporar ao unico convite inicial | audiovisual.detail, common.note |
| fil_obras.interpretacao | audiovisual | retirar pergunta especifica manter nota e historico | common.note |
| fil_obras.experiencia | audiovisual | oferecer detalhe por acao local | audiovisual.action.assistir.contexto |
| fil_cenas.obra | parte_obra | coletar contexto ou ligacao na mesma ficha | parte_obra.facet.obras |
| fil_cenas.acontecimento | parte_obra | incorporar ao unico convite inicial | parte_obra.detail |
| fil_cenas.personagens | parte_obra | oferecer detalhe por acao local | parte_obra.action.participantes.itens, parte_obra.action.participantes.itens |
| fil_cenas.antes_depois | parte_obra | oferecer detalhe por acao local | parte_obra.action.sequencia.contexto |
| fil_cenas.detalhe | parte_obra | retirar pergunta especifica manter nota e historico | common.note |
| fil_cenas.sentido | parte_obra | retirar pergunta especifica manter nota e historico | common.note |
| fil_personagens.obra | personagem | coletar contexto ou ligacao na mesma ficha | personagem.facet.obras |
| fil_personagens.acao | personagem | oferecer detalhe por acao local | personagem.detail, personagem.action.cena.situacao |
| fil_personagens.relacoes | personagem | oferecer detalhe por acao local | personagem.action.relacoes.itens, personagem.action.relacoes.itens |
| fil_personagens.ator | personagem | coletar contexto ou ligacao na mesma ficha | personagem.facet.interpretes |
| fil_personagens.fala | personagem | oferecer detalhe por acao local | personagem.action.mudanca_fala.detalhe, personagem.action.cena.situacao |
| fil_personagens.impressao | personagem | retirar pergunta especifica manter nota e historico | common.note |
| fil_artistas.trabalhos | criador | coletar contexto ou ligacao na mesma ficha | criador.facet.trabalhos |
| fil_artistas.papel | criador | coletar contexto ou ligacao na mesma ficha | criador.facet.trabalhos, criador.facet.trabalhos |
| fil_artistas.detalhe | criador | incorporar ao unico convite inicial | criador.detail |
| fil_artistas.contraste | criador | retirar pergunta especifica manter nota e historico | common.note, common.note |
| fil_artistas.contato | criador | oferecer detalhe por acao local | criador.action.contato.origem |
| fil_artistas.interesse | criador | retirar pergunta especifica manter nota e historico | common.note |
| jog_jogos.objetivo | jogo | oferecer detalhe por acao local | jogo.action.regras.objetivo |
| jog_jogos.regra | jogo | oferecer detalhe por acao local | jogo.action.regras.regra, jogo.action.regras.regra |
| jog_jogos.ordem | jogo | retirar pergunta especifica manter nota e historico | common.note |
| jog_jogos.elementos | jogo | oferecer detalhe por acao local | jogo.action.elementos.itens, jogo.action.elementos.itens |
| jog_jogos.jogada | jogo | incorporar ao unico convite inicial | jogo.detail |
| jog_jogos.pessoas | jogo | retirar pergunta especifica manter nota e historico | common.note |
| jog_situacoes.jogo | situacao_jogo | coletar contexto ou ligacao na mesma ficha | situacao_jogo.facet.jogo |
| jog_situacoes.inicio | situacao_jogo | oferecer detalhe por acao local | situacao_jogo.action.condicoes.inicio |
| jog_situacoes.acao | situacao_jogo | incorporar ao unico convite inicial | situacao_jogo.detail, situacao_jogo.detail |
| jog_situacoes.condicao | situacao_jogo | oferecer detalhe por acao local | situacao_jogo.action.condicoes.condicao |
| jog_situacoes.resultado | situacao_jogo | incorporar ao unico convite inicial | situacao_jogo.detail |
| jog_situacoes.alternativa | situacao_jogo | oferecer detalhe por acao local | situacao_jogo.action.alternativa.comparacao, situacao_jogo.action.alternativa.comparacao |
| jog_elementos.jogo | elemento_jogo | coletar contexto ou ligacao na mesma ficha | elemento_jogo.facet.jogo |
| jog_elementos.funcao | elemento_jogo | incorporar ao unico convite inicial | elemento_jogo.detail |
| jog_elementos.condicao | elemento_jogo | oferecer detalhe por acao local | elemento_jogo.action.uso.condicao |
| jog_elementos.outros | elemento_jogo | oferecer detalhe por acao local | elemento_jogo.action.ligacoes.itens, elemento_jogo.action.ligacoes.itens |
| jog_elementos.historia | elemento_jogo | oferecer detalhe por acao local | elemento_jogo.action.historia.relato |
| jog_elementos.escolha | elemento_jogo | oferecer detalhe por acao local | elemento_jogo.action.uso.escolha |
| ide_textos.ideia | obra_escrita | incorporar ao unico convite inicial | obra_escrita.detail |
| ide_textos.termo | obra_escrita | oferecer detalhe por acao local | obra_escrita.action.anotacoes.itens, obra_escrita.action.anotacoes.itens |
| ide_textos.passagem | obra_escrita | oferecer detalhe por acao local | obra_escrita.action.passagens.itens |
| ide_textos.pessoas | obra_escrita | oferecer detalhe por acao local | obra_escrita.action.anotacoes.itens, obra_escrita.action.anotacoes.itens |
| ide_textos.pergunta | obra_escrita | oferecer detalhe por acao local | obra_escrita.action.anotacoes.itens |
| ide_textos.vida | obra_escrita | retirar pergunta especifica manter nota e historico | common.note |
| ide_autores.obras | criador | coletar contexto ou ligacao na mesma ficha | criador.facet.trabalhos |
| ide_autores.ideia | criador | incorporar ao unico convite inicial | criador.detail |
| ide_autores.argumento | criador | oferecer detalhe por acao local | criador.action.registro.detalhe, criador.action.registro.fonte |
| ide_autores.contraste | criador | retirar pergunta especifica manter nota e historico | common.note, common.note |
| ide_autores.duvida | criador | retirar pergunta especifica manter nota e historico | common.note |
| ide_autores.contato | criador | oferecer detalhe por acao local | criador.action.contato.origem |
| ide_ideias.explicacao | ideia | incorporar ao unico convite inicial | ideia.detail |
| ide_ideias.exemplo | ideia | oferecer detalhe por acao local | ideia.action.exemplo.relato |
| ide_ideias.origem | ideia | coletar contexto ou ligacao na mesma ficha | ideia.facet.origens |
| ide_ideias.contraste | ideia | oferecer detalhe por acao local | ideia.action.comparacao.outra, ideia.action.comparacao.relacao |
| ide_ideias.limite | ideia | oferecer detalhe por acao local | ideia.action.duvida.pergunta |
| ide_ideias.situacao | ideia | oferecer detalhe por acao local | ideia.action.exemplo.relato |
| ide_tradicoes.contato | tradicao | oferecer detalhe por acao local | tradicao.action.contato.origem |
| ide_tradicoes.acontece | tradicao | incorporar ao unico convite inicial | tradicao.detail |
| ide_tradicoes.elementos | tradicao | oferecer detalhe por acao local | tradicao.action.elementos.itens, tradicao.action.elementos.itens |
| ide_tradicoes.pessoas | tradicao | oferecer detalhe por acao local | tradicao.action.contato.origem |
| ide_tradicoes.comparacao | tradicao | retirar pergunta especifica manter nota e historico | common.note, common.note |
| ide_tradicoes.sentido | tradicao | oferecer detalhe por acao local | tradicao.action.sentido.nota |
| ati_rotinas.objetivo | atividade | coletar contexto ou ligacao na mesma ficha | atividade.facet.objetivo |
| ati_rotinas.etapas | atividade | incorporar ao unico convite inicial | atividade.detail |
| ati_rotinas.espera | atividade | oferecer detalhe por acao local | atividade.action.organizacao.dependencia |
| ati_rotinas.consulta | atividade | oferecer detalhe por acao local | atividade.action.recursos.itens, atividade.action.recursos.itens |
| ati_rotinas.conferencia | atividade | oferecer detalhe por acao local | atividade.action.organizacao.conferencia |
| ati_rotinas.pessoas | atividade | oferecer detalhe por acao local | atividade.action.participacao.itens |
| ati_ferramentas.uso | ferramenta | incorporar ao unico convite inicial | ferramenta.detail |
| ati_ferramentas.acao | ferramenta | oferecer detalhe por acao local | ferramenta.action.acao.passos, ferramenta.action.acao.passos |
| ati_ferramentas.entrada_saida | ferramenta | coletar contexto ou ligacao na mesma ficha | ferramenta.facet.tarefa, ferramenta.action.acao.entrada_saida |
| ati_ferramentas.organiza | ferramenta | oferecer detalhe por acao local | ferramenta.action.organizar.como |
| ati_ferramentas.contraste | ferramenta | oferecer detalhe por acao local | ferramenta.action.comparar.outra, ferramenta.action.comparar.diferenca |
| ati_ferramentas.contexto | ferramenta | coletar contexto ou ligacao na mesma ficha | ferramenta.facet.tarefa |
| ati_projetos.resultado | projeto | incorporar ao unico convite inicial | projeto.detail |
| ati_projetos.partes | projeto | oferecer detalhe por acao local | projeto.action.partes.itens, projeto.action.partes.itens |
| ati_projetos.sequencia | projeto | oferecer detalhe por acao local | projeto.action.processo.sequencia |
| ati_projetos.escolha | projeto | oferecer detalhe por acao local | projeto.action.processo.escolha, projeto.action.processo.escolha |
| ati_projetos.pessoas | projeto | oferecer detalhe por acao local | projeto.action.participacao.itens |
| ati_projetos.aprendizado | projeto | oferecer detalhe por acao local | projeto.action.participacao.aprendizado |
| lug_lugares.reconheco | lugar | incorporar ao unico convite inicial | lugar.detail |
| lug_lugares.visitei | lugar | oferecer detalhe por acao local | lugar.action.visita.relato, lugar.action.visita.relato |
| lug_lugares.outras_fontes | lugar | coletar contexto ou ligacao na mesma ficha | lugar.facet.fonte, lugar.detail |
| lug_lugares.partes | lugar | oferecer detalhe por acao local | lugar.action.partes.relacao |
| lug_lugares.atividade | lugar | oferecer detalhe por acao local | lugar.action.atividade.uso |
| lug_lugares.historia | lugar | retirar pergunta especifica manter nota e historico | common.note |
| lug_espacos.encontro | lugar | incorporar ao unico convite inicial | lugar.detail |
| lug_espacos.escolha | lugar | retirar pergunta especifica manter nota e historico | common.note |
| lug_espacos.visita | lugar | oferecer detalhe por acao local | lugar.action.visita.relato |
| lug_espacos.organizacao | lugar | oferecer detalhe por acao local | lugar.action.partes.relacao |
| lug_espacos.companhia | lugar | retirar pergunta especifica manter nota e historico | common.note, common.note |
| lug_espacos.fonte | lugar | coletar contexto ou ligacao na mesma ficha | lugar.facet.fonte |
| lug_trajetos.pontos | trajeto | incorporar ao unico convite inicial | trajeto.detail |
| lug_trajetos.ordem | trajeto | oferecer detalhe por acao local | trajeto.action.ordem.sequencia |
| lug_trajetos.decisao | trajeto | oferecer detalhe por acao local | trajeto.action.decisao.ponto |
| lug_trajetos.alternativa | trajeto | oferecer detalhe por acao local | trajeto.action.alternativa.comparacao, trajeto.action.alternativa.comparacao |
| lug_trajetos.uso | trajeto | coletar contexto ou ligacao na mesma ficha | trajeto.facet.uso |
| lug_trajetos.lembranca | trajeto | retirar pergunta especifica manter nota e historico | common.note |
| pes_pessoas.contato | pessoa | coletar contexto ou ligacao na mesma ficha | pessoa.facet.contato |
| pes_pessoas.atividade | pessoa | oferecer detalhe por acao local | pessoa.detail, pessoa.action.experiencia.relato |
| pes_pessoas.trabalho | pessoa | oferecer detalhe por acao local | pessoa.action.producoes.itens, pessoa.action.producoes.itens |
| pes_pessoas.lembranca | pessoa | oferecer detalhe por acao local | pessoa.action.experiencia.relato |
| pes_pessoas.aprendizado | pessoa | oferecer detalhe por acao local | pessoa.action.aprendizado.nota |
| pes_pessoas.fase | pessoa | retirar pergunta especifica manter nota e historico | common.note |
| pes_experiencias.acontecimento | experiencia | incorporar ao unico convite inicial | experiencia.detail |
| pes_experiencias.participantes | experiencia | oferecer detalhe por acao local | experiencia.action.participantes.itens, experiencia.action.participantes.itens |
| pes_experiencias.lugar | experiencia | oferecer detalhe por acao local | experiencia.action.contexto.lugar |
| pes_experiencias.ordem | experiencia | oferecer detalhe por acao local | experiencia.action.contexto.ordem |
| pes_experiencias.fonte | experiencia | coletar contexto ou ligacao na mesma ficha | experiencia.facet.origem |
| pes_experiencias.sentido | experiencia | oferecer detalhe por acao local | experiencia.action.sentido.nota |
| est_assuntos.explicacao | assunto | incorporar ao unico convite inicial | assunto.detail |
| est_assuntos.exemplo | assunto | oferecer detalhe por acao local | assunto.action.exemplo.situacao |
| est_assuntos.palavras | assunto | oferecer detalhe por acao local | assunto.action.termos.itens, assunto.action.termos.itens |
| est_assuntos.uso | assunto | oferecer detalhe por acao local | assunto.action.exemplo.situacao |
| est_assuntos.origem | assunto | coletar contexto ou ligacao na mesma ficha | assunto.facet.origens |
| est_assuntos.duvida | assunto | oferecer detalhe por acao local | assunto.action.duvida.pergunta |
| est_procedimentos.finalidade | procedimento | coletar contexto ou ligacao na mesma ficha | procedimento.facet.finalidade |
| est_procedimentos.passos | procedimento | incorporar ao unico convite inicial | procedimento.detail |
| est_procedimentos.condicao | procedimento | oferecer detalhe por acao local | procedimento.action.escolha.condicao |
| est_procedimentos.conferencia | procedimento | oferecer detalhe por acao local | procedimento.action.conferencia.criterio |
| est_procedimentos.exemplo | procedimento | oferecer detalhe por acao local | procedimento.action.conferencia.exemplo |
| est_procedimentos.limite | procedimento | oferecer detalhe por acao local | procedimento.action.ajuda.duvida |
| est_materiais.assuntos | material | oferecer detalhe por acao local | material.action.assuntos.itens |
| est_materiais.exemplo | material | incorporar ao unico convite inicial | material.detail |
| est_materiais.organizacao | material | oferecer detalhe por acao local | material.action.localizacao.como |
| est_materiais.atividade | material | incorporar ao unico convite inicial | material.detail, material.detail |
| est_materiais.jeito | material | oferecer detalhe por acao local | material.action.estudo.observacao |
| est_materiais.contexto | material | retirar pergunta especifica manter nota e historico | common.note |
| livre_referencias.contato | livre | oferecer detalhe por acao local | livre.action.ocasiao.contexto |
| livre_referencias.uso | livre | oferecer detalhe por acao local | livre.action.uso.acao |
| livre_referencias.obra | livre | oferecer detalhe por acao local | livre.action.associacoes.itens, common.note |
| livre_referencias.pessoas | livre | oferecer detalhe por acao local | livre.action.associacoes.itens, common.note |
| livre_referencias.ocasiao | livre | oferecer detalhe por acao local | livre.action.ocasiao.contexto |
| livre_referencias.detalhe | livre | incorporar ao unico convite inicial | livre.detail |
