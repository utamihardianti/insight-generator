"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Entry } from "@/lib/types";

const DEBOUNCE_MS = 1500;

type Status = "idle" | "waiting" | "polishing" | "saved" | "error";

export default function Home() {
  const [rawText, setRawText] = useState("");
  const [polishedText, setPolishedText] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPolishedRef = useRef("");

  const loadEntries = useCallback(async () => {
    try {
      const res = await fetch("/api/entries");
      if (!res.ok) return;
      const data = await res.json();
      setEntries(data.entries ?? []);
    } catch {
      // ignore, history is best-effort
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch on mount
    loadEntries();
  }, [loadEntries]);

  const runPolish = useCallback(async (text: string) => {
    setStatus("polishing");
    setErrorMessage("");
    try {
      const res = await fetch("/api/polish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to generate insight");
      }
      const data = await res.json();
      setPolishedText(data.entry.polishedText);
      lastPolishedRef.current = text;
      setEntries((prev) => [data.entry, ...prev]);
      setStatus("saved");
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Something went wrong");
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setRawText(value);

    if (timerRef.current) clearTimeout(timerRef.current);

    const trimmed = value.trim();
    if (!trimmed || trimmed === lastPolishedRef.current.trim()) {
      setStatus("idle");
      return;
    }

    setStatus("waiting");
    timerRef.current = setTimeout(() => {
      runPolish(trimmed);
    }, DEBOUNCE_MS);
  };

  const handleManualPolish = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const trimmed = rawText.trim();
    if (!trimmed) return;
    runPolish(trimmed);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div className="flex flex-col min-h-screen">
      <header className="border-b px-6 py-4">
        <h1 className="text-lg font-semibold">Insight Notepad</h1>
        <p className="text-sm text-gray-500">
          Ketik catatan bebas di kiri — insight yang rapi muncul otomatis di kanan dan tersimpan.
        </p>
      </header>

      <main className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-px bg-gray-200">
        <section className="bg-white p-4 flex flex-col">
          <h2 className="text-sm font-medium text-gray-500 mb-2">Catatan mentah</h2>
          <textarea
            className="flex-1 min-h-[300px] w-full resize-none border rounded-md p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            placeholder="Tulis apa saja di sini... (nama dokter, tanggal, konteks boleh disebut bebas dalam teks)"
            value={rawText}
            onChange={handleChange}
          />
        </section>

        <section className="bg-white p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-medium text-gray-500">Insight polished</h2>
            <div className="flex items-center gap-3">
              <StatusBadge status={status} />
              <button
                type="button"
                onClick={handleManualPolish}
                disabled={!rawText.trim() || status === "polishing"}
                className="text-xs px-3 py-1 rounded-md border border-blue-400 text-blue-600 hover:bg-blue-50 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
              >
                Polish Sekarang
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-[300px] w-full border rounded-md p-3 text-sm whitespace-pre-wrap bg-gray-50">
            {polishedText || (
              <span className="text-gray-400">Insight akan muncul di sini setelah Anda berhenti mengetik.</span>
            )}
          </div>
          {status === "error" && (
            <p className="text-sm text-red-500 mt-2">{errorMessage}</p>
          )}
        </section>
      </main>

      <section className="border-t px-6 py-4">
        <h2 className="text-sm font-medium text-gray-500 mb-3">Riwayat</h2>
        {entries.length === 0 ? (
          <p className="text-sm text-gray-400">Belum ada entri tersimpan.</p>
        ) : (
          <ul className="space-y-3 max-h-[40vh] overflow-y-auto">
            {entries.map((entry) => (
              <li key={entry.id} className="border rounded-md p-3">
                <p className="text-xs text-gray-400 mb-1">
                  {new Date(entry.createdAt).toLocaleString()}
                </p>
                <p className="text-sm whitespace-pre-wrap">{entry.polishedText}</p>
                <details className="mt-1">
                  <summary className="text-xs text-gray-400 cursor-pointer">
                    Lihat catatan asli
                  </summary>
                  <p className="text-xs text-gray-500 whitespace-pre-wrap mt-1">
                    {entry.rawText}
                  </p>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function StatusBadge({ status }: { status: Status }) {
  const map: Record<Status, { label: string; className: string }> = {
    idle: { label: "", className: "" },
    waiting: { label: "Mengetik...", className: "text-gray-400" },
    polishing: { label: "Membuat insight...", className: "text-blue-500" },
    saved: { label: "Tersimpan", className: "text-green-600" },
    error: { label: "Gagal", className: "text-red-500" },
  };
  const { label, className } = map[status];
  if (!label) return null;
  return <span className={`text-xs ${className}`}>{label}</span>;
}
