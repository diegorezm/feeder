import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ListBox, ListBoxItem, type Key } from "react-aria-components";
import { ConfigService } from "@bindings/github.com/diegorezm/feeder/internal/services";
import { useKeybinds } from "@/hooks/useKeybinds";
import { applyTheme, readerStyle } from "@/lib/theme";

const views = [
  { id: "all", label: "Todos" },
  { id: "unread", label: "Não lidos" },
  { id: "starred", label: "Favoritos" },
];

const itemClass =
  "cursor-default rounded-md px-3 py-1.5 text-sm outline-none hover:bg-accent selected:bg-accent selected:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring";

export default function App() {
  const { data: settings, error } = useQuery({
    queryKey: ["settings"],
    queryFn: () => ConfigService.Get(),
  });

  const [view, setView] = useState<Key>("all");
  const [fontSize, setFontSize] = useState<number>();
  const sidebarRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (settings) applyTheme(settings.theme);
  }, [settings]);

  const readerFontSize = fontSize ?? settings?.reader.fontSize ?? 18;

  useKeybinds(settings?.keybinds, {
    "focus-sidebar": () => sidebarRef.current?.querySelector<HTMLElement>("[role=option]")?.focus(),
    "focus-list": () => listRef.current?.focus(),
    "reader-font-up": () => setFontSize(Math.min(readerFontSize + 1, 40)),
    "reader-font-down": () => setFontSize(Math.max(readerFontSize - 1, 10)),
  });

  if (error) {
    return <div className="p-6 text-sm">Erro ao carregar configuração: {String(error)}</div>;
  }

  return (
    <div className="grid h-full grid-cols-[260px_400px_1fr]">
      <aside ref={sidebarRef} className="flex flex-col gap-4 border-r border-border bg-sidebar p-3 text-sidebar-foreground">
        <span className="px-3 pt-1 text-sm font-semibold">Feeder</span>
        <ListBox
          aria-label="Visões"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[view]}
          onSelectionChange={(keys) => {
            const [key] = keys as Set<Key>;
            if (key !== undefined) setView(key);
          }}
          className="flex flex-col gap-0.5 outline-none"
        >
          {views.map((v) => (
            <ListBoxItem key={v.id} id={v.id} className={itemClass}>
              {v.label}
            </ListBoxItem>
          ))}
        </ListBox>
      </aside>

      <section ref={listRef} tabIndex={-1} className="flex items-center justify-center border-r border-border text-sm text-muted-foreground outline-none">
        Nenhum feed ainda
      </section>

      <main className="overflow-y-auto px-10 py-12">
        {settings && (
          <article className="reader mx-auto" style={readerStyle(settings.reader, readerFontSize)}>
            <h1 className="mb-4 text-[1.6em] font-bold leading-tight text-primary">Bem-vindo ao Feeder</h1>
            <p>
              O reader usa apenas o <code>reader.yaml</code>: fonte, tamanho, altura de linha e largura máxima, independente
              do tema do app. Use <kbd>ctrl+=</kbd> e <kbd>ctrl+-</kbd> para testar o tamanho da fonte.
            </p>
            <p className="mt-4 text-[0.8em] text-muted-foreground">Configuração em {settings.dir}</p>
          </article>
        )}
      </main>
    </div>
  );
}
