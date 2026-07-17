"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface SelectionPopup {
  refKey: string;
  selectedSnippet: string;
  x: number;
  y: number;
}

function findChatRefKey(node: Element | null): string | null {
  const el = node?.closest("[data-chat-ref]");
  return el?.getAttribute("data-chat-ref") ?? null;
}

function getSelectionContext(
  container: HTMLElement
): { refKey: string; selectedSnippet: string } | null {
  const active = document.activeElement;

  if (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement) {
    const start = active.selectionStart ?? 0;
    const end = active.selectionEnd ?? 0;
    if (start === end) return null;
    const selectedSnippet = active.value.slice(start, end).trim();
    if (!selectedSnippet) return null;
    const refKey =
      active.getAttribute("data-chat-ref") ?? findChatRefKey(active);
    if (!refKey || !container.contains(active)) return null;
    if (active.closest("[data-skip-add-to-chat]")) return null;
    return { refKey, selectedSnippet };
  }

  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;

  const selectedSnippet = selection.toString().trim();
  if (!selectedSnippet) return null;

  const range = selection.getRangeAt(0);
  const anchor = range.commonAncestorContainer;
  const anchorEl =
    anchor.nodeType === Node.ELEMENT_NODE
      ? (anchor as Element)
      : anchor.parentElement;
  if (!anchorEl || !container.contains(anchorEl)) return null;
  if (anchorEl.closest("[data-skip-add-to-chat]")) return null;

  const refKey = findChatRefKey(anchorEl);
  if (!refKey) return null;

  return { refKey, selectedSnippet };
}

function getSelectionRect(): { x: number; y: number } | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) {
    const active = document.activeElement;
    if (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement) {
      const rect = active.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top - 8 };
    }
    return null;
  }
  const rect = selection.getRangeAt(0).getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return { x: rect.left + rect.width / 2, y: rect.top - 8 };
}

export function SelectionAddToChat({
  containerRef,
  onAdd,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
  onAdd: (payload: { refKey: string; selectedSnippet: string }) => void;
}) {
  const [popup, setPopup] = useState<SelectionPopup | null>(null);
  const popupRef = useRef<HTMLButtonElement>(null);

  const dismiss = useCallback(() => setPopup(null), []);

  const handleMouseUp = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    requestAnimationFrame(() => {
      const ctx = getSelectionContext(container);
      const rect = getSelectionRect();
      if (!ctx || !rect) {
        setPopup(null);
        return;
      }
      setPopup({ ...ctx, x: rect.x, y: rect.y });
    });
  }, [containerRef]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener("mouseup", handleMouseUp);
    const onDocMouseDown = (e: MouseEvent) => {
      if (popupRef.current?.contains(e.target as Node)) return;
      dismiss();
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => {
      container.removeEventListener("mouseup", handleMouseUp);
      document.removeEventListener("mousedown", onDocMouseDown);
    };
  }, [containerRef, handleMouseUp, dismiss]);

  if (!popup) return null;

  return (
    <button
      ref={popupRef}
      type="button"
      style={{
        position: "fixed",
        left: popup.x,
        top: popup.y,
        transform: "translate(-50%, -100%)",
        zIndex: 50,
      }}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        onAdd({ refKey: popup.refKey, selectedSnippet: popup.selectedSnippet });
        window.getSelection()?.removeAllRanges();
        dismiss();
      }}
      className="rounded-md border border-violet-300 bg-violet-600 px-2 py-1 text-[10px] font-medium text-white shadow-md hover:bg-violet-700"
    >
      Add to chat
    </button>
  );
}
