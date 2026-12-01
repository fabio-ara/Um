> **Registro da entrega v3.** Este documento conserva o estado e as evidências de sua revisão histórica. Para o funcionamento vigente, consulte o [manual](../manual.md) e o [estado atual](../estado-atual.md).

# Limites de troca do código de estudo

O código continua tendo 256 bits aleatórios e orçamento independente de 60
trocas por minuto UTC. Um código inválido não consome o orçamento de outro
estudante. O endpoint HTTP acrescenta um orçamento de 60 solicitações por origem
e minuto UTC, inclusive JSON inválido e códigos malformados. A resposta 429
orienta aguardar um minuto e inclui `Retry-After: 60`.

São janelas fixas, não deslizantes: uma origem pode usar o orçamento ao final de
um minuto e o próximo logo depois. Após o primeiro bloqueio, cada instância
mantém um cooldown de 60 segundos, com memória limitada, e evita novas consultas
ao banco. O banco compartilha o orçamento entre instâncias; uma origem já
bloqueada é recusada sem criar nova versão da linha. NAT compartilha orçamento;
isso não é uma promessa de proteção completa contra ataques distribuídos.

O Node usa o endereço do socket e ignora cabeçalhos enviados pelo cliente. O
adaptador hospedado usa somente `CF-Connecting-IP` da entrada gerenciada do
endpoint padrão Supabase. A documentação primária da
[Cloudflare](https://developers.cloudflare.com/fundamentals/reference/http-headers/)
descreve esse cabeçalho e os limites de subrequisições de Workers. A prova do
endpoint efetivo deve confirmar que valores forjados não mudam a identidade;
não se presume a mesma configuração em domínios próprios ou proxies futuros.
Endereço ausente/inválido falha fechado. Não se usa o primeiro elemento de
`X-Forwarded-For` como identidade.

Somente o HMAC do endereço normalizado é persistido; a chave existente do Um é
usada com separação de domínio. A tabela não permite leitura pelo estudante e
remove buckets antigos durante novas janelas. Não se grava IP bruto nem código
secreto no contador. Nenhuma permissão de autoria é obtida pela troca.

Regressões: mesma origem bloqueada com cabeçalhos forjados; outra origem com
código válido permanece disponível; seis conexões disputam a última vaga;
rejeições repetidas preservam `xmin`/`ctid`; janela antiga expira; IPv4 mapeado
em IPv6 tem a mesma identidade; contador é inacessível ao papel autenticado;
adaptador Node real usa o socket. O limite próprio do código e sua revogação
continuam cobertos por `transfer-v3.integration.test.ts`.

A verificação hospedada em 29/11/2026 passou no endpoint canônico `um-api` v10:
quatro valores forjados de `CF-Connecting-IP` foram rejeitados pelo gateway
Cloudflare com 403 antes do aplicativo; `X-Forwarded-For`/`X-Real-IP` não dividiram
a origem persistida. O código legítimo recebeu 200; administração por sessão de
estudo recebeu 403. Não se afirma normalização dos pedidos que foram rejeitados.
[Resultado e limites](evidencias/producao/hosted-v10-ingress-verdict.json).
