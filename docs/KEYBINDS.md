# Keybinds

Todas as keybinds padrão do Feeder são definidas em [`internal/config/defaults.go`](../internal/config/defaults.go) e podem ser personalizadas em `~/.config/feeder/keybinds.yaml` (ou `$FEEDER_CONFIG_DIR/keybinds.yaml`).

## Painéis e layout

| Ação | Padrão | Descrição |
| --- | --- | --- |
| `focus-sidebar` | `h` | Foca a barra lateral (expande automaticamente se estiver recolhida) |
| `focus-list` | `l` | Foca a lista de artigos (expande automaticamente se estiver recolhida) |
| `open-article` | `enter`, `o` | Foca o painel do leitor |
| `toggle-sidebar` | `ctrl+b` | Recolhe ou expande a barra lateral |
| `toggle-list` | `ctrl+l` | Recolhe ou expande a lista de artigos |
| `maximize-reader` | `f` | Expande o leitor em tela cheia ou restaura os painéis |

## Navegação

| Ação | Padrão | Descrição |
| --- | --- | --- |
| `next-article` | `j` | Seleciona o próximo artigo da lista |
| `prev-article` | `k` | Seleciona o artigo anterior da lista |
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

## Leitor

| Ação | Padrão | Descrição |
| --- | --- | --- |
| `scroll-down` | `space` | Rola o leitor para baixo (~85% da altura) |
| `scroll-up` | `shift+space` | Rola o leitor para cima (~85% da altura) |
| `reader-font-up` | `ctrl+=` | Aumenta o tamanho da fonte do leitor (`+1px`, máx. `40px`) |
| `reader-font-down` | `ctrl+-` | Diminui o tamanho da fonte do leitor (`-1px`, mín. `10px`) |

## App (planejadas)

Já existem em `defaults.go` e podem ser configuradas no YAML, mas ainda aguardam backend/tela correspondente:

| Ação | Padrão | Descrição |
| --- | --- | --- |
| `refresh` | `r` | Atualizar feeds |
| `settings` | `ctrl+,` | Abrir painel de configurações |

## Atalhos nativos (componentes e divisórias)

Além das ações globais acima, os componentes do React Aria e os painéis mantêm navegação padrão por teclado:

- **`↑` / `↓`**: navega nos itens da barra lateral e da lista de artigos quando focados.
- **`←` / `→`** na barra lateral: recolhe ou expande categorias da árvore de inscrições.
- **`Tab` / `Shift+Tab`**: move o foco entre controles e divisórias entre painéis.
- **`←` / `→`** com foco em uma divisória: redimensiona os painéis adjacentes.
- **`Esc`** no leitor: devolve o foco para a lista de artigos.
- **`Esc`** na busca (`/`): limpa a busca; com o campo vazio, tira o foco.
- **`Enter`** na barra lateral: seleciona a visão/categoria/feed focado.

## Personalização (`keybinds.yaml`)

Cada chave sobrescreve apenas aquela ação; as demais continuam usando o padrão. Uma lista vazia (`[]`) desativa a ação.

```yaml
# ~/.config/feeder/keybinds.yaml
next-article: [j, arrowdown]
prev-article: [k, arrowup]
maximize-reader: [z, f]
mark-all-read: [] # desativada
```

### Formato das teclas

- Tudo em minúsculas, modificadores na ordem `ctrl`, `alt`, `meta`, `shift` unidos por `+` (ex.: `ctrl+b`, `shift+j`, `ctrl+shift+r`).
- Espaço é `space` (ex.: `space`, `shift+space`).
- Símbolos imprimíveis dispensam `shift+` (use `/`, `=`, `-`).
- Por enquanto são suportadas apenas teclas simples/combinações com modificadores (sequências como `g g` ainda não).

### Onde as keybinds globais são ignoradas

- Dentro de campos de texto (`input`, `textarea`, `select` e `contenteditable`).
- Dentro de popovers/diálogos abertos (`[role=dialog]`, como o menu de aparência do leitor).
- `enter` e `space` quando o foco está em um botão (mantêm o acionamento nativo do botão).
