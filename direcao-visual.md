# Direção visual — BiribinhaFlix

## Conceito: "Sala de Cinema"

O site deixa de imitar um app de streaming azul e passa a evocar uma sessão noturna de cinema: sala escura, luz quente de projetor, títulos em serifa e molduras discretas. A hierarquia é editorial — o cartaz importa mais que o chrome da interface.

## Paleta

| Papel | Token | Valor |
|---|---|---|
| Fundo da sala | `cine-bg` | `#08080a` |
| Superfície de card | `cine-surface` | `#111113` |
| Superfície elevada | `cine-elevated` | `#17171a` |
| Linha / borda | `cine-line` | `#2a2721` |
| Texto principal | `cine-cream` | `#f3eee3` |
| Texto secundário | `cine-muted` | `#a39c8f` |
| Texto terciário | `cine-dim` | `#8b8478` |
| Latão / destaque | `cine-gold` | `#c8a35c` |
| Latão claro (hover) | `cine-gold-soft` | `#e3c98f` |
| Latão profundo | `cine-gold-deep` | `#8a6c34` |
| Rosé (doramas) | `cine-rose` | `#e0b0a3` |
| Ao vivo | `cine-live` | `#e5484d` |

Regra de uso: dourado é acento, nunca fundo de áreas grandes. Rosé só identifica doramas. Vermelho só para "ao vivo".

## Tipografia

- **Display:** Playfair Display (Google Fonts, OFL) — títulos de hero, cabeçalhos de fileira, wordmark, números de ficha.
- **Interface:** Inter (Google Fonts, OFL) — navegação, metadados, botões, sinopses.
- Rótulos pequenos usam Inter 600, caixa alta, `letter-spacing` 0.3–0.4em.
- Títulos de fileira também em caixa alta, serifa, `letter-spacing` 0.06em — leitura de cartaz de cinema.

## Composição e luz

- Hero full-bleed com altura de 88–92svh, imagem em crossfade lento e **Ken Burns** (escala 1.03 → 1.12 em 9s).
- Sobreposições: gradiente inferior até o fundo da página, gradiente lateral para legibilidade, vinheta radial e grão de filme fixo em 5,5% (`mix-blend-mode: overlay`).
- Cards de pôster com cantos quase retos (`3px`), borda de 1px quase invisível, elevação de 1px no hover e brilho quente de baixa opacidade.
- Fileiras com cabeçalho editorial: filete dourado + prefixo em caixa alta + título em serifa.
- Barra de rolagem escondida; setas de fileira só aparecem no hover (desktop).

## Movimento

- Entrada de fileiras: `cine-rise` (0.7s, 18px) — discreto, sem cascata infinita.
- Hero: troca a cada 8s, fade de 1,2s + Ken Burns no slide ativo.
- Tudo respeita `prefers-reduced-motion: reduce` (sem zoom, sem fade de entrada, sem scroll suave).

## Aplicação por tela

- **Home:** hero full-bleed 86–92svh, indicador de slide numérico `01 / 05` com traços dourados, fileiras editoriais (filete + sobretítulo + título em serifa), rodapé de créditos. Cabeçalho: wordmark serifado, navegação por categorias em caixa alta (ícones entre 768 e 1279px, rótulos a partir de 1280px), busca em linha a partir de 1024px e em linha própria abaixo disso, pílulas de categoria roláveis no celular.
- **Detalhes:** backdrop alto com gradiente para o fundo, pôster com moldura dourada de 1px, título em serifa, ficha técnica em rótulos pequenos, temporadas em botões de contorno dourado, episódios em cards escuros com hover quente.
- **Player:** modo sala (fundo preto), barra superior com wordmark e seletor de temporada/episódio em dourado; iframe mantém a área total.

## Acessibilidade e limites

- Contraste de texto principal `#f3eee3` sobre `#08080a` é alto; textos secundários usam `#a39c8f` apenas para informação de apoio.
- Foco visível herdado do navegador; botões mantêm `type="button"`.
- Fontes vêm do Google Fonts; se o CDN falhar, o fallback é Times New Roman / system-ui.
- Nenhuma mídia gerada por IA: imagens são backdrops oficiais do TMDB, carregadas em runtime.
