# ॐ Um

O Um reúne o repertório pessoal e o estudo de disciplinas de concursos. Em **Meu repertório**, cada pessoa escreve no próprio ritmo, relaciona lembranças e decide quais trechos podem ajudar na preparação de um curso. Em **Estudar**, ela retoma uma disciplina, responde ao questionário ou abre uma nova preparação.

A versão deste checkout é **0.0.1**. O aplicativo funciona no navegador e no Android. A escrita e o estudo podem ser feitos sem IA. A conexão MCP permite organizar registros mediante autorização e produzir um curso individual a partir de fontes e objetivos.

[Manual](docs/manual.md) · [Primeiros passos](docs/primeiros-passos.md) · [Preparar cursos](docs/preparar-cursos.md) · [Documentação técnica](docs/README.md)

## Ambiente local

Use Node.js 24.14 ou superior, npm, Docker com Compose e uma instância exclusiva, sem contas reais. Confira a disponibilidade das portas locais 4417, 4418, 4419 e 57432. A configuração local usa GoTrue e PostgreSQL. Objetos locais ficam em disco durante o desenvolvimento. O ensaio com a API de Storage precisa de uma instância separada.

```sh
npm ci
npm run local:setup
docker compose up -d --wait
npm run db:migrate
```

Abra um terminal para `npm run dev` e outro para `npm run web`. Acesse [o aplicativo local](http://127.0.0.1:4419) e crie uma conta de teste. A instalação começa vazia. O navegador recebe a configuração da API. As credenciais de administração ficam fora do cliente.

Em uma base já utilizada, consulte primeiro o [procedimento de corte](docs/backend.md). O instalador local aplica as migrações pendentes da base atual em uma transação. Uma instalação anterior à consolidação precisa de inventário próprio.

## Desenvolvimento

- [Arquitetura](docs/arquitetura.md) e [contrato de dados](docs/dados.md)
- [Autoria e permissões do MCP](docs/autoria-mcp.md)
- [Critérios de validação e distribuição](docs/validacao-entrega.md)
- [Histórico de versões](CHANGELOG.md) e [licenças de terceiros](THIRD_PARTY_NOTICES.md)

A publicação de uma versão, a atualização do aplicativo assinado e o corte de um serviço hospedado são operações independentes. A identificação no código não atesta uma publicação.
