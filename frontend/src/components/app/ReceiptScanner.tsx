import { Camera, ImageUp, ReceiptText } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { blankEntry } from "@/lib/parse";
import { serverReady } from "@/lib/api";
import { readReceipt } from "@/lib/extract";
import { btnOutline, btnPrimary } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useRecorder } from "./recorder";

const MAX_BYTES = 10 * 1024 * 1024;
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/** Turns a receipt photo into entries to confirm. Opened from the top bar and the Today card. */
export function ReceiptScanner({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { review } = useRecorder();
  const [preview, setPreview] = useState<{ url: string; image: boolean } | null>(null);
  const [over, setOver] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const busy = preview !== null;
  const isImage = preview?.image === true;

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview.url);
  }, [preview]);

  const ALLOWED_TYPES = [
    "image/",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/plain",
  ];

  const handle = async (file: File | undefined) => {
    if (!file || busy) return;
    const isAllowed = ALLOWED_TYPES.some((t) => file.type.startsWith(t)) || file.type === "";
    if (!isAllowed) {
      toast.error("Please choose an image, PDF, Word or Excel file.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("File is over 10 MB. Try a smaller one.");
      return;
    }
    setPreview({ url: URL.createObjectURL(file), image: file.type.startsWith("image/") });
    try {
      if (!(await serverReady())) {
        await wait(600);
        onOpenChange(false);
        review([blankEntry()]);
        toast.info("The receipt reader can't be reached right now. Fill the entry in below.");
        return;
      }
      const [found] = await Promise.all([readReceipt(file), wait(1400)]);
      onOpenChange(false);
      if (found.length > 0) {
        review(found);
      } else {
        review([blankEntry()]);
        toast.info("We couldn't read that receipt. Fill it in below.");
      }
    } catch {
      toast.error("The receipt could not be read. Please try again.");
    } finally {
      setPreview(null);
    }
  };

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void handle(e.dataTransfer.files[0]);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto rounded-3xl border-border bg-background p-6 sm:max-w-xl sm:rounded-3xl sm:p-9">
        <DialogHeader className="text-left">
          <DialogTitle className="display text-4xl sm:text-5xl">
            {busy ? "Reading your bill" : "Snap a bill, skip the typing"}
          </DialogTitle>
          <DialogDescription className="text-base text-muted-foreground">
            {busy
              ? "Hold on while the items are picked out."
              : "You check every item before anything is saved."}
          </DialogDescription>
        </DialogHeader>

        {preview ? (
          <div role="status" className="mt-6">
            <div className="relative mx-auto h-72 max-w-xs overflow-hidden rounded-2xl border border-border bg-secondary">
              {isImage ? (
                <img src={preview.url} alt="Your receipt" className="h-full w-full object-cover" />
              ) : (
                <ReceiptText className="absolute inset-0 m-auto h-20 w-20 text-muted-foreground" />
              )}
              <span
                aria-hidden
                className="absolute inset-x-0 h-1 -translate-y-1/2 animate-scan bg-amber shadow-[0_0_24px_6px_var(--amber)]"
              />
            </div>
            <p className="mt-5 text-center font-medium">
              Reading your receipt with Sarvam Document AI…
            </p>
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={drop}
            className={cn(
              "mt-6 flex flex-col items-center rounded-2xl border-2 border-dashed px-5 py-9 text-center transition-colors",
              over ? "border-amber bg-amber/15" : "border-input bg-card",
            )}
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber text-amber-foreground">
              <ReceiptText className="h-8 w-8" />
            </span>
            <p className="mt-4 text-lg font-medium">Drop your bill here</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Photo, PDF, Word or Excel, up to 10 MB. Keep the total in the frame.
            </p>
            <div className="mt-6 grid w-full max-w-sm gap-2 sm:grid-cols-2">
              <button type="button" className={btnPrimary} onClick={() => camera.current?.click()}>
                <Camera className="h-4 w-4" /> Take photo
              </button>
              <button type="button" className={btnOutline} onClick={() => upload.current?.click()}>
                <ImageUp className="h-4 w-4" /> Upload a file
              </button>
            </div>
          </div>
        )}

        <input
          ref={camera}
          type="file"
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
          capture="environment"
          className="hidden"
          aria-label="Take a photo of the receipt"
          onChange={(e) => {
            void handle(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={upload}
          type="file"
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
          className="hidden"
          aria-label="Upload a receipt image"
          onChange={(e) => {
            void handle(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
