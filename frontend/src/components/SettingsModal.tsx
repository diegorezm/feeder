import {
  BookOpen,
  Download,
  Keyboard,
  Loader2,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  Rss,
  Search,
  SlidersHorizontal,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Dialog, Heading, Input, Modal, ModalOverlay, ToggleButton, ToggleButtonGroup } from "react-aria-components";
import type { App, Keybinds, Reader, Settings } from "@bindings/github.com/diegorezm/feeder/internal/config/models";
import { eventToKey } from "@/hooks/useKeybinds";
import { fontPresets } from "@/lib/reader";
import { readerThemePresets, resolveReaderColors } from "@/lib/readerThemes";
import { cn } from "@/lib/utils";

export interface SettingsModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  settings: Settings;
  themes: string[];
  defaultKeybinds: Keybinds;
  feedsCount: number;
  categoriesCount: number;
  onSaveApp: (app: App) => void | Promise<void>;
  onSaveReader: (reader: Reader) => void | Promise<void>;
  onSaveKeybinds: (keybinds: NonNullable<Keybinds>) => void | Promise<void>;
  onOpenAddFeed: () => void;
  onImportOPML: (xml: string) => Promise<{ added: number; skipped: number }>;
  onExportOPML: () => Promise<string>;
}

type SectionId = "general" | "appearance" | "reader" | "keybinds" | "feeds";

const NAV_ITEMS: { id: SectionId; label: string; icon: typeof SlidersHorizontal; group?: string }[] = [
  { id: "general", label: "Geral", icon: SlidersHorizontal },
  { id: "appearance", label: "Aparência", icon: Palette },
  { id: "reader", label: "Leitor", icon: BookOpen },
  { id: "keybinds", label: "Atalhos", icon: Keyboard },
  { id: "feeds", label: "Feeds & OPML", icon: Rss, group: "Dados" },
];

const ACTION_GROUPS: { title: string; items: [string, string][] }[] = [
  {
    title: "Painéis e layout",
    items: [
      ["focus-sidebar", "Painel à esquerda"],
      ["focus-list", "Painel à direita"],
      ["open-article", "Abrir artigo no leitor"],
      ["toggle-sidebar", "Mostrar/ocultar barra lateral"],
      ["toggle-list", "Mostrar/ocultar lista"],
      ["maximize-reader", "Expandir leitor em tela cheia"],
    ],
  },
  {
    title: "Navegação",
    items: [
      ["next-article", "Próximo artigo"],
      ["prev-article", "Artigo anterior"],
      ["go-top", "Ir para o topo"],
      ["go-bottom", "Ir para o final"],
      ["go-all", "Filtrar: todos"],
      ["go-unread", "Filtrar: não lidos"],
      ["go-starred", "Filtrar: favoritos"],
      ["next-feed", "Próximo feed/categoria"],
      ["prev-feed", "Feed/categoria anterior"],
      ["search", "Buscar artigos"],
    ],
  },
  {
    title: "Artigos e leitor",
    items: [
      ["open-in-browser", "Abrir no navegador"],
      ["toggle-read", "Alternar lido / não lido"],
      ["toggle-star", "Alternar favorito"],
      ["mark-all-read", "Marcar todos como lidos"],
      ["fetch-full-content", "Carregar artigo completo"],
      ["scroll-down", "Rolar página para baixo"],
      ["scroll-up", "Rolar página para cima"],
      ["scroll-half-down", "Rolar meia página para baixo"],
      ["scroll-half-up", "Rolar meia página para cima"],
      ["reader-font-up", "Aumentar fonte do leitor"],
      ["reader-font-down", "Diminuir fonte do leitor"],
    ],
  },
  {
    title: "Aplicativo",
    items: [
      ["command-palette", "Paleta de comandos"],
      ["refresh", "Atualizar feeds"],
      ["add-feed", "Adicionar feed / OPML"],
      ["settings", "Abrir configurações"],
      ["help", "Mostrar ajuda de atalhos"],
    ],
  },
];

const DEFAULT_READER: Reader = {
  fontFamily: "Georgia, 'Noto Serif', serif",
  fontSize: 18,
  lineHeight: 1.7,
  maxWidth: 70,
  autoFullContent: true,
  theme: "app",
  colors: {},
};

const MODIFIER_KEYS = new Set(["Control", "Shift", "Alt", "Meta"]);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const controlBtn =
  "inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card/50">
        {children}
      </div>
    </section>
  );
}

function SettingRow({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-foreground">{title}</div>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Stepper({ value, onDec, onInc, label }: { value: string; onDec: () => void; onInc: () => void; label: string }) {
  const btn =
    "grid size-7 place-items-center rounded-md border border-border bg-background outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <div className="flex items-center gap-2">
      <Button aria-label={`Diminuir ${label}`} onPress={onDec} className={btn}>
        <Minus className="size-3.5" />
      </Button>
      <span className="w-14 text-center text-sm tabular-nums">{value}</span>
      <Button aria-label={`Aumentar ${label}`} onPress={onInc} className={btn}>
        <Plus className="size-3.5" />
      </Button>
    </div>
  );
}

export function SettingsModal({
  isOpen,
  onOpenChange,
  settings,
  themes,
  defaultKeybinds,
  feedsCount,
  categoriesCount,
  onSaveApp,
  onSaveReader,
  onSaveKeybinds,
  onOpenAddFeed,
  onImportOPML,
  onExportOPML,
}: SettingsModalProps) {
  const [section, setSection] = useState<SectionId>("general");
  const [query, setQuery] = useState("");
  const [refreshInput, setRefreshInput] = useState(String(settings.app.refreshMinutes));
  const [fontInput, setFontInput] = useState(settings.reader.fontFamily);
  const [recordingAction, setRecordingAction] = useState<string | null>(null);
  const [opmlBusy, setOpmlBusy] = useState<"import" | "export" | null>(null);
  const [opmlMsg, setOpmlMsg] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setRefreshInput(String(settings.app.refreshMinutes));
  }, [settings.app.refreshMinutes]);

  useEffect(() => {
    setFontInput(settings.reader.fontFamily);
  }, [settings.reader.fontFamily]);

  const commitRefresh = () => {
    const parsed = Number.parseInt(refreshInput, 10);
    const next = Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
    setRefreshInput(String(next));
    if (next !== settings.app.refreshMinutes) {
      void onSaveApp({ theme: settings.app.theme, refreshMinutes: next });
    }
  };

  const commitFont = () => {
    const trimmed = fontInput.trim();
    if (trimmed && trimmed !== settings.reader.fontFamily) {
      void onSaveReader({ ...settings.reader, fontFamily: trimmed });
    } else {
      setFontInput(settings.reader.fontFamily);
    }
  };

  const updateReader = (patch: Partial<Reader>) => void onSaveReader({ ...settings.reader, ...patch });

  const currentKeybinds = settings.keybinds ?? {};
  const defaultsMap = defaultKeybinds ?? {};

  const saveActionKeys = (action: string, keys: string[]) => {
    const next: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(currentKeybinds)) {
      if (v) next[k] = v;
    }
    next[action] = keys;
    void onSaveKeybinds(next);
  };

  const restoreSectionDefaults = () => {
    if (section === "general") {
      void onSaveApp({ theme: settings.app.theme, refreshMinutes: 15 });
    } else if (section === "appearance") {
      void onSaveApp({ theme: "dark", refreshMinutes: settings.app.refreshMinutes });
    } else if (section === "reader") {
      void onSaveReader({ ...DEFAULT_READER });
    } else if (section === "keybinds") {
      const next: Record<string, string[]> = {};
      for (const [k, v] of Object.entries(defaultsMap)) {
        if (v) next[k] = [...v];
      }
      setRecordingAction(null);
      void onSaveKeybinds(next);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setOpmlBusy("import");
    setOpmlMsg(null);
    try {
      const { added, skipped } = await onImportOPML(await file.text());
      setOpmlMsg(skipped > 0 ? `${added} importado(s), ${skipped} já existente(s).` : `${added} feed(s) importado(s).`);
    } catch (err) {
      setOpmlMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setOpmlBusy(null);
    }
  };

  const handleExportOPML = async () => {
    setOpmlBusy("export");
    setOpmlMsg(null);
    try {
      const xml = await onExportOPML();
      const blob = new Blob([xml], { type: "text/xml;charset=utf-8" });
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = "feeder-subscriptions.opml";
      a.click();
      URL.revokeObjectURL(href);
      setOpmlMsg("Arquivo OPML exportado.");
    } catch (err) {
      setOpmlMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setOpmlBusy(null);
    }
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === section)!;
  const q = query.trim().toLowerCase();
  const matches = (text: string) => !q || text.toLowerCase().includes(q);

  const fontPresetId = fontPresets.find((f) => f.value === settings.reader.fontFamily)?.id;
  const activeReaderTheme = readerThemePresets.some((t) => t.id === settings.reader.theme)
    ? settings.reader.theme
    : "app";
  const previewColors = resolveReaderColors(settings.theme.colors, settings.reader);

  const showGeneral = q ? matches("geral atualização automática sync intervalo diretório yaml config") : section === "general";
  const showAppearance = q ? matches("aparência tema aplicativo escuro claro yaml themes") : section === "appearance";
  const showReader = q
    ? matches("leitor tema sépia fonte serifa mono tamanho altura linha largura preview")
    : section === "reader";
  const showFeeds = q ? matches("feeds opml newsboat importar exportar categorias inscrições") : section === "feeds";

  const filteredKeybindGroups = ACTION_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter(([action, label]) => {
      if (!q) return true;
      const keys = (currentKeybinds[action] ?? []).join(" ");
      return matches(`${g.title} ${action} ${label} ${keys} atalhos keybinds`);
    }),
  })).filter((g) => g.items.length > 0);
  const showKeybinds = q ? filteredKeybindGroups.length > 0 : section === "keybinds";

  return (
    <ModalOverlay
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          setRecordingAction(null);
          setQuery("");
          setOpmlMsg(null);
        }
        onOpenChange(open);
      }}
      isDismissable
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <Modal
        className="flex h-[min(740px,calc(100vh-2rem))] w-[min(1040px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border bg-background text-foreground shadow-2xl outline-none"
      >
        <Dialog aria-label="Configurações" className="flex min-h-0 flex-1 outline-none">
          {({ close }) => (
            <div
              className="flex min-h-0 flex-1"
              onKeyDown={(e) => {
                if (e.key === "/" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
                  e.preventDefault();
                  searchRef.current?.focus();
                }
              }}
            >
              {/* Left navigation sidebar */}
              <aside className="flex w-56 shrink-0 flex-col border-r border-border bg-sidebar p-3 text-sidebar-foreground">
                <div className="relative mb-3 flex items-center">
                  <Search className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" />
                  <Input
                    ref={searchRef}
                    aria-label="Buscar configurações"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape" && query) {
                        e.stopPropagation();
                        setQuery("");
                      }
                    }}
                    placeholder="Buscar"
                    className="h-8 w-full rounded-md border border-border bg-background pr-7 pl-8 text-xs outline-none placeholder:text-muted-foreground focus:border-ring"
                  />
                  {query ? (
                    <button
                      type="button"
                      aria-label="Limpar busca"
                      onClick={() => setQuery("")}
                      className="absolute right-1.5 grid size-5 place-items-center rounded text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3" />
                    </button>
                  ) : (
                    <kbd className="pointer-events-none absolute right-2 rounded border border-border bg-muted px-1 font-mono text-[10px] text-muted-foreground">
                      /
                    </kbd>
                  )}
                </div>

                <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = !q && section === item.id;
                    return (
                      <div key={item.id}>
                        {item.group && (
                          <div className="mt-4 mb-1 px-2.5 text-[11px] font-medium text-muted-foreground">{item.group}</div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setQuery("");
                            setSection(item.id);
                          }}
                          className={cn(
                            "flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                            active
                              ? "bg-accent font-medium text-accent-foreground"
                              : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                          )}
                        >
                          <Icon className="size-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      </div>
                    );
                  })}
                </nav>
              </aside>

              {/* Right content column */}
              <div className="flex min-w-0 flex-1 flex-col">
                <header className="flex h-12 shrink-0 items-center justify-between border-b border-border px-6">
                  <div className="flex items-center gap-2 text-sm">
                    <Heading slot="title" className="text-muted-foreground">
                      Configurações
                    </Heading>
                    <span className="text-muted-foreground/60">/</span>
                    <span className="font-medium text-foreground">
                      {q ? `Busca: "${query}"` : activeNav.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {!q && section !== "feeds" && (
                      <Button
                        onPress={restoreSectionDefaults}
                        className="inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <RotateCcw className="size-3.5" />
                        Restaurar padrões
                      </Button>
                    )}
                    <Button
                      aria-label="Fechar configurações"
                      onPress={close}
                      className="grid size-7 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <X className="size-4" />
                    </Button>
                  </div>
                </header>

                <div className="min-h-0 flex-1 overflow-y-auto px-8 py-6">
                  <div className="mx-auto flex max-w-2xl flex-col gap-6">
                    {showGeneral && (
                      <>
                        <Section title="Sincronização">
                          <SettingRow
                            title="Atualização automática"
                            description="Intervalo em minutos para buscar novos artigos em segundo plano. Use 0 para atualizar apenas manualmente."
                          >
                            <div className="flex items-center gap-2">
                              <Input
                                aria-label="Atualização automática em minutos"
                                type="number"
                                min={0}
                                value={refreshInput}
                                onChange={(e) => setRefreshInput(e.target.value)}
                                onBlur={commitRefresh}
                                onKeyDown={(e) => e.key === "Enter" && commitRefresh()}
                                className="h-8 w-20 rounded-md border border-border bg-background px-2.5 text-right text-sm tabular-nums outline-none focus:border-ring"
                              />
                              <span className="text-xs text-muted-foreground">min</span>
                            </div>
                          </SettingRow>
                        </Section>

                        <Section title="Arquivos YAML">
                          <SettingRow
                            title="Diretório de configuração"
                            description="Edições externas em config.yaml, reader.yaml, keybinds.yaml e themes/*.yaml recarregam automaticamente."
                          >
                            <code className="select-all rounded-md border border-border bg-background px-2.5 py-1 font-mono text-xs text-muted-foreground">
                              {settings.dir}
                            </code>
                          </SettingRow>
                        </Section>
                      </>
                    )}

                    {showAppearance && (
                      <Section title="Tema do aplicativo">
                        <SettingRow
                          title="Tema ativo"
                          description="Escolha um tema embutido ou qualquer arquivo adicionado em themes/<nome>.yaml."
                        >
                          <select
                            aria-label="Tema do aplicativo"
                            value={settings.app.theme}
                            onChange={(e) => void onSaveApp({ theme: e.target.value, refreshMinutes: settings.app.refreshMinutes })}
                            className="h-8 min-w-36 rounded-md border border-border bg-background px-2.5 text-sm capitalize outline-none focus:border-ring"
                          >
                            {themes.map((name) => (
                              <option key={name} value={name}>
                                {name}
                              </option>
                            ))}
                          </select>
                        </SettingRow>
                        <SettingRow
                          title="Paleta em uso"
                          description="As cores do tema viram variáveis CSS em todo o aplicativo (exceto quando o leitor usa tema próprio)."
                        >
                          <div className="flex items-center gap-1.5">
                            {["background", "sidebar", "card", "primary", "foreground"].map((k) => {
                              const color = settings.theme.colors?.[k];
                              if (!color) return null;
                              return (
                                <span
                                  key={k}
                                  title={`${k}: ${color}`}
                                  className="size-5 rounded-full border border-border"
                                  style={{ background: color }}
                                />
                              );
                            })}
                          </div>
                        </SettingRow>
                      </Section>
                    )}

                    {showReader && (
                      <>
                        <Section title="Comportamento">
                          <SettingRow
                            title="Carregar artigo completo automaticamente"
                            description="Extrai e exibe o texto completo da página ao abrir um artigo (usa o conteúdo do RSS se falhar)."
                          >
                            <button
                              type="button"
                              role="switch"
                              aria-checked={settings.reader.autoFullContent}
                              aria-label="Carregar artigo completo automaticamente"
                              onClick={() => updateReader({ autoFullContent: !settings.reader.autoFullContent })}
                              className={cn(
                                "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                settings.reader.autoFullContent ? "bg-primary" : "bg-muted",
                              )}
                            >
                              <span
                                className={cn(
                                  "block size-3.5 rounded-full bg-background shadow transition-transform",
                                  settings.reader.autoFullContent ? "translate-x-4" : "translate-x-0.5",
                                )}
                              />
                            </button>
                          </SettingRow>
                        </Section>

                        <Section title="Tema independente do leitor">
                          <SettingRow
                            title="Esquema de cores"
                            description="Define as cores apenas da área de leitura, independente do tema do aplicativo."
                          >
                            <ToggleButtonGroup
                              aria-label="Tema do leitor"
                              selectionMode="single"
                              disallowEmptySelection
                              selectedKeys={[activeReaderTheme]}
                              onSelectionChange={(keys) => {
                                const [theme] = keys as Set<string>;
                                if (theme && theme !== settings.reader.theme) updateReader({ theme });
                              }}
                              className="flex flex-wrap gap-1.5"
                            >
                              {readerThemePresets.map((t) => (
                                <ToggleButton
                                  key={t.id}
                                  id={t.id}
                                  className="flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs outline-none hover:bg-accent selected:border-ring selected:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  <span
                                    aria-hidden
                                    className="size-3 rounded-full border border-border"
                                    style={
                                      t.colors
                                        ? { background: t.colors.background }
                                        : { background: "linear-gradient(135deg, var(--background) 50%, var(--primary) 50%)" }
                                    }
                                  />
                                  {t.label}
                                </ToggleButton>
                              ))}
                            </ToggleButtonGroup>
                          </SettingRow>
                        </Section>

                        <Section title="Tipografia">
                          <SettingRow title="Família de fonte" description="Predefinições rápidas ou qualquer fonte instalada no sistema.">
                            <div className="flex flex-col items-end gap-2">
                              <ToggleButtonGroup
                                aria-label="Predefinição de fonte"
                                selectionMode="single"
                                disallowEmptySelection
                                selectedKeys={fontPresetId ? [fontPresetId] : []}
                                onSelectionChange={(keys) => {
                                  const [id] = keys as Set<string>;
                                  const preset = fontPresets.find((f) => f.id === id);
                                  if (preset) updateReader({ fontFamily: preset.value });
                                }}
                                className="flex gap-1.5"
                              >
                                {fontPresets.map((f) => (
                                  <ToggleButton
                                    key={f.id}
                                    id={f.id}
                                    style={{ fontFamily: f.value }}
                                    className="h-8 rounded-md border border-border bg-background px-3 text-xs outline-none hover:bg-accent selected:border-ring selected:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    {f.label}
                                  </ToggleButton>
                                ))}
                              </ToggleButtonGroup>
                              <Input
                                aria-label="Fonte personalizada"
                                value={fontInput}
                                onChange={(e) => setFontInput(e.target.value)}
                                onBlur={commitFont}
                                onKeyDown={(e) => e.key === "Enter" && commitFont()}
                                placeholder="Ex: Literata, Georgia, serif"
                                className="h-8 w-64 rounded-md border border-border bg-background px-2.5 font-mono text-xs outline-none focus:border-ring"
                              />
                            </div>
                          </SettingRow>

                          <SettingRow title="Tamanho da fonte" description="Também ajustável durante a leitura com ctrl+= e ctrl+-.">
                            <Stepper
                              label="Tamanho da fonte"
                              value={`${settings.reader.fontSize}px`}
                              onDec={() => updateReader({ fontSize: clamp(settings.reader.fontSize - 1, 10, 40) })}
                              onInc={() => updateReader({ fontSize: clamp(settings.reader.fontSize + 1, 10, 40) })}
                            />
                          </SettingRow>

                          <SettingRow title="Altura da linha" description="Espaçamento vertical entre linhas do parágrafo.">
                            <Stepper
                              label="Altura da linha"
                              value={settings.reader.lineHeight.toFixed(1)}
                              onDec={() => updateReader({ lineHeight: clamp(+(settings.reader.lineHeight - 0.1).toFixed(1), 1, 3) })}
                              onInc={() => updateReader({ lineHeight: clamp(+(settings.reader.lineHeight + 0.1).toFixed(1), 1, 3) })}
                            />
                          </SettingRow>

                          <SettingRow title="Largura máxima" description="Largura da coluna de leitura medida em caracteres (ch).">
                            <Stepper
                              label="Largura máxima"
                              value={`${settings.reader.maxWidth}ch`}
                              onDec={() => updateReader({ maxWidth: clamp(settings.reader.maxWidth - 5, 40, 140) })}
                              onInc={() => updateReader({ maxWidth: clamp(settings.reader.maxWidth + 5, 40, 140) })}
                            />
                          </SettingRow>
                        </Section>

                        {/* Live reader preview */}
                        <section className="flex flex-col gap-2.5">
                          <h3 className="text-sm font-medium text-foreground">Prévia ao vivo</h3>
                          <div
                            className="overflow-hidden rounded-xl border p-6"
                            style={{
                              background: previewColors.background,
                              color: previewColors.foreground,
                              borderColor: previewColors.border,
                              fontFamily: settings.reader.fontFamily,
                              fontSize: `${settings.reader.fontSize}px`,
                              lineHeight: settings.reader.lineHeight,
                            }}
                          >
                            <div className="mx-auto" style={{ maxWidth: `${settings.reader.maxWidth}ch` }}>
                              <div className="mb-1 text-[0.75em]" style={{ color: previewColors.muted }}>
                                Pesquisa FAPESP · Hoje
                              </div>
                              <div className="mb-2 text-[1.25em] font-bold leading-snug" style={{ color: previewColors.accent }}>
                                Exemplo de leitura confortável
                              </div>
                              <p className="m-0">
                                Ajuste tema, fonte, altura de linha e largura acima — as alterações são gravadas
                                automaticamente em <code>reader.yaml</code>.
                              </p>
                            </div>
                          </div>
                        </section>
                      </>
                    )}

                    {showKeybinds && (
                      <>
                        {filteredKeybindGroups.map((group) => (
                          <Section key={group.title} title={group.title}>
                            {group.items.map(([action, label]) => {
                              const keys = currentKeybinds[action] ?? [];
                              const isRecording = recordingAction === action;
                              return (
                                <SettingRow key={action} title={label} description={action}>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setRecordingAction(isRecording ? null : action)}
                                      onKeyDown={(e) => {
                                        if (!isRecording) return;
                                        e.preventDefault();
                                        e.stopPropagation();
                                        if (e.key === "Escape") {
                                          setRecordingAction(null);
                                          return;
                                        }
                                        if (MODIFIER_KEYS.has(e.key)) return;
                                        saveActionKeys(action, [eventToKey(e.nativeEvent)]);
                                        setRecordingAction(null);
                                      }}
                                      onBlur={() => isRecording && setRecordingAction(null)}
                                      className={cn(
                                        "min-w-24 rounded-md border px-2.5 py-1 font-mono text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                                        isRecording
                                          ? "border-ring bg-accent text-accent-foreground"
                                          : "border-border bg-background text-foreground hover:bg-accent",
                                      )}
                                    >
                                      {isRecording ? "Pressione..." : keys.length > 0 ? keys.join(", ") : "Desativado"}
                                    </button>
                                    {keys.length > 0 && (
                                      <Button
                                        aria-label={`Desativar atalho de ${label}`}
                                        onPress={() => saveActionKeys(action, [])}
                                        className="grid size-6 place-items-center rounded text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                                      >
                                        <X className="size-3" />
                                      </Button>
                                    )}
                                  </div>
                                </SettingRow>
                              );
                            })}
                          </Section>
                        ))}
                      </>
                    )}

                    {showFeeds && (
                      <Section title="Inscrições e OPML">
                        <SettingRow
                          title="Feeds cadastrados"
                          description={`${feedsCount} feed(s) em ${categoriesCount} categoria(s).`}
                        >
                          <Button
                            onPress={() => {
                              close();
                              onOpenAddFeed();
                            }}
                            className={controlBtn}
                          >
                            <Plus className="size-3.5" />
                            Adicionar feed
                          </Button>
                        </SettingRow>

                        <SettingRow
                          title="Importar OPML"
                          description="Suporta OPML 1.0/2.0 (incluindo `newsboat --export-to-opml2`)."
                        >
                          <>
                            <input
                              ref={fileRef}
                              type="file"
                              accept=".opml,.xml,text/xml,application/xml"
                              onChange={handleImportFile}
                              className="hidden"
                            />
                            <Button isDisabled={opmlBusy !== null} onPress={() => fileRef.current?.click()} className={controlBtn}>
                              {opmlBusy === "import" ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Upload className="size-3.5" />
                              )}
                              Importar arquivo
                            </Button>
                          </>
                        </SettingRow>

                        <SettingRow title="Exportar OPML" description="Baixa todas as suas categorias e feeds em formato OPML 2.0.">
                          <Button isDisabled={opmlBusy !== null} onPress={handleExportOPML} className={controlBtn}>
                            {opmlBusy === "export" ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Download className="size-3.5" />
                            )}
                            Exportar OPML
                          </Button>
                        </SettingRow>

                        {opmlMsg && <div className="px-4 py-2.5 text-xs text-muted-foreground">{opmlMsg}</div>}
                      </Section>
                    )}

                    {q && !showGeneral && !showAppearance && !showReader && !showKeybinds && !showFeeds && (
                      <div className="py-12 text-center text-sm text-muted-foreground">
                        Nenhuma configuração encontrada para “{query}”.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
