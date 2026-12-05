# Analytics próprio do EscalaEasy

O painel fica em **https://SEU-DOMINIO/analytics**. A tela é pública como página
de login; os dados exigem uma credencial administrativa. Não há PostHog,
Google Analytics, gravação de tela ou envio a serviços externos.

## Ativação na VPS

No ambiente do processo da API (nunca no frontend ou no Git):

```text
Analytics__Enabled=true
Analytics__AdminToken=<segredo aleatório com pelo menos 32 caracteres>
Analytics__Directory=/var/lib/escalaeasy/analytics
```

Crie a pasta com permissão exclusiva para o usuário do serviço. Gere o segredo
no servidor com `openssl rand -hex 32`. Guarde-o no arquivo de ambiente do
serviço com acesso restrito. Informe-o no campo de senha do painel; ele permanece
somente na memória da aba, não na URL ou no armazenamento do navegador. Recarregar
ou sair exige informá-lo novamente. Para revogá-lo, altere o segredo e reinicie
a API. Use HTTPS. A API continua desativando analytics por padrão e não inicia
com analytics habilitado e segredo curto.

Na compilação do frontend:

```text
VITE_ANALYTICS_ENABLED=true
```

`VITE_API_URL` continua opcional para publicação na mesma origem. Caso as origens
sejam distintas, configure `Protection__AllowedOrigins` com a origem do frontend.
Nenhuma variável `VITE_*` deve conter o segredo administrativo.

No proxy Nginx, encaminhe `/telemetry/` à API e mantenha o fallback da aplicação
em `/analytics` (`try_files $uri $uri/ /index.html`). A API não serve o frontend.
Não exponha a pasta dos registros por HTTP. Preserve a configuração existente
das rotas de cálculo e exportação. Uma instância da API é suportada; múltiplas
instâncias não devem compartilhar o mesmo diretório.

## Informações disponíveis

- Sessões por dia UTC, país aproximado, dispositivo, navegador, sistema
  operacional e origem categorizada (direto, busca, rede social, indicação, interno).
  Não guardamos o endereço de referência completo.
- Visualizações de dia, semana, mês, cobertura, lacunas e gerador; batimentos
  enquanto a página está visível e sinal de saída quando o navegador o entrega.
- Solicitações de geração, aplicação, cancelamento, descarte e falhas no cliente.
  O servidor registra duração e status canônico de analyze/validate/solve,
  incluindo resultados inviáveis, timeout e exceções. Resultados do worker são
  registrados mesmo sem a aba continuar aberta. Cancelamento ainda na fila não
  executa worker e só aparece no cliente quando este recebe a confirmação.
- Leitura/importação de arquivo nativo, início da exportação, download iniciado
  e falhas. Leitura não confirma aceitação da substituição pelo usuário.
- Solicitação e download de PDF no cliente, cancelamento e falhas; execução de
  PDF/XLSX no servidor. Renderizadores, conteúdo, agrupamento, paginação e fluxo
  de download aprovados permanecem preservados.
- Erros HTTP tratados, erros globais de JavaScript, promessas rejeitadas e erros
  de renderização React. Guardamos categoria e, quando disponível, arquivo JS,
  linha e coluna; nunca mensagens/stack livres. O nome do bundle identifica a
  compilação; mantenha os artefatos correspondentes para investigar o código.
  Erros ocorridos antes de carregar o coletor não são capturados.
- Sessões por etapa de uso (não exige ordem entre etapas) e possível desistência:
  sessão inativa há 30 minutos que abriu o gerador e não solicitou geração.

## Privacidade e interpretação

O navegador só transmite após a pessoa permitir; a opção Privacidade permite
revogar a escolha. A preferência é salva localmente. Cada abertura/recarregamento
recebe um ID aleatório temporário; não há identificação entre visitas, portanto
o painel não apresenta pessoas únicas nem retenção de usuários. Estatísticas
refletem somente a parcela observável, sujeita a recusa, bloqueadores, rede e
falsificação de eventos públicos. Sem conexão, eventos são descartados.

Não coletamos nomes, documentos, arquivos, jornadas individuais, texto digitado,
GPS, IP persistido, títulos de página, URLs ou tokens de trabalho. O servidor
continua registrando metadados operacionais sem conteúdo, independentemente da
opção do navegador. Logs existentes da hospedagem/proxy são uma camada separada.
Não há garantia de detectar todo erro ou de reproduzir um problema sem os dados.

Downloads significam que o código iniciou o download, não que o arquivo foi
salvo. Não é possível confirmar impressão física. Desistência é estimativa.
O sinal de saída não é confiável; batimentos ajudam a reduzir falsos abandonos.

## Localização

Por padrão aparece **Não disponível**. A VPS sozinha não fornece país, estado
ou cidade. Para país, configure GeoIP local no proxy e faça-o sobrescrever o
cabeçalho `X-Analytics-Country` com código ISO de duas letras. Configure o IP
real do proxy em `Protection__TrustedProxies` e `Analytics__TrustCountryHeader=true`.
A API remove esse cabeçalho de conexões que não vêm de um proxy cadastrado.
Bloqueie o acesso público direto à porta da API. Nunca encaminhe cegamente o
cabeçalho enviado pelo visitante. Não há consulta de IP a terceiros. Estado e
cidade não estão implementados nesta entrega.

## Operação e limites

Persistência em arquivos JSONL diários, fora do repositório, limitada a cerca de
4 MiB/dia e 30 dias UTC (aproximadamente 120 MiB). Retenção é executada no início
e a cada hora enquanto o serviço está ativo. Após parada prolongada, a limpeza
ocorre ao reiniciar. Backups exigem política própria de expiração. Não há banco
de dados das escalas: os documentos continuam locais.

Fila de 2.048 eventos em memória; escrita em segundo plano; lotes de até 20
eventos do navegador; cota independente de 30 requisições/minuto por IP para
analytics, além da concorrência global existente. Falhas na telemetria não
impedem operações do usuário. O painel mostra registros descartados desde o
reinício (fila cheia, armazenamento indisponível ou limite diário). Eventos no
cliente podem levar até 10 segundos para envio; a escrita tem intervalo de 1s.
Parada abrupta pode perder os eventos ainda em memória.

O painel consulta no máximo 30 dias. Esta é uma implementação para uma VPS e
volume inicial limitado; não há medição de capacidade em carga de produção.
Não oferece alertas externos, busca de stack completa ou gravação de sessão.

## Verificação

```text
dotnet test backend/EscalaEasy.Api.Tests/EscalaEasy.Api.Tests.csproj -c Release
node --test frontend/tests/analytics.test.cjs
dotnet build backend/EscalaEasy.Api/EscalaEasy.Api.csproj -c Release
node --test backend/analytics.integration.cjs
```

A integração usa processo HTTP real e diretório temporário: valida autenticação,
rejeição de mensagens pessoais, limites de lote, país não confiável, cálculo real
e persistência após reiniciar. Execute também a matriz de [testes](testing.md)
antes de integrar. A configuração/validação na VPS e a CI da revisão exata são
etapas separadas da validação local.

### Entrega local — 05/12/2026

Problema: não havia medição de uso nem painel próprio para investigar falhas.
A entrega acrescenta os eventos e o painel descritos acima. Regras de escala,
arquivo nativo, isolamento dos workers e saída aprovada do PDF foram preservados.

Verificações executadas:

- Frontend: 802/802 em America/Cuiaba e 802/802 em America/New_York; lint e build.
- .NET: 360 análise/domínio, 498 adaptador, 48 API e 13 arquitetura aprovados.
  A execução inicial concorrente teve uma falha no cenário mensal do solver;
  a suíte inteira do adaptador passou na repetição isolada (498/498), sem
  alterar regra, expectativa ou limite de tempo.
- HTTP/worker existente: 40/40; integração HTTP nova de analytics: 1/1.
- Edge headless: nenhum envio antes da permissão, navegação instrumentada,
  rejeição da credencial inválida, painel autenticado e layout de 390px sem
  transbordamento horizontal. Capturas locais inspecionadas.
- Revisão de conteúdo, links locais e `git diff --check`.

Limitações: não houve ativação em VPS, ensaio de carga de produção ou execução
remota da CI desta revisão. A CI inclui a nova integração HTTP e continua
obrigatória antes da integração. O teste HTTP existente antecedeu somente o
último ajuste de metadados dos erros HTTP; a API e a integração específica de
analytics foram recompiladas/reexecutadas após esse ajuste. Uma tentativa de
build enquanto os testes HTTP ainda mantinham o DLL aberto falhou por bloqueio
do arquivo; a compilação e os 48 testes da API passaram após encerrar a suíte.
