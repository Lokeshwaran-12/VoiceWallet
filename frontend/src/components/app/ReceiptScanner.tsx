import { AnimatePresence, motion } from "motion/react";
import { X, Camera, Image, Loader2, Check, Trash2, ArrowLeft, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { saveEntries, useLedger } from "@/lib/store";
import { getLanguage } from "@/lib/languages";
import { CATEGORIES, PAYMENT_METHODS, type DraftEntry } from "@/lib/types";
import { inr } from "@/lib/format";
import { btnGhost, btnOutline, btnPrimary } from "@/lib/ui";
import { cn } from "@/lib/utils";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

interface Props {
  open: boolean;
  onClose: () => void;
}

type Step = "capture" | "processing" | "confirm";

export function ReceiptScanner({ open, onClose }: Props) {
  const { language } = useLedger();
  const lang = getLanguage(language);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("capture");
  const [preview, setPreview] = useState<string | null>(null);
  const [entries, setEntries] = useState<DraftEntry[]>([]);
  const [rawText, setRawText] = useState("");
  const [error, setError] = useState("");

  const reset = () => {
    setStep("capture");
    setPreview(null);
    setEntries([]);
    setRawText("");
    setError("");
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const processFile = async (file: File) => {
    setError("");
    const url = URL.createObjectURL(file);
    setPreview(url);
    setStep("processing");

    try {
      const form = new FormData();
      form.append("file", file, file.name);

      const res = await fetch(`${API_URL}/api/scan-receipt`, {
        method: "POST",
        body: form,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail ?? "Scan failed");
      }

      const data = await res.json();
      setRawText(data.raw_text ?? "");

      if (!data.items || data.items.length === 0) {
        setError("No items found in this receipt. Try a clearer photo.");
        setStep("capture");
        return;
      }

      let counter = Date.now();
      const drafts: DraftEntry[] = data.items.map((item: Record<string, unknown>) => ({
        key: `receipt-${counter++}`,
        type: (item.type === "income" ? "income" : "expense") as "income" | "expense",
        item: String(item.item ?? ""),
        amount: Number(item.amount) || 0,
        category: String(item.category ?? "Other"),
        payment_method: String(item.payment_method ?? "Cash"),
        party: String(item.party ?? ""),
        status: "paid" as const,
        original_text: String(item.original_text ?? ""),
      }));

      setEntries(drafts);
      setStep("confirm");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setStep("capture");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = "";
  };

  const update = (key: string, patch: Partial<DraftEntry>) =>
    setEntries((list) => list.map((e) => (e.key === key ? { ...e, ...patch } : e)));

  const remove = (key: string) =>
    setEntries((list) => list.filter((e) => e.key !== key));

  const valid = entries.filter((e) => Number(e.amount) > 0);

  const save = () => {
    const count = saveEntries(valid, lang.code);
    if (count === 0) return;
    toast.success(count === 1 ? "1 entry saved from receipt" : `${count} entries saved from receipt`);
    handleClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <motion.div
        className="absolute inset-0 bg-black/40"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        onClick={handleClose}
      />

      <motion.div
        className="relative z-10 w-full max-w-2xl rounded-t-3xl bg-background"
        style={{ maxHeight: "92dvh", overflowY: "auto" }}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ type: "spring", damping: 28, stiffness: 300 }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-3">
            {step === "confirm" && (
              <button
                onClick={() => setStep("capture")}
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <p className="font-semibold text-foreground">
                {step === "capture" ? "Scan Receipt" :
                 step === "processing" ? "Reading receipt…" :
                 "Confirm items"}
              </p>
              <p className="text-xs text-muted-foreground">
                {step === "capture" ? "Powered by Sarvam Document AI" :
                 step === "processing" ? "Document AI is extracting items" :
                 `${entries.length} items found`}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          <AnimatePresence mode="wait">

            {/* Step 1: Capture */}
            {step === "capture" && (
              <motion.div
                key="capture"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4"
              >
                <p className="text-sm text-muted-foreground">
                  Take a photo or upload an image of any bill, receipt, or invoice.
                  Works with printed and handwritten receipts in Indian languages.
                </p>

                {error && (
                  <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  {/* Camera */}
                  <button
                    onClick={() => cameraRef.current?.click()}
                    className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-border bg-card py-8 transition-colors hover:border-primary hover:bg-accent"
                  >
                    <Camera className="h-8 w-8 text-muted-foreground" />
                    <div className="text-center">
                      <p className="text-sm font-medium text-foreground">Take Photo</p>
                      <p className="text-xs text-muted-foreground">Use camera</p>
                    </div>
                  </button>

                  {/* Upload */}
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-border bg-card py-8 transition-colors hover:border-primary hover:bg-accent"
                  >
                    <Image className="h-8 w-8 text-muted-foreground" />
                    <div className="text-center">
                      <p className="text-sm font-medium text-foreground">Upload Image</p>
                      <p className="text-xs text-muted-foreground">JPG, PNG, PDF</p>
                    </div>
                  </button>
                </div>

                <input
                  ref={cameraRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.pdf"
                  className="hidden"
                  onChange={handleFileChange}
                />

                <div className="rounded-xl bg-muted px-4 py-3">
                  <p className="text-xs text-muted-foreground">
                    Works with: grocery bills, restaurant receipts, fuel bills,
                    medical bills, shopping invoices — in any Indian language.
                  </p>
                </div>
              </motion.div>
            )}

            {/* Step 2: Processing */}
            {step === "processing" && (
              <motion.div
                key="processing"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center gap-6 py-8"
              >
                {preview && (
                  <div className="relative h-48 w-full overflow-hidden rounded-2xl">
                    <img
                      src={preview}
                      alt="Receipt"
                      className="h-full w-full object-cover opacity-60"
                    />
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/60">
                      <Loader2 className="h-10 w-10 animate-spin text-primary" />
                      <p className="text-sm font-medium text-foreground">
                        Scanning with Document AI…
                      </p>
                    </div>
                  </div>
                )}
                <div className="text-center space-y-1">
                  <p className="text-sm font-medium">Reading your receipt</p>
                  <p className="text-xs text-muted-foreground">
                    Document AI → Gemini extraction
                  </p>
                </div>
              </motion.div>
            )}

            {/* Step 3: Confirm */}
            {step === "confirm" && (
              <motion.div
                key="confirm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4"
              >
                {preview && (
                  <div className="relative h-32 w-full overflow-hidden rounded-xl">
                    <img src={preview} alt="Receipt" className="h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
                  </div>
                )}

                <ul className="space-y-3">
                  {entries.map((entry, i) => (
                    <motion.li
                      key={entry.key}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.05 * i }}
                      className="rounded-2xl border border-border bg-card p-4"
                    >
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <div className="inline-flex rounded-full bg-muted p-1">
                          {(["income", "expense"] as const).map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => update(entry.key, {
                                type: t,
                                category: t === "income" ? "Sales" : entry.category === "Sales" ? "Other" : entry.category,
                              })}
                              className={cn(
                                "h-7 rounded-full px-3 text-xs font-medium transition-colors",
                                entry.type === t
                                  ? t === "income" ? "bg-green-500 text-white" : "bg-red-500 text-white"
                                  : "text-muted-foreground hover:text-foreground",
                              )}
                            >
                              {t === "income" ? "In" : "Out"}
                            </button>
                          ))}
                        </div>
                        <button
                          onClick={() => remove(entry.key)}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-red-50 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-[1fr_6rem] gap-2 mb-3">
                        <label className="text-xs text-muted-foreground">
                          Item
                          <Input
                            value={entry.item}
                            onChange={(e) => update(entry.key, { item: e.target.value })}
                            className="mt-1 h-9 text-sm"
                            placeholder="Item name"
                          />
                        </label>
                        <label className="text-xs text-muted-foreground">
                          Amount ₹
                          <Input
                            type="number"
                            value={entry.amount || ""}
                            onChange={(e) => update(entry.key, { amount: Math.max(0, Number(e.target.value)) })}
                            className="mt-1 h-9 text-sm font-semibold"
                            placeholder="0"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-xs text-muted-foreground">
                          Category
                          <Select value={entry.category} onValueChange={(v) => update(entry.key, { category: v })}>
                            <SelectTrigger className="mt-1 h-9 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </label>
                        <label className="text-xs text-muted-foreground">
                          Paid by
                          <Select value={entry.payment_method} onValueChange={(v) => update(entry.key, { payment_method: v })}>
                            <SelectTrigger className="mt-1 h-9 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {PAYMENT_METHODS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </label>
                      </div>
                    </motion.li>
                  ))}
                </ul>

                <button
                  onClick={() => {
                    let counter = Date.now();
                    setEntries((list) => [...list, {
                      key: `receipt-${counter++}`,
                      type: "expense",
                      item: "",
                      amount: 0,
                      category: "Other",
                      payment_method: "Cash",
                      party: "",
                      status: "paid",
                      original_text: "",
                    }]);
                  }}
                  className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm text-muted-foreground hover:bg-accent"
                >
                  <Plus className="h-4 w-4" /> Add item
                </button>

                <div className="flex gap-3 border-t border-border pt-4">
                  <button className={btnOutline} onClick={reset}>
                    Scan again
                  </button>
                  <button
                    className={btnPrimary}
                    disabled={valid.length === 0}
                    onClick={save}
                  >
                    <Check className="h-4 w-4" />
                    Save {valid.length} {valid.length === 1 ? "item" : "items"} · {inr(valid.reduce((s, e) => s + e.amount, 0))}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
