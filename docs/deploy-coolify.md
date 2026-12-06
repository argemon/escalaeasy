# Publicação no Coolify — escalaeasy.tech

Destino informado: Ubuntu 24.04, 2 vCPUs, 8 GB de RAM, 100 GB NVMe. Em
05/12/2026, o DNS A de escalaeasy.tech respondeu 189.12.105.19. Existe também
AAAA: confirme no painel Hostinger que aponta ao IPv6 dessa VPS.

## Preparação pelo painel

1. Abra o Coolify pelo endereço fornecido pela Hostinger. Conclua o cadastro do
   administrador, valide o servidor local e confirme que o proxy está ativo.
2. Crie o projeto **EscalaEasy**, ambiente de produção.
3. No terminal do servidor do Coolify, confirme `uname -m` = `x86_64` (o Compose
   da API usa Linux amd64) e consulte a sub-rede IPv4 do proxy:

   ```sh
   docker network inspect coolify --format '{{range .IPAM.Config}}{{println .Subnet}}{{end}}'
   ```

   Use esse resultado em `COOLIFY_PROXY_CIDR`. Se a rede tiver outro nome, consulte
   a rede efetivamente usada pelo container `coolify-proxy`. Não use `0.0.0.0/0`.
   O proxy deve acrescentar o IP real ao fim de X-Forwarded-For. O Nginx usa esse
   último IP e substitui a cadeia ao encaminhar à API, preservando cotas por IP.
4. Confira `docker network ls`: a rede privada do aplicativo usará
   `172.30.55.0/24`. Se colidir com uma rede existente, escolha outra faixa e
   altere juntas `ESCALAEASY_SUBNET` e `ESCALAEASY_PROXY_IP` (IP do frontend nessa
   faixa). Esse IP será o único proxy confiável da API.

## Criar a aplicação

No projeto, **+ New → Public Repository**, cole
`https://github.com/argemon/escalaeasy.git` e clique **Check Repository**.
Não é necessária GitHub App para clonar este repositório público.

| Campo | Valor |
| --- | --- |
| Branch | branch com esta entrega; após integração, `main` |
| Build Pack / Build Strategy | Docker Compose / Compose |
| Base Directory | `/` |
| Docker Compose Location | `/compose.yaml` |

Não escolha Docker Compose Empty: essa opção não acompanha o arquivo do Git.
Revise a definição carregada. Deixe deploy automático desativado inicialmente:
uma URL pública não cria webhook automaticamente. Futuras automações devem usar
somente revisões aprovadas na CI.

## Variáveis e domínio

Em Environment Variables, defina:

| Variável | Valor |
| --- | --- |
| `COOLIFY_PROXY_CIDR` | sub-rede IPv4 real do proxy, consultada acima |
| `ANALYTICS_ADMIN_TOKEN` | segredo aleatório de pelo menos 32 caracteres |
| `ESCALAEASY_SUBNET` | opcional: `172.30.55.0/24` |
| `ESCALAEASY_PROXY_IP` | opcional: `172.30.55.10` |

Gere o segredo no terminal com `openssl rand -hex 32` e guarde em um gerenciador
de senhas. Não envie ao chat, Git ou variáveis de build. O Compose injeta-o
somente na API. Ele é a credencial administrativa de `/analytics`.

O frontend já compila com analytics disponível e condicionado à permissão do
visitante. Não configure VITE_API_URL: as rotas usam a mesma origem.

Em Domains, selecione **frontend** e configure protocolo `https`, domínio
`escalaeasy.tech`, porta interna `8080` e caminho vazio. Se houver um único
campo de URL, use `https://escalaeasy.tech:8080`.
O sufixo indica ao Coolify a porta interna; a URL pública continua
`https://escalaeasy.tech/`. Não configure domínio na API nem publique sua porta.
Deixe o proxy emitir o certificado e redirecionar HTTP para HTTPS. DNS A e AAAA
precisam chegar ao serviço nas portas públicas 80/443; não abra 8080 na VPS.

## Armazenamento e recursos

`compose.yaml` define frontend Nginx e API .NET 10 sem root, com workers nativos
preservados. O volume `analytics` monta `/var/lib/escalaeasy/analytics`; um volume
novo herda as permissões da pasta criada na imagem. Se usar bind mount, ajuste
explicitamente as permissões para o usuário da API.

Tetos iniciais: API e filhos 1,5 CPU/2 GiB; frontend 0,5 CPU/256 MiB. Não são
capacidade medida. Mantidos os limites de geração existentes. Há uma instância
da API e logs Docker com rotação. O armazenamento persistente não substitui backup.
Configure backup do volume com retenção apropriada e teste a restauração.

## Deploy e conferência

Clique Deploy e acompanhe Deployment Logs até os dois serviços estarem saudáveis.
Teste a interface, geração de uma escala pequena, exportação/importação nativa e
PDF. Permita estatísticas, abra `/analytics` com a credencial e atualize após alguns
segundos. Confirme o volume em Persistent Storage e a persistência após reiniciar
a API, antes de liberar acesso. Reinício cancela cálculos e apaga tickets em memória.

País fica indisponível: este gateway remove cabeçalhos de localização e não instala
GeoIP. Estado e cidade também não estão disponíveis. GeoIP exige configuração
separada. `Permission denied` no analytics indica permissões do volume; `Pool
overlaps` indica conflito da sub-rede; `No available server` exige conferir saúde,
domínio no serviço frontend e porta interna 8080.

## Validação e limites desta preparação

Nenhuma regra, formato nativo ou renderizador PDF foi alterado. O job `deployment`
na CI compila as imagens e verifica SPA, autenticação, geração/PDF por workers
Linux reais e persistência após reinício. `deploy/compose-smoke.yaml` publica
uma porta local apenas para esse ensaio; não o carregue no Coolify.

O ambiente Windows local não possui Docker. A preparação local inclui revisão
de arquivos, links, diff e sintaxe do script. Build e smoke Docker dependem da CI
da branch; a configuração e a validação da VPS pelo painel ainda estão pendentes.

Referências: [Docker Compose](https://coolify.io/docs/applications/builds/docker-compose),
[repositório público](https://coolify.io/docs/applications/sources/public-repositories),
[persistência](https://coolify.io/docs/applications/configuration/persistent-storage),
[Nginx e IP real](https://nginx.org/en/docs/http/ngx_http_realip_module.html),
[analytics](analytics.md), [proteção da API](SECURITY.md).

## Deploy automático após CI aprovada

O job `production` do workflow Validate depende dos gates `frontend` e `backend`.
Só roda para push na `main` e quando a variável do repositório
`AUTO_DEPLOY_ENABLED` é exatamente `true`. Pull requests, branches de trabalho,
testes falhando ou cancelados não disparam o job. A ativação começa desabilitada.

Após a CI, o job verifica se seu SHA ainda é a revisão atual da main. Execuções
antigas são ignoradas. O SHA aprovado é publicado por fast-forward na branch
`production` e o webhook autenticado solicita o deploy no Coolify. O job tem
concorrência serializada e não cancela pedidos ativos. Pushes em `production`
não disparam outra rodada da CI.

**A aplicação do Coolify precisa acompanhar a branch `production`.** Se ela
acompanhasse `main`, um novo push ainda sem testes poderia ser clonado enquanto
um pedido anterior aguardasse na fila. A branch de produção só é avançada pela
automação, com revisões aprovadas. Não envie commits diretamente a ela. Se dois
pedidos aprovados se acumularem, o Coolify pode construir a revisão aprovada mais
recente disponível em production; não há promessa de publicar cada commit.

### Configurar o painel e as credenciais uma vez

1. Use um endereço HTTPS válido para o painel do Coolify, por exemplo
   `https://coolify.escalaeasy.tech`. Se ainda usa IP HTTP, crie no DNS um registro
   A `coolify` apontando para a VPS e configure o domínio HTTPS da instância em
   Settings. Confira o certificado antes de cadastrar o webhook. O script recusa
   URLs HTTP para não transmitir a credencial sem TLS.
2. Na aplicação Coolify, Git Source: altere a branch para `production` e salve.
   A branch inicial pode apontar para o último commit da main já aprovado na CI;
   isso não exige alterar o site ou fazer um deploy manual.
3. Mantenha **Advanced → Deployment → Auto deploy → Manual deployments only**.
   O pedido externo autenticado continua funcionando nessa opção. Não configure
   um webhook Git de push que contorne o gate da CI.
4. Nas configurações globais do Coolify, habilite **Settings → Advanced → API
   Access**, se necessário. Em **Keys & Tokens → API Tokens**, crie um token
   exclusivo para GitHub Actions, com permissão `deploy`, sem `root`, `write`,
   `delete` ou `read:sensitive`. Limite-o à aplicação EscalaEasy quando possível.
   Copie o token inteiro (incluindo o prefixo e `|`), escolha validade e anote
   quando deverá renová-lo.
5. Na aplicação → Webhooks, copie **Deploy Webhook (auth required)**. A URL deve
   usar HTTPS e `/api/v1/deploy?uuid=...`, para uma única aplicação.
6. No GitHub → repositório → **Settings → Secrets and variables → Actions →
   Secrets**, adicione dois **Repository secrets**:

   | Nome | Conteúdo |
   | --- | --- |
   | `COOLIFY_DEPLOY_WEBHOOK` | URL HTTPS copiada do Coolify |
   | `COOLIFY_TOKEN` | token de API exclusivo para deploy |

   Esses valores não são `ANALYTICS_ADMIN_TOKEN` e não devem ser colocados nas
   variáveis da aplicação, em código ou no chat.
7. Na aba **Variables** do mesmo local no GitHub, configure a **Repository
   variable** `AUTO_DEPLOY_ENABLED=true` somente após concluir os passos acima.

### Conferir o primeiro deploy automático

Faça um push aprovado na main, ou reexecute a execução Validate mais recente
da main que já contém o job. Aguarde todos os testes e o job **Request production
deploy after CI**. O log informa somente o UUID do pedido, sem expor a URL ou o
token. Confira esse pedido em **Deployment Logs** do Coolify, a conclusão do
deploy e a saúde de `https://escalaeasy.tech/health`.

Um webhook aceito não prova conclusão ou saúde. O script não repete POST
automaticamente: se ocorrer falha de rede, o pedido pode ter sido recebido.
Confira o histórico no Coolify antes de reexecutar o job. Respostas HTTP de erro,
HTML inesperado e ausência de identificador fazem o job falhar sem imprimir o
corpo da resposta. O job possui somente `contents: write` no GitHub para atualizar
a referência production; os outros jobs têm `contents: read`.

Para pausar a automação, defina `AUTO_DEPLOY_ENABLED=false`. O botão manual do
Coolify continua disponível. Se voltar temporariamente à branch main para um
deploy manual, restaure production antes de reativar a automação. Reverter código
pela main e passar novamente pela CI é o caminho para publicar uma correção.
O volume de analytics permanece entre deploys; trabalhos em execução e tickets
em memória podem ser interrompidos na substituição dos containers.

Validação desta alteração: testes locais do cliente de webhook (HTTPS, alvo único,
autorização, recusa sem token, resposta inválida, ausência de vazamento e sem retry
de POST), parse do YAML e revisão dos gates. A CI completa da revisão é exigida
antes de integrar. O teste real do webhook depende dos secrets e da ativação no
painel; não foi declarado concluído apenas com os testes simulados.

Referências: [Deploy webhooks](https://coolify.io/docs/core/automation/deploy-webhooks),
[deploy automático](https://coolify.io/docs/applications/deployments/automatic-deployments),
[tokens de API](https://coolify.io/docs/core/security/credentials/api-tokens).
