import { Minus, Plus, Type } from "lucide-react";
import { Button, Dialog, DialogTrigger, Popover, ToggleButton, ToggleButtonGroup } from "react-aria-components";
import { fontPresets, type ReaderPrefs } from "@/lib/reader";
import { readerThemePresets } from "@/lib/readerThemes";
import { IconButton } from "./ui";

interface Props {
  prefs: ReaderPrefs;
  readerTheme?: string;
  onChange: (prefs: ReaderPrefs) => void;
  onThemeChange?: (theme: string) => void;
  onReset: () => void;
}

function Stepper({ label, value, onDec, onInc }: { label: string; value: string; onDec: () => void; onInc: () => void }) {
  const btn =
    "grid size-7 place-items-center rounded-md border border-border outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <div className="flex items-center gap-2">
      <span className="flex-1 text-sm">{label}</span>
      <Button aria-label={`Diminuir ${label}`} onPress={onDec} className={btn}>
        <Minus className="size-3.5" />
      </Button>
      <span className="w-12 text-center text-sm tabular-nums">{value}</span>
      <Button aria-label={`Aumentar ${label}`} onPress={onInc} className={btn}>
        <Plus className="size-3.5" />
      </Button>
    </div>
  );
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function ReaderSettings({ prefs, readerTheme = "app", onChange, onThemeChange, onReset }: Props) {
  const set = (patch: Partial<ReaderPrefs>) => onChange({ ...prefs, ...patch });
  const fontId = fontPresets.find((f) => f.value === prefs.fontFamily)?.id;
  const activeTheme = readerThemePresets.some((t) => t.id === readerTheme) ? readerTheme : "app";

  return (
    <DialogTrigger>
      <IconButton label="Aparência do leitor">
        <Type className="size-4" />
      </IconButton>
      <Popover
        placement="bottom end"
        offset={6}
        className="w-72 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-xl outline-none"
      >
        <Dialog aria-label="Aparência do leitor" className="flex flex-col gap-3 outline-none">
          <ToggleButtonGroup
            aria-label="Tema do leitor"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={[activeTheme]}
            onSelectionChange={(keys) => {
              const [id] = keys as Set<string>;
              if (id && onThemeChange) onThemeChange(id);
            }}
            className="grid grid-cols-2 gap-1"
          >
            {readerThemePresets.map((t) => (
              <ToggleButton
                key={t.id}
                id={t.id}
                className="flex h-8 items-center gap-1.5 rounded-md border border-border px-2 text-xs outline-none hover:bg-accent selected:border-ring selected:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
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

          <ToggleButtonGroup
            aria-label="Fonte"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={fontId ? [fontId] : []}
            onSelectionChange={(keys) => {
              const [id] = keys as Set<string>;
              const preset = fontPresets.find((f) => f.id === id);
              if (preset) set({ fontFamily: preset.value });
            }}
            className="grid grid-cols-3 gap-1"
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

          <Stepper
            label="Tamanho"
            value={`${prefs.fontSize}px`}
            onDec={() => set({ fontSize: clamp(prefs.fontSize - 1, 10, 40) })}
            onInc={() => set({ fontSize: clamp(prefs.fontSize + 1, 10, 40) })}
          />
          <Stepper
            label="Altura da linha"
            value={prefs.lineHeight.toFixed(1)}
            onDec={() => set({ lineHeight: clamp(+(prefs.lineHeight - 0.1).toFixed(1), 1, 3) })}
            onInc={() => set({ lineHeight: clamp(+(prefs.lineHeight + 0.1).toFixed(1), 1, 3) })}
          />
          <Stepper
            label="Largura"
            value={`${prefs.maxWidth}ch`}
            onDec={() => set({ maxWidth: clamp(prefs.maxWidth - 5, 40, 140) })}
            onInc={() => set({ maxWidth: clamp(prefs.maxWidth + 5, 40, 140) })}
          />

          <Button
            onPress={onReset}
            className="mt-1 h-8 rounded-md text-xs text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            Restaurar padrão do reader.yaml
          </Button>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
