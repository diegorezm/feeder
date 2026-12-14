import { X } from "lucide-react";
import { Button, Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import type { Keybinds } from "@bindings/github.com/diegorezm/feeder/internal/config/models";

interface KeybindsHelpModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  keybinds: Keybinds | null | undefined;
}

interface ActionItem {
  action: string;
  label: string;
  optional?: boolean;
}

const GROUPS: { title: string; items: ActionItem[] }[] = [
  {
    title: "Painéis",
    items: [
      { action: "focus-sidebar", label: "Painel à esquerda (Leitor → Lista → Sidebar)" },
      { action: "focus-list", label: "Painel à direita (Sidebar → Lista → Leitor)" },
      { action: "open-article", label: "Abrir artigo no leitor" },
      { action: "toggle-sidebar", label: "Recolher/expandir barra lateral" },
      { action: "toggle-list", label: "Recolher/expandir lista" },
      { action: "maximize-reader", label: "Expandir leitor em tela cheia" },
    ],
  },
  {
    title: "Navegação",
    items: [
      { action: "next-article", label: "Próximo item / rolar leitor para baixo" },
      { action: "prev-article", label: "Item anterior / rolar leitor para cima" },
      { action: "next-feed", label: "Próximo feed/categoria" },
      { action: "prev-feed", label: "Feed/categoria anterior" },
      { action: "search", label: "Buscar artigos" },
      { action: "go-top", label: "Ir para o topo", optional: true },
      { action: "go-bottom", label: "Ir para o final", optional: true },
      { action: "go-all", label: "Ver todos os artigos", optional: true },
      { action: "go-unread", label: "Filtrar não lidos", optional: true },
      { action: "go-starred", label: "Filtrar favoritos", optional: true },
    ],
  },
  {
    title: "Artigos",
    items: [
      { action: "open-in-browser", label: "Abrir no navegador" },
      { action: "toggle-read", label: "Alternar lido / não lido" },
      { action: "toggle-star", label: "Alternar favorito" },
      { action: "mark-all-read", label: "Marcar todos como lidos" },
      { action: "fetch-full-content", label: "Carregar artigo completo", optional: true },
    ],
  },
  {
    title: "Leitor",
    items: [
      { action: "scroll-down", label: "Rolar página para baixo" },
      { action: "scroll-up", label: "Rolar página para cima" },
      { action: "scroll-half-down", label: "Rolar meia página para baixo", optional: true },
      { action: "scroll-half-up", label: "Rolar meia página para cima", optional: true },
      { action: "reader-font-up", label: "Aumentar fonte" },
      { action: "reader-font-down", label: "Diminuir fonte" },
    ],
  },
  {
    title: "App",
    items: [
      { action: "command-palette", label: "Paleta de comandos", optional: true },
      { action: "refresh", label: "Atualizar feeds" },
      { action: "settings", label: "Abrir configurações" },
      { action: "add-feed", label: "Adicionar feed", optional: true },
      { action: "help", label: "Mostrar atalhos", optional: true },
    ],
  },
];

function KeyCombo({ combo }: { combo: string }) {
  const parts = combo.split(" ").filter(Boolean);
  return (
    <span className="inline-flex items-center gap-1">
      {parts.map((part, i) => (
        <kbd
          key={i}
          className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] leading-none text-foreground"
        >
          {part}
        </kbd>
      ))}
    </span>
  );
}

export function KeybindsHelpModal({ isOpen, onOpenChange, keybinds }: KeybindsHelpModalProps) {
  const map = keybinds ?? {};

  return (
    <ModalOverlay
      isDismissable
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <Modal className="w-full max-w-2xl rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl outline-none">
        <Dialog className="flex max-h-[85vh] flex-col outline-none">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <Heading slot="title" className="text-base font-semibold">
              Atalhos de teclado
            </Heading>
            <Button
              aria-label="Fechar"
              onPress={() => onOpenChange(false)}
              className="grid size-7 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" />
            </Button>
          </div>

          <div className="grid gap-6 overflow-y-auto p-5 sm:grid-cols-2">
            {GROUPS.map((group) => {
              const items = group.items.filter((item) => !item.optional || map[item.action]?.length);
              return (
                <section key={group.title} className="flex flex-col gap-2">
                  <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    {group.title}
                  </h3>
                  <div className="flex flex-col gap-1.5">
                    {items.map(({ action, label }) => {
                      const keys = map[action] ?? [];
                      return (
                        <div key={action} className="flex items-center justify-between gap-3 py-0.5 text-sm">
                          <span className="text-foreground/90">{label}</span>
                          {keys.length > 0 ? (
                            <span className="flex shrink-0 flex-wrap justify-end gap-1">
                              {keys.map((k) => (
                                <KeyCombo key={k} combo={k} />
                              ))}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
