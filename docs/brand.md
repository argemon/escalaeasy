# Marca EscalaEasy

**Sua escala. Sem complicação.**

O conceito **Calendário leve** mantém a geometria original: calendário com abertura lateral e bloco de turno verde. A migração altera o nome e suas cores, sem redesenhar o símbolo.

- **Escala** e calendário: azul-petróleo `#164E63`.
- **Easy** e bloco de turno: verde `#53B58A`.
- Tipografia da marca: **Inter Bold (700), versão 4.1**, incorporada localmente sob SIL Open Font License 1.1.
- No tema escuro, uma base clara preserva as cores oficiais e a legibilidade.
- [Logo horizontal](../frontend/public/brand/logo.svg): texto convertido em curvas Inter Bold, sem depender de fontes instaladas ou rede.
- [Logo no README](images/escalaeasy-logo.png): PNG derivado do SVG, com base branca para leitura nos temas claro e escuro do GitHub. O nome do arquivo identifica a nova marca e evita reutilizar a imagem antiga em cache.
- [Símbolo](../frontend/public/brand/icon.svg) e [favicon](../frontend/public/favicon.svg): geometria original sincronizada com `frontend/src/components/Brand.tsx`.
- Interface e impressão HTML usam `Brand.tsx`, com fonte WOFF2 local em `frontend/public/brand/fonts/`.
- O rodapé do PDF usa a mesma geometria, as duas cores e Inter Bold TTF incorporada. As tabelas continuam com Noto Sans, preservando conteúdo e paginação.

Preserve proporções, fundo transparente e espaço ao redor dos SVGs. Para regenerar as curvas do nome, execute `python tools/generate-brand.py` com `fonttools==4.69.1`; o script usa o Inter Bold versionado no backend. A fonte e sua licença vêm do [release oficial Inter 4.1](https://github.com/rsms/inter/releases/tag/v4.1).

## Identidade do projeto

O nome público e técnico é **EscalaEasy**: extensão `.escalaeasy`, chaves `escalaeasy-state` e `escalaeasy-recovery`, namespaces e assemblies `EscalaEasy.*`, solução `EscalaEasy.slnx` e projetos/pastas correspondentes. Não há aliases ou migração de armazenamento de uma identidade anterior; o lançamento será feito exclusivamente como EscalaEasy.

Repositório oficial: [github.com/argemon/escalaeasy](https://github.com/argemon/escalaeasy). Domínio público: [escalaeasy.tech](https://escalaeasy.tech/).

## Cores da interface

Revisão de 06/12/2026: os botões, seleções e destaques usam **verde floresta** no tema claro (`hsl(126 25% 33%)`, aproximadamente `#3F6943`) e **sálvia** no tema escuro (`hsl(88 27% 64%)`, aproximadamente `#A5BC8A`). São verdes menos saturados, com fundo claro neutro, substituindo o verde azulado anterior da interface (`hsl(164 65% 29%)` / `hsl(162 72% 48%)`).

Os tokens `--primary` em [globals.css](../frontend/src/styles/globals.css) controlam essa paleta nas duas aparências. O texto dos botões continua branco no tema claro e quase preto sobre sálvia no tema escuro. As cores oficiais da logo descritas acima e a saída aprovada do PDF permanecem preservadas; a paleta dos controles é independente da arte da marca.

## Prévia de compartilhamento

A [capa PNG](../frontend/public/brand/social-preview-v1.png) de 1200 × 630 usa a logo oficial, o slogan e uma ilustração de escala semanal. O [SVG de origem](../frontend/public/brand/social-preview.svg) reutiliza a logo e a fonte local. Para regenerar o PNG, instale Playwright no runtime local de revisão (`npm install --prefix artifacts/review-runtime --no-save playwright`) e execute `node tools/generate-social-preview.cjs`. No Windows, o script usa Edge; nos demais sistemas, instale Chromium com o CLI do Playwright.

O [HTML inicial](../frontend/index.html) declara URL canônica, Open Graph e Twitter Card com URL HTTPS absoluta da imagem, dimensões e texto alternativo. Os metadados estão disponíveis sem executar JavaScript. A imagem é estática e pública, sem dados de funcionários ou documentos. O PNG pronto é versionado e não exige renderização no build ou no servidor.

Esta mudança prepara os arquivos para publicação; a prévia externa depende do deploy. Redes podem manter prévias anteriores em cache. Após publicar, confira o link no [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/). Em futuras alterações da arte, use um novo nome de PNG e atualize os dois metadados de imagem para evitar reutilização do arquivo antigo.

Verificação local em 05/12/2026: imagem renderizada e inspecionada, lint e build aprovados, 808 testes frontend aprovados. O preview do build respondeu HTTP 200 com metadados no HTML e PNG de 1200 × 630, MIME `image/png`, para requisições com os identificadores de WhatsApp, LinkedInBot e Twitterbot. Isso verifica a entrega local dos arquivos; não comprova atualização dos caches ou renderização nas plataformas. A CI completa e a publicação permanecem pendentes antes da integração. A alteração se limita à capa, aos metadados e à sua reprodução/documentação, preservando as regras de escala e o PDF aprovado.
