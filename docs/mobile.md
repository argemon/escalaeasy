# Uso em celulares

Revisão de 06/12/2026. A navegação escondia Gerar Escala numa faixa horizontal. A configuração dividia a altura disponível com a escala: na reprodução em 390 × 844, a área de conteúdo da etapa Empresa tinha apenas 24 px.

## Apresentação

Até 1023 px de largura, a aplicação usa a rolagem da página e apresenta uma área por vez. **Configure sua escala** abre os cadastros com largura completa; **Voltar para a escala** ou uma visualização no cabeçalho retorna à consulta. O estado dos formulários e a etapa selecionada continuam no componente. O guia inicial abre a empresa diretamente, inclusive com as configurações recolhidas.

As cinco opções de visualização ficam visíveis em uma grade, com **Gerar Escala** destacado. Período e ações de edição podem ser expandidos para liberar espaço de leitura. Os guias internos explicam esses acessos.

A escala diária apresenta cartões com pessoa, função, horários, intervalo e avisos existentes. A semanal agrupa os sete dias por pessoa. A mensal lista todos os dias do período, inclusive quando atravessa dois meses, distinguindo turnos salvos e prévias; as datas abrem o editor de feriados. A consulta de pessoas por horário apresenta cada bloco em um cartão. O desktop mantém as tabelas, a linha do tempo e o calendário mensal.

O editor da empresa usa a altura dinâmica da tela, com cabeçalho e ações de salvar/cancelar fora da área de rolagem. Intervalos em três colunas passam a uma coluna. Campos têm fonte de 16 px e altura mínima de 44 px; controles principais têm área de toque de pelo menos 44 px. Editores de pessoa, turno e ação de alerta ficam fixos à janela, acompanhando a navegação da página. O rodapé dos editores considera a área segura inferior do dispositivo.

O [verde da interface](brand.md#cores-da-interface) mudou para floresta/sálvia. A arte da marca e o PDF aprovado estão preservados. Não houve mudança em políticas, gerador, contratos JSON ou arquivos `.escalaeasy`. As novas apresentações consomem as funções existentes de leitura e diagnóstico em `src/lib`; exibir um turno não modifica seus segundos civis ou pausas.

## Verificação reproduzível

Após `npm --prefix frontend run build`, execute `node tools/review-mobile.cjs` na raiz. O [script](../tools/review-mobile.cjs) requer Playwright no runtime local `artifacts/review-runtime` e Edge instalado no Windows; `MOBILE_BROWSER_PATH` permite indicar outro executável Chromium. Ele inicia e encerra o preview local, usa dados de teste e não chama geração nem hospedagem. Capturas e resultados ficam em `artifacts/mobile-review/`.

Cobertura: 375 × 667, 390 × 844, 430 × 932 com tema escuro, 320 × 568, 844 × 390, primeiro acesso com altura reduzida, período atravessando meses com turno noturno e desktop de 1440 × 1000. Verifica toques, acesso às visualizações e formulários, ausência de transbordamento horizontal da página, espaço útil da configuração, contraste do botão Gerar, preservação dos turnos na edição da empresa e dos segundos na consulta mensal.

Validação local: lint e build aprovados; 808 testes frontend aprovados em cada fuso, America/Cuiaba e America/New_York. A revisão usa Edge/Chromium com viewport, agente e toque de iPhone emulados. Não certifica Safari/WebKit, teclado virtual ou áreas seguras em um iPhone físico. CI completa permanece necessária antes da integração; sem publicação nesta entrega.
