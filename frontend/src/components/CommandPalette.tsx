import { Search } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog, Input, Modal, ModalOverlay } from "react-aria-components";
import { cn } from "@/lib/utils";

export interface CommandItem {
  id: string;
  group: string;
  label: string;
  keywords?: string;
  shortcut?: string;
  icon?: ReactNode;
  onRun: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  commands: CommandItem[];
}

export function CommandPalette({ isOpen, onOpenChange, commands }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? commands.filter((c) => `${c.group} ${c.label} ${c.keywords ?? ""}`.toLowerCase().includes(q))
    : commands;

  const clampedIdx = filtered.length === 0 ? -1 : Math.min(activeIdx, filtered.length - 1);

  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    setActiveIdx(0);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [isOpen]);

  useEffect(() => {
    if (clampedIdx < 0) return;
    listRef.current?.querySelector(`[data-cmd-idx="${clampedIdx}"]`)?.scrollIntoView({ block: "nearest" });
  }, [clampedIdx]);

  const run = (cmd: CommandItem | undefined) => {
    if (!cmd) return;
    onOpenChange(false);
    cmd.onRun();
  };

  // Preserve visual grouping while keeping a single flat index for arrow keys.
  const groups: { name: string; entries: { cmd: CommandItem; idx: number }[] }[] = [];
  filtered.forEach((cmd, idx) => {
    const last = groups[groups.length - 1];
    if (last && last.name === cmd.group) last.entries.push({ cmd, idx });
    else groups.push({ name: cmd.group, entries: [{ cmd, idx }] });
  });

  return (
    <ModalOverlay
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[14vh]"
    >
      <Modal className="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl outline-none">
        <Dialog aria-label="Paleta de comandos" className="flex flex-col outline-none">
          <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-2.5">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <Input
              ref={inputRef}
              aria-label="Filtrar comandos"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIdx(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || (e.ctrlKey && e.key.toLowerCase() === "n")) {
                  e.preventDefault();
                  if (filtered.length > 0) setActiveIdx((i) => (i + 1) % filtered.length);
                } else if (e.key === "ArrowUp" || (e.ctrlKey && e.key.toLowerCase() === "p")) {
                  e.preventDefault();
                  if (filtered.length > 0) setActiveIdx((i) => (i - 1 + filtered.length) % filtered.length);
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  run(filtered[clampedIdx]);
                }
              }}
              placeholder="Digite um comando, tema ou feed..."
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              Esc
            </kbd>
          </div>

          <div ref={listRef} className="max-h-80 overflow-y-auto p-1.5">
            {groups.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">Nenhum comando encontrado.</div>
            ) : (
              groups.map((g) => (
                <div key={g.name} className="mb-1.5 last:mb-0">
                  <div className="px-2.5 py-1 text-[11px] font-medium text-muted-foreground">{g.name}</div>
                  {g.entries.map(({ cmd, idx }) => {
                    const active = idx === clampedIdx;
                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        data-cmd-idx={idx}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => run(cmd)}
                        className={cn(
                          "flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-sm outline-none",
                          active ? "bg-accent text-accent-foreground" : "text-foreground/90",
                        )}
                      >
                        <span className="grid size-4 shrink-0 place-items-center text-muted-foreground">{cmd.icon}</span>
                        <span className="min-w-0 flex-1 truncate">{cmd.label}</span>
                        {cmd.shortcut && (
                          <kbd className="shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                            {cmd.shortcut}
                          </kbd>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
