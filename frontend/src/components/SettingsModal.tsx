import { Minus, Plus, RotateCcw, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  Heading,
  Input,
  Modal,
  ModalOverlay,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
} from "react-aria-components";
import type { App, Keybinds, Reader, Settings } from "@bindings/github.com/diegorezm/feeder/internal/config/models";
import { fontPresets } from "@/lib/reader";
import { readerThemePresets } from "@/lib/readerThemes";

type AppWithRefresh = App & { refreshMinutes?: number };
type SettingsInput = Omit<Settings, "app"> & { app: AppWithRefresh };

export interface SettingsModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  settings: SettingsInput;
  themes: string[];
  defaultKeybinds: Keybinds;
  onSaveApp: (app: App & { refreshMinutes: number }) => void | Promise<void>;
  onSaveReader: (reader: Reader) => void | Promise<void>;
  onSaveKeybinds: (keybinds: NonNullable<Keybinds>) => void | Promise<void>;
}

const ACTION_LABELS: Record<string, string> = {
  "next-article": "Próximo artigo",
  "prev-article": "Artigo anterior",
  "next-feed": "Próximo feed",
  "prev-feed": "Feed anterior",
  "open-article": "Abrir artigo",
  "open-in-browser": "Abrir no navegador",
  "toggle-read": "Alternar lido/não lido",
  "toggle-star": "Alternar favorito",
  "mark-all-read": "Marcar todos como lidos",
  refresh: "Atualizar feeds",
  search: "Buscar",
  "focus-sidebar": "Focar barra lateral",
  "focus-list": "Focar lista de artigos",
  "scroll-down": "Rolar para baixo",
  "scroll-up": "Rolar para cima",
  "reader-font-up": "Aumentar fonte do leitor",
  "reader-font-down": "Diminuir fonte do leitor",
  settings: "Abrir configurações",
  "toggle-sidebar": "Mostrar/ocultar barra lateral",
  "toggle-list": "Mostrar/ocultar lista",
  "maximize-reader": "Maximizar leitor",
};

const MODIFIER_KEYS = new Set(["control", "shift", "alt", "meta"]);

function eventToKey(e: React.KeyboardEvent): string | null {
  const key = e.key === " " ? "space" : e.key.toLowerCase();
  if (MODIFIER_KEYS.has(key)) return null;
  const mods = [e.ctrlKey && "ctrl", e.altKey && "alt", e.metaKey && "meta"];
  if (e.shiftKey && (key.length > 1 || /[a-z]/.test(key))) mods.push("shift");
  return [...mods.filter(Boolean), key].join("+");
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const tabClass =
  "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground selected:bg-accent selected:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring";

const btnClass =
  "grid size-7 place-items-center rounded-md border border-border outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring";

function Stepper({
  label,
  value,
  onDec,
  onInc,
}: {
  label: string;
  value: string;
  onDec: () => void;
  onInc: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex-1 text-sm">{label}</span>
      <Button aria-label={`Diminuir ${label}`} onPress={onDec} className={btnClass}>
        <Minus className="size-3.5" />
      </Button>
      <span className="w-14 text-center text-sm tabular-nums">{value}</span>
      <Button aria-label={`Aumentar ${label}`} onPress={onInc} className={btnClass}>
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
  onSaveApp,
  onSaveReader,
  onSaveKeybinds,
}: SettingsModalProps) {
  const refreshMinutes = settings.app.refreshMinutes ?? 15;
  const [refreshInput, setRefreshInput] = useState(String(refreshMinutes));
  const [fontInput, setFontInput] = useState(settings.reader.fontFamily);
  const [recordingAction, setRecordingAction] = useState<string | null>(null);

  useEffect(() => {
    setRefreshInput(String(settings.app.refreshMinutes ?? 15));
  }, [settings.app.refreshMinutes]);

  useEffect(() => {
    setFontInput(settings.reader.fontFamily);
  }, [settings.reader.fontFamily]);

  const commitRefresh = () => {
    const parsed = Number.parseInt(refreshInput, 10);
    const next = Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
    setRefreshInput(String(next));
    if (next !== refreshMinutes) {
      onSaveApp({ theme: settings.app.theme, refreshMinutes: next });
    }
  };

  const commitFont = () => {
    const trimmed = fontInput.trim();
    if (trimmed && trimmed !== settings.reader.fontFamily) {
      onSaveReader({ ...settings.reader, fontFamily: trimmed });
    } else {
      setFontInput(settings.reader.fontFamily);
    }
  };

  const updateReader = (patch: Partial<Reader>) => {
    onSaveReader({ ...settings.reader, ...patch });
  };

  const currentKeybinds = settings.keybinds ?? {};
  const defaultsMap = defaultKeybinds ?? {};
  const actions = Array.from(new Set([...Object.keys(ACTION_LABELS), ...Object.keys(defaultsMap), ...Object.keys(currentKeybinds)]));

  const saveActionKeys = (action: string, keys: string[]) => {
    const next: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(currentKeybinds)) {
      if (v) next[k] = v;
    }
    next[action] = keys;
    onSaveKeybinds(next);
  };

  const resetKeybinds = () => {
    const next: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(defaultsMap)) {
      if (v) next[k] = [...v];
    }
    setRecordingAction(null);
    onSaveKeybinds(next);
  };

  const fontPresetId = fontPresets.find((f) => f.value === settings.reader.fontFamily)?.id;
  const activeReaderTheme = readerThemePresets.some((t) => t.id === settings.reader.theme)
    ? settings.reader.theme
    : "app";

  return (
    <ModalOverlay
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) setRecordingAction(null);
        onOpenChange(open);
      }}
      isDismissable
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <Modal className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl outline-none">
        <Dialog className="flex min-h-0 flex-1 flex-col outline-none">
          {({ close }) => (
            <>
              <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
                <Heading slot="title" className="text-base font-semibold">
                  Configurações
                </Heading>
                <Button
                  aria-label="Fechar configurações"
                  onPress={close}
                  className="grid size-7 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-4" />
                </Button>
              </div>

              <Tabs className="flex min-h-0 flex-1 flex-col">
                <TabList aria-label="Categorias de configuração" className="flex gap-1 border-b border-border px-5 py-2">
                  <Tab id="geral" className={tabClass}>
                    Geral
                  </Tab>
                  <Tab id="leitor" className={tabClass}>
                    Leitor
                  </Tab>
                  <Tab id="atalhos" className={tabClass}>
                    Atalhos
                  </Tab>
                </TabList>

                <div className="min-h-0 flex-1 overflow-y-auto p-5">
                  <TabPanel id="geral" className="flex flex-col gap-5 outline-none">
                    <section className="flex flex-col gap-2">
                      <span className="text-sm font-medium">Tema do aplicativo</span>
                      <ToggleButtonGroup
                        aria-label="Tema do aplicativo"
                        selectionMode="single"
                        disallowEmptySelection
                        selectedKeys={settings.app.theme ? [settings.app.theme] : []}
                        onSelectionChange={(keys) => {
                          const [theme] = keys as Set<string>;
                          if (theme && theme !== settings.app.theme) {
                            onSaveApp({ theme, refreshMinutes });
                          }
                        }}
                        className="flex flex-wrap gap-2"
                      >
                        {themes.map((name) => (
                          <ToggleButton
                            key={name}
                            id={name}
                            className="h-8 rounded-md border border-border px-3 text-sm capitalize outline-none hover:bg-accent selected:border-ring selected:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {name}
                          </ToggleButton>
                        ))}
                      </ToggleButtonGroup>
                    </section>

                    <section className="flex items-center justify-between gap-4">
                      <div className="flex flex-col">
                        <label htmlFor="refresh-minutes" className="text-sm font-medium">
                          Atualização automática (minutos)
                        </label>
                        <span className="text-xs text-muted-foreground">Use 0 para atualizar apenas manualmente</span>
                      </div>
                      <Input
                        id="refresh-minutes"
                        type="number"
                        min={0}
                        value={refreshInput}
                        onChange={(e) => setRefreshInput(e.target.value)}
                        onBlur={commitRefresh}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRefresh();
                        }}
                        className="h-8 w-24 rounded-md border border-border bg-background px-2.5 text-right text-sm tabular-nums outline-none focus:border-ring focus:ring-1 focus:ring-ring"
                      />
                    </section>

                    <section className="flex flex-col gap-1.5">
                      <span className="text-sm font-medium">Diretório de configuração</span>
                      <code className="select-all break-all rounded-md border border-border bg-background px-3 py-2 font-mono text-xs text-muted-foreground">
                        {settings.dir}
                      </code>
                    </section>
                  </TabPanel>

                  <TabPanel id="leitor" className="flex flex-col gap-5 outline-none">
                    <section className="flex flex-col gap-2">
                      <span className="text-sm font-medium">Tema do leitor</span>
                      <ToggleButtonGroup
                        aria-label="Tema do leitor"
                        selectionMode="single"
                        disallowEmptySelection
                        selectedKeys={[activeReaderTheme]}
                        onSelectionChange={(keys) => {
                          const [theme] = keys as Set<string>;
                          if (theme && theme !== settings.reader.theme) {
                            updateReader({ theme });
                          }
                        }}
                        className="grid grid-cols-4 gap-2"
                      >
                        {readerThemePresets.map((t) => (
                          <ToggleButton
                            key={t.id}
                            id={t.id}
                            className="flex h-9 items-center justify-center gap-1.5 rounded-md border border-border px-2 text-xs outline-none hover:bg-accent selected:border-ring selected:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <span
                              aria-hidden
                              className="size-3 shrink-0 rounded-full border border-border"
                              style={
                                t.colors
                                  ? { background: t.colors.background }
                                  : { background: "linear-gradient(135deg, var(--background) 50%, var(--primary) 50%)" }
                              }
                            />
                            <span className="truncate">{t.label}</span>
                          </ToggleButton>
                        ))}
                      </ToggleButtonGroup>
                    </section>

                    <section className="flex flex-col gap-2">
                      <span className="text-sm font-medium">Fonte</span>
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
                        className="grid grid-cols-3 gap-2"
                      >
                        {fontPresets.map((f) => (
                          <ToggleButton
                            key={f.id}
                            id={f.id}
                            style={{ fontFamily: f.value }}
                            className="h-9 rounded-md border border-border text-sm outline-none hover:bg-accent selected:border-ring selected:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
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
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitFont();
                        }}
                        placeholder="Ex: Georgia, serif"
                        className="h-8 rounded-md border border-border bg-background px-2.5 font-mono text-xs outline-none focus:border-ring focus:ring-1 focus:ring-ring"
                      />
                    </section>

                    <section className="flex flex-col gap-3">
                      <Stepper
                        label="Tamanho da fonte"
                        value={`${settings.reader.fontSize}px`}
                        onDec={() => updateReader({ fontSize: clamp(settings.reader.fontSize - 1, 10, 40) })}
                        onInc={() => updateReader({ fontSize: clamp(settings.reader.fontSize + 1, 10, 40) })}
                      />
                      <Stepper
                        label="Altura da linha"
                        value={settings.reader.lineHeight.toFixed(1)}
                        onDec={() => updateReader({ lineHeight: clamp(+(settings.reader.lineHeight - 0.1).toFixed(1), 1, 3) })}
                        onInc={() => updateReader({ lineHeight: clamp(+(settings.reader.lineHeight + 0.1).toFixed(1), 1, 3) })}
                      />
                      <Stepper
                        label="Largura máxima"
                        value={`${settings.reader.maxWidth}ch`}
                        onDec={() => updateReader({ maxWidth: clamp(settings.reader.maxWidth - 5, 40, 140) })}
                        onInc={() => updateReader({ maxWidth: clamp(settings.reader.maxWidth + 5, 40, 140) })}
                      />
                    </section>
                  </TabPanel>

                  <TabPanel id="atalhos" className="flex flex-col gap-3 outline-none">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">
                        Clique em um atalho e pressione a nova combinação de teclas.
                      </span>
                      <Button
                        onPress={resetKeybinds}
                        className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <RotateCcw className="size-3" />
                        Restaurar padrões
                      </Button>
                    </div>

                    <div className="divide-y divide-border rounded-lg border border-border">
                      {actions.map((action) => {
                        const keys = currentKeybinds[action] ?? [];
                        const isRecording = recordingAction === action;
                        return (
                          <div key={action} className="flex items-center justify-between gap-3 px-3 py-2">
                            <span className="text-sm">{ACTION_LABELS[action] ?? action}</span>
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
                                  const combo = eventToKey(e);
                                  if (!combo) return;
                                  saveActionKeys(action, [combo]);
                                  setRecordingAction(null);
                                }}
                                onBlur={() => {
                                  if (isRecording) setRecordingAction(null);
                                }}
                                className={`min-w-24 rounded-md border px-2.5 py-1 font-mono text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
                                  isRecording
                                    ? "border-ring bg-accent text-accent-foreground"
                                    : "border-border bg-background text-foreground hover:bg-accent"
                                }`}
                              >
                                {isRecording ? "Pressione..." : keys.length > 0 ? keys.join(", ") : "Desativado"}
                              </button>
                              {keys.length > 0 && (
                                <Button
                                  aria-label={`Limpar atalho de ${ACTION_LABELS[action] ?? action}`}
                                  onPress={() => saveActionKeys(action, [])}
                                  className="grid size-6 place-items-center rounded text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  <X className="size-3" />
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </TabPanel>
                </div>
              </Tabs>
            </>
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
