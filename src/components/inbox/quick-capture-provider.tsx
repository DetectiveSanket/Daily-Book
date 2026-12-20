"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import { getUnprocessedInboxCountAction } from "@/lib/actions/inbox";
import type { InboxItemRecord, InboxItemType } from "@/types/inbox";

const QuickCaptureDialog = dynamic(
  () =>
    import("./quick-capture-dialog").then((mod) => mod.QuickCaptureDialog),
  { ssr: false }
);

type CaptureListener = (item: InboxItemRecord) => void;

interface QuickCaptureContextValue {
  openQuickCapture: (defaultType?: InboxItemType) => void;
  closeQuickCapture: () => void;
  unprocessedCount: number;
  setUnprocessedCount: React.Dispatch<React.SetStateAction<number>>;
  refreshUnprocessedCount: () => Promise<void>;
  subscribeCaptured: (listener: CaptureListener) => () => void;
}

const QuickCaptureContext = createContext<QuickCaptureContextValue | null>(
  null
);

export function useQuickCapture() {
  const ctx = useContext(QuickCaptureContext);
  if (!ctx) {
    throw new Error(
      "useQuickCapture must be used within a QuickCaptureProvider"
    );
  }
  return ctx;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true']"));
}

export function QuickCaptureProvider({
  initialUnprocessedCount = 0,
  children,
}: {
  initialUnprocessedCount?: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [defaultType, setDefaultType] = useState<InboxItemType>("note");
  const [unprocessedCount, setUnprocessedCount] = useState(
    initialUnprocessedCount
  );
  const listenersRef = useRef<Set<CaptureListener>>(new Set());

  const openQuickCapture = useCallback((type: InboxItemType = "note") => {
    setDefaultType(type);
    setHasOpened(true);
    setOpen(true);
  }, []);

  const closeQuickCapture = useCallback(() => {
    setOpen(false);
  }, []);

  const refreshUnprocessedCount = useCallback(async () => {
    const count = await getUnprocessedInboxCountAction();
    setUnprocessedCount(count);
  }, []);

  const subscribeCaptured = useCallback((listener: CaptureListener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  // Global keyboard shortcut: Alt+C or pressing 'c' when not in an editable field
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (open) return;

      const isAltC =
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        event.key.toLowerCase() === "c";

      const isPlainC =
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "c" &&
        !isEditableElement(event.target);

      if (isAltC || isPlainC) {
        event.preventDefault();
        openQuickCapture("note");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, openQuickCapture]);

  const handleCaptured = useCallback((item: InboxItemRecord) => {
    setUnprocessedCount((prev) => prev + 1);
    listenersRef.current.forEach((listener) => listener(item));
  }, []);

  return (
    <QuickCaptureContext.Provider
      value={{
        openQuickCapture,
        closeQuickCapture,
        unprocessedCount,
        setUnprocessedCount,
        refreshUnprocessedCount,
        subscribeCaptured,
      }}
    >
      {children}
      {hasOpened && (
        <QuickCaptureDialog
          key={open ? `open-${defaultType}` : "closed"}
          open={open}
          defaultType={defaultType}
          onOpenChange={setOpen}
          onCaptured={handleCaptured}
        />
      )}
    </QuickCaptureContext.Provider>
  );
}
