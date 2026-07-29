"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

import { signOutAction } from "@/app/racun/actions";

export default function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    const result = await signOutAction();
    setBusy(false);
    router.push(result.redirectTo);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={busy}
      className={
        className ??
        "inline-flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-navy-700 disabled:opacity-60"
      }
    >
      <LogOut className="size-4" aria-hidden />
      {busy ? "Odjava u tijeku..." : "Odjava"}
    </button>
  );
}
