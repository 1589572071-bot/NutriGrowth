"use client";

interface ConfirmGateProps {
  label: string;
  onConfirm: () => void;
  disabled?: boolean;
}

export function ConfirmGate({ label, onConfirm, disabled }: ConfirmGateProps) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
      <button
        type="button"
        disabled={disabled}
        onClick={onConfirm}
        className="mt-2 rounded-md bg-amber-600 px-4 py-1.5 text-sm text-white hover:bg-amber-700 disabled:opacity-50"
      >
        确认{label}
      </button>
    </div>
  );
}
