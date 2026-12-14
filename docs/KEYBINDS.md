# Keybinds

Todas as keybinds padrão do Feeder são definidas em [`internal/config/defaults.go`](../internal/config/defaults.go) e podem ser personalizadas em `~/.config/feeder/keybinds.yaml` (ou `$FEEDER_CONFIG_DIR/keybinds.yaml`) ou pelo painel de Configurações (`ctrl+,`).

## Painéis e layout

| Ação | Padrão | Descrição |
| --- | --- | --- |
| `focus-sidebar` | `h` | Move o foco um painel à esquerda (`Leitor → Lista → Sidebar`, expandindo se recolhido) |
| `focus-list` | `l` | Move o foco um painel à direita (`Sidebar → Lista → Leitor`, expandindo se recolhido) |
| `open-article` | `enter`, `o` | Seleciona o artigo focado na lista e foca o leitor |
| `toggle-sidebar` | `ctrl+b` | Recolhe ou expande a barra lateral |
| `toggle-list` | `ctrl+l` | Recolhe ou expande a lista de artigos |
| `maximize-reader` | `f` | Expande o leitor em tela cheia ou restaura os painéis |

## Navegação

| Ação | Padrão | Descrição |
| --- | --- | --- |
| `next-article` | `j` | No leitor: rola para baixo · Na lista: próximo artigo · Na sidebar: próximo feed |
| `prev-article` | `k` | No leitor: rola para cima · Na lista: artigo anterior · Na sidebar: feed anterior |
| `go-top` | `g g` | No leitor: topo do artigo · Na lista: primeiro artigo |
| `go-bottom` | `shift+g` | No leitor: final do artigo · Na lista: último artigo |
| `go-all` | `g a` | Filtro: todos os artigos |
| `go-unread` | `g u` | Filtro: apenas não lidos |
| `go-starred` | `g s` | Filtro: apenas favoritos |
| `next-feed` | `shift+j` | Avança para a próxima visão/categoria/feed na barra lateral |
| `prev-feed` | `shift+k` | Volta para a visão/categoria/feed anterior na barra lateral |
| `search` | `/` | Expande a lista (se recolhida) e foca o campo de busca |

## Artigos

| Ação | Padrão | Descrição |
| --- | --- | --- |
| `open-in-browser` | `v` | Abre o artigo atual no navegador externo |
| `toggle-read` | `m` | Alterna o estado lido / não lido do artigo selecionado |
| `toggle-star` | `s` | Alterna favorito no artigo selecionado |
| `mark-all-read` | `shift+a` | Marca todos os artigos visíveis na lista como lidos |
| `fetch-full-content` | `c` | Carrega/alterna o texto completo do artigo (readability) |

## Leitor

| Ação | Padrão | Descrição |
| --- | --- | --- |
| `scroll-down` | `space` | Rola o leitor para baixo (~85% da altura) |
| `scroll-up` | `shift+space` | Rola o leitor para cima (~85% da altura) |
| `scroll-half-down` | `ctrl+d` | Rola meia página para baixo no leitor |
| `scroll-half-up` | `ctrl+u` | Rola meia página para cima no leitor |
| `reader-font-up` | `ctrl+=` | Aumenta o tamanho da fonte do leitor (`+1px`, máx. `40px`, salva no `reader.yaml`) |
| `reader-font-down` | `ctrl+-` | Diminui o tamanho da fonte do leitor (`-1px`, mín. `10px`, salva no `reader.yaml`) |

## App

| Ação | Padrão | Descrição |
| --- | --- | --- |
| `command-palette` | `ctrl+k` | Abre a paleta de comandos (ações, temas, categorias e feeds) |
| `refresh` | `r` | Atualiza todos os feeds |
| `add-feed` | `a` | Abre o modal para adicionar feed ou importar/exportar OPML |
| `settings` | `ctrl+,` | Abre o painel de configurações |
| `help` | `?` | Abre o modal de ajuda com todos os atalhos ativos |

## Atalhos nativos (componentes e divisórias)

- **`↑` / `↓`**: navega nos itens da barra lateral e da lista de artigos quando focados.
- **`←` / `→`** na barra lateral: recolhe ou expande categorias da árvore de inscrições.
- **`Enter`** na barra lateral: seleciona a visão/categoria/feed focado.
- **`Esc`** no leitor: devolve o foco para a lista de artigos.
- **`Esc`** na busca (`/`): limpa a busca; com o campo vazio, tira o foco.
- **`Tab` / `Shift+Tab`**: move o foco entre controles e divisórias entre painéis.
- **`←` / `→`** com foco em uma divisória: redimensiona os painéis adjacentes.

## Personalização (`keybinds.yaml`)

Cada chave sobrescreve apenas aquela ação; as demais continuam usando o padrão. Uma lista vazia (`[]`) desativa a ação. Alterações salvas no disco recarregam automaticamente no app.

```yaml
# ~/.config/feeder/keybinds.yaml
next-article: [j, arrowdown]
prev-article: [k, arrowup]
go-top: ["g g"]
maximize-reader: [z, f]
mark-all-read: [] # desativada
```

### Formato das teclas

- Tudo em minúsculas, modificadores na ordem `ctrl`, `alt`, `meta`, `shift` unidos por `+` (ex.: `ctrl+b`, `shift+j`, `ctrl+shift+r`).
- Sequências de 2 teclas são separadas por espaço (ex.: `"g g"`, `"g u"`), com janela de `700ms`.
- Espaço é `space` (ex.: `space`, `shift+space`).
- Símbolos imprimíveis dispensam `shift+` (use `/`, `?`, `=`, `-`).

### Onde as keybinds globais são ignoradas

- Dentro de campos de texto (`input`, `textarea`, `select` e `contenteditable`).
- Dentro de popovers/diálogos abertos (`[role=dialog]`, como Configurações, Ajuda e Adicionar Feed).
- `enter` e `space` quando o foco está em um botão (mantêm o acionamento nativo do botão).
- `enter` quando o foco está na barra lateral.
