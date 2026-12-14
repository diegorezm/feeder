import { Download, FolderPlus, Loader2, Plus, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Dialog, Heading, Modal, ModalOverlay, Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AddFeedModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  onAddFeed: (url: string, categoryId: string) => Promise<void>;
  onCreateCategory: (title: string) => Promise<Category>;
  onImportOPML: (xml: string) => Promise<{ added: number; skipped: number }>;
  onExportOPML: () => Promise<string>;
}

const inputCls =
  "h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring";

export function AddFeedModal({
  isOpen,
  onOpenChange,
  categories,
  onAddFeed,
  onCreateCategory,
  onImportOPML,
  onExportOPML,
}: AddFeedModalProps) {
  const [url, setUrl] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [addingCat, setAddingCat] = useState(false);
  const [newCatTitle, setNewCatTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [creatingCat, setCreatingCat] = useState(false);
  const [opmlBusy, setOpmlBusy] = useState<"import" | "export" | null>(null);
  const [opmlResult, setOpmlResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setError(null);
      setOpmlResult(null);
      setAddingCat(false);
      setNewCatTitle("");
    }
    onOpenChange(open);
  };

  const handleAddFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await onAddFeed(trimmed, categoryId);
      setUrl("");
      setCategoryId("");
      handleOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCategory = async () => {
    const title = newCatTitle.trim();
    if (!title || creatingCat) return;
    setError(null);
    setCreatingCat(true);
    try {
      const cat = await onCreateCategory(title);
      setCategoryId(cat.id);
      setNewCatTitle("");
      setAddingCat(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreatingCat(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setOpmlResult(null);
    setOpmlBusy("import");
    try {
      const xml = await file.text();
      const { added, skipped } = await onImportOPML(xml);
      setOpmlResult(
        skipped > 0
          ? `${added} feed(s) importado(s), ${skipped} ignorado(s).`
          : `${added} feed(s) importado(s).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setOpmlBusy(null);
    }
  };

  const handleExport = async () => {
    if (opmlBusy) return;
    setError(null);
    setOpmlResult(null);
    setOpmlBusy("export");
    try {
      const xml = await onExportOPML();
      const blob = new Blob([xml], { type: "application/xml" });
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = "feeder-feeds.opml";
      a.click();
      URL.revokeObjectURL(href);
      setOpmlResult("Arquivo OPML exportado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setOpmlBusy(null);
    }
  };

  return (
    <ModalOverlay
      isDismissable
      isOpen={isOpen}
      onOpenChange={handleOpenChange}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <Modal className="w-full max-w-md rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl outline-none">
        <Dialog className="flex flex-col outline-none">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <Heading slot="title" className="text-base font-semibold">
              Gerenciar feeds
            </Heading>
            <Button
              aria-label="Fechar"
              onPress={() => handleOpenChange(false)}
              className="grid size-7 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" />
            </Button>
          </div>

          <Tabs
            onSelectionChange={() => {
              setError(null);
              setOpmlResult(null);
            }}
            className="flex flex-col p-5"
          >
            <TabList aria-label="Opções de feed" className="mb-4 grid grid-cols-2 rounded-md bg-muted p-0.5">
              {[
                { id: "feed", label: "Adicionar feed" },
                { id: "opml", label: "OPML" },
              ].map((t) => (
                <Tab
                  key={t.id}
                  id={t.id}
                  className={({ isSelected }) =>
                    cn(
                      "h-8 cursor-default rounded text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                    )
                  }
                >
                  {t.label}
                </Tab>
              ))}
            </TabList>

            <TabPanel id="feed" className="outline-none">
              <form onSubmit={handleAddFeed} className="flex flex-col gap-3.5">
                <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
                  URL do feed ou site
                  <input
                    type="text"
                    autoFocus
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://..."
                    className={inputCls}
                  />
                </label>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="feed-category" className="text-xs font-medium text-muted-foreground">
                      Categoria
                    </label>
                    {!addingCat && (
                      <button
                        type="button"
                        onClick={() => setAddingCat(true)}
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        <FolderPlus className="size-3.5" />
                        Nova categoria
                      </button>
                    )}
                  </div>

                  <select
                    id="feed-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Sem categoria</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>

                  {addingCat && (
                    <div className="mt-1 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newCatTitle}
                        onChange={(e) => setNewCatTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void handleCreateCategory();
                          }
                        }}
                        placeholder="Nome da categoria"
                        className={inputCls}
                      />
                      <button
                        type="button"
                        disabled={!newCatTitle.trim() || creatingCat}
                        onClick={() => void handleCreateCategory()}
                        className="h-9 shrink-0 rounded-md border border-border px-3 text-xs font-medium hover:bg-accent disabled:opacity-50"
                      >
                        {creatingCat ? "..." : "Criar"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingCat(false);
                          setNewCatTitle("");
                        }}
                        className="h-9 shrink-0 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>

                {error && (
                  <p className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                    {error}
                  </p>
                )}

                <div className="mt-1 flex justify-end gap-2">
                  <Button
                    type="button"
                    onPress={() => handleOpenChange(false)}
                    className="h-9 rounded-md px-3 text-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Cancelar
                  </Button>
                  <button
                    type="submit"
                    disabled={!url.trim() || submitting}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground outline-none hover:opacity-90 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {submitting ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                    {submitting ? "Adicionando..." : "Adicionar"}
                  </button>
                </div>
              </form>
            </TabPanel>

            <TabPanel id="opml" className="flex flex-col gap-3 outline-none">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Importe suas inscrições de outro leitor de feeds ou exporte sua lista atual em formato OPML.
              </p>

              <input ref={fileRef} type="file" accept=".opml,.xml" className="hidden" onChange={handleFileChange} />

              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  isDisabled={opmlBusy !== null}
                  onPress={() => fileRef.current?.click()}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border bg-background px-3 text-sm font-medium outline-none hover:bg-accent disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {opmlBusy === "import" ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                  Importar OPML
                </Button>

                <Button
                  isDisabled={opmlBusy !== null}
                  onPress={() => void handleExport()}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border bg-background px-3 text-sm font-medium outline-none hover:bg-accent disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {opmlBusy === "export" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                  Exportar OPML
                </Button>
              </div>

              {opmlResult && (
                <p className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-foreground">
                  {opmlResult}
                </p>
              )}

              {error && (
                <p className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                  {error}
                </p>
              )}
            </TabPanel>
          </Tabs>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
