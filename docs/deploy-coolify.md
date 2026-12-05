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

Em Domains, selecione **frontend** e configure `https://escalaeasy.tech:8080`.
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
