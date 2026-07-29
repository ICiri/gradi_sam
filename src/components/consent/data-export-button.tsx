"use client";

import { useState } from "react";
import { Download } from "lucide-react";

import { exportMyDataAction } from "@/app/racun/actions";

/**
 * GDPR data export. The server action builds the JSON and records a
 * privacy_requests row; the browser only turns it into a download.
 */
export default function DataExportButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function download() {
    setBusy(true);
    setError(null);
    setDone(false);
    const result = await exportMyDataAction();
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const blob = new Blob([result.json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = result.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setDone(true);
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-navy-900 transition hover:bg-brand-bright disabled:opacity-60"
      >
        <Download className="size-4" aria-hidden />
        {busy ? "Pripremamo datoteku..." : "Preuzmi svoje podatke"}
      </button>
      {error ? (
        <p role="alert" className="text-xs font-semibold text-red-600">
          {error}
        </p>
      ) : null}
      {done ? (
        <p className="text-xs text-muted">
          Datoteka je preuzeta. Zahtjev je zabilježen u evidenciji zahtjeva za pristup
          podacima.
        </p>
      ) : null}
    </div>
  );
}
