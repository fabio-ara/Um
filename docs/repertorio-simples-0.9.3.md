# Repertório simples — Um 0.9.3

Em 10/12/2026, a versão 0.9.3 foi publicada na web, no backend/MCP e no Android. **O aceite obrigatório de compreensão humana permanece pendente**: nenhuma pessoa participou desse ensaio. A publicação técnica não encerra esse critério.

[Aplicativo](https://fabio-ara.github.io/Um/) · [APK e checksum](https://github.com/fabio-ara/Um/releases/tag/v0.9.3) · [Manual](manual.md) · [Guia do repertório](repertorio-natural.md).

## Antes e depois

Antes, cadastrar uma comida expunha linhas, ligações, nomes digitados e vários painéis. Agora, o tema abre uma lista; Adicionar mostra **Nome do prato**, **Culinária ou modo de cozinhar (opcional)** e **O que você conhece ou lembra dessa comida? (opcional)**. Um único Salvar volta à lista. É possível parar depois do nome.

A ficha mostra contexto e relatos em leitura. Editar reúne os campos existentes num formulário; Acrescentar lembrança abre um relato livre. Privacidade e Histórico ficam em Mais opções. Livros, músicas e os demais temas seguem o mesmo princípio, com contexto pertinente e facultativo.

As capturas usam somente dados sintéticos: [antes, 390 px](repertorio-simples-evidencias/antes-390.png), [novo cadastro, 390 px](repertorio-simples-evidencias/depois-390.png) e [leitura](repertorio-simples-evidencias/relato-390.png).

## Organização física e preservação

O banco agora persiste uma identidade canônica, suas fontes e seus fragmentos. A ficha não depende de um agrupamento calculado somente durante a renderização. A consolidação conservadora liga apenas equivalências demonstráveis; nomes parecidos e homônimos não bastam. Respostas genéricas permanecem recuperáveis sem virar falsos pratos ou músicas.

Os textos originais, versões, recusas, campos, autorizações e histórico permanecem recuperáveis. Nenhum relato foi reescrito por IA; salvar ou migrar não autoriza compartilhamento. O MCP hospedado foi testado com OAuth/PKCE e uma conta sintética: recebeu somente o trecho explicitamente autorizado, sem o relato privado associado.

As duas migrações foram aplicadas numa transação versionada e idempotente, com conferência de todas as linhas originais dentro da própria transação e cobertura dos mapas. Backup real, restauração isolada, repetição e rollback foram ensaiados. A reversão comprovada vale **antes de novas gravações**; depois delas, conservar as novas informações e fazer correção adiante. O backup final confirmou preservação do domínio pessoal. Não houve reset de conta, perfil, cursos, prompts ou repertório.

## Verificação e limites

| Critério | Evidência e resultado |
| --- | --- |
| Espaguete | Três campos, um Salvar, reabertura sem duplicação; navegador local e publicado. |
| Três pratos e três músicas | Seis itens identificáveis, relatos opcionais, edição e retorno sem perda. |
| Migração entre gerações | Fixture sintética RG/RC/natural e QFP; mapa físico, literalidade e histórico conferidos. |
| Ambiguidade | Nomes semelhantes e homônimos preservados; associação não bloqueia o estudo. |
| Relato longo | Texto preservado sem fragmentação artificial, com distinção de privacidade e procedência. |
| Direitos e MCP | Privado, revogado, inativo e finalidade testados; prova hospedada com autorização explícita. |
| Celular | 320/360/390/430 px e desktop, fonte 200%, foco e controles de toque. Android 15 em emulador: teclado nativo, ampliação do sistema e verificação básica de rótulos/foco com TalkBack. Sem dispositivo físico ou avaliação integral por leitor de tela. |
| Offline e atualização | Fila, recibos tardios, conflitos, reinício e atualização de APK preservaram rascunhos. Corrigida também a perda de transporte com indicador de rede online. |
| Regressão | 264 testes distintos de domínio/integração e 134 casos de navegador aprovados, incluindo cursos, prompts, histórico, memória e estudo por blocos. Zero falhas de produto conhecidas nas provas executadas. |
| Compreensão humana | **Não executada; aceite obrigatório aberto.** Agentes e testes automatizados não a substituem. |

Um teste opcional de 67 slides históricos não executou por ausência da fixture. Resultados válidos foram preservados; os recortes afetados por correções foram repetidos. O CI final passou após falhas externas HTTP 429 do Maven, sem alterar os checks. A revisão independente utilizou DeepSeek direto, modelo observado `deepseek/deepseek-flash`; o sufixo comercial V4.1 não foi atestado separadamente.

## Identidade publicada

Fonte dos três artefatos: `2a1a63e25c9cbf273844899823ccc8a0405cbe84`. Backend `um-api` v27; APK versão 0.9.3, código 25. [CI](https://github.com/fabio-ara/Um/actions/runs/48579541276) e [Pages](https://github.com/fabio-ara/Um/actions/runs/48581532928) aprovados. A documentação posterior não altera a identidade dos binários.

SHA-256 do APK público e instalado: `f66b84a3298463a38aa0b899c0c02ef46d7225edf720b999498d7584009cb8de`. Certificado: `c8006ea50cd05f74af7fffae44259767f49f132fc8be151fa034c48b22999b0e`, mantido da versão anterior. Todos os arquivos servidos pelo Pages e todos os arquivos recuperados do backend foram comparados com a candidata. O APK público foi obtido por HTTPS fora da interface e instalado por atualização.

Provas saneadas: [publicação](repertorio-simples-evidencias/publicacao.json), [web](repertorio-simples-evidencias/web.json), [percurso publicado](repertorio-simples-evidencias/navegador-publicado.json), [backend](repertorio-simples-evidencias/backend.json), [migração](repertorio-simples-evidencias/migration.json), [MCP](repertorio-simples-evidencias/mcp.json), [APK](repertorio-simples-evidencias/apk.json), [atualização instalada](repertorio-simples-evidencias/android-instalado.json), [captura nativa sintética](repertorio-simples-evidencias/android-leitura.png) e [cobertura de navegador](repertorio-simples-evidencias/browser.json). Backups e evidências pessoais ficam fora do repositório público. As fixtures próprias hospedadas foram retiradas após os ensaios.
