# Validação e entrega

Use serviços locais descartáveis, identidades sintéticas e diretório de evidências fora do código. A variável `UM_PROOF_DIR` seleciona a pasta dos testes de interface. Prepare o ambiente conforme o [README](../README.md).

```sh
npm run check
npm test
npm run build
node --env-file=.env node_modules/@playwright/test/cli.js test --workers=1
```

Os testes de navegador usam um perfil descartável do Chrome. Mantenha a API e o cliente locais disponíveis. Abra a prévia da compilação em 4420 para os ensaios próprios do cliente compilado e da autoria. A integração de Storage precisa de instância local da API em 4422 e habilitação explícita de `UM_STORAGE_PROOF=1`. Para conferir os arquivos físicos, defina `UM_STORAGE_CONTAINER` se o contêiner tiver um nome diferente de `um-storage`. O ensaio injeta uma indisponibilidade para verificar a repetição da remoção.

Para o Android, execute `:app:assembleDebug` com o Gradle Wrapper de `android`. Use emulador descartável e encaminhe a porta 4417 ao servidor de teste. Confira o teclado, a rolagem, os diálogos, a retomada e a persistência. O pacote de depuração tem identidade separada.

## Promoção

1. Identifique a árvore candidata e valide a instalação limpa, a atualização de uma cópia representativa da base atual, a recuperação, as duas vias de edição e o isolamento. Detenha a promoção se houver divergência.
2. Reserve a janela de corte e obtenha autorização específica para o destino remoto. Confira o backup restaurável, as políticas e o inventário por perfil.
3. Gere os artefatos da mesma revisão limpa. Preserve identificador, chave de assinatura e um código Android superior ao último distribuído. Verifique o certificado e a atualização sobre a versão assinada anterior.
4. Com os escritores suspensos, aplique o corte apenas ao produto autorizado. Confira o serviço hospedado por HTTPS, o fluxo OAuth/MCP e os objetos pelo cliente real. Valide os dois aparelhos antes de liberar a escrita.
5. Distribua os clientes web e Android da mesma revisão somente após aprovação. Mantenha os nomes de versões anteriores e escolha uma referência Git ainda livre. Em caso de falha, siga a [recuperação](backend.md).
