"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Entry } from "@/lib/types";

const DEBOUNCE_MS = 1500;
const PENDING_POLL_MS = 5000;

type Status = "idle" | "waiting" | "polishing" | "saved" | "error";

export default function Home() {
  const [rawText, setRawText] = useState("");
  const [polishedText, setPolishedText] = useState("");
  const [actionToDo, setActionToDo] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPolishedRef = useRef("");
  const activeEntryIdRef = useRef<string | null>(null);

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

  const hasPendingEntries = entries.some((e) => e.insightsStatus !== "done");

  useEffect(() => {
    if (!hasPendingEntries) return;
    const interval = setInterval(loadEntries, PENDING_POLL_MS);
    return () => clearInterval(interval);
  }, [hasPendingEntries, loadEntries]);

  const runPolish = useCallback(async (text: string) => {
    setStatus("polishing");
    setErrorMessage("");
    try {
      const res = await fetch("/api/polish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, entryId: activeEntryIdRef.current }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to generate insight");
      }
      const data = await res.json();
      const entry: Entry = data.entry;
      setPolishedText(entry.polishedText);
      setActionToDo(entry.actionToDo);
      lastPolishedRef.current = text;

      const wasUpdate = activeEntryIdRef.current === entry.id;
      activeEntryIdRef.current = entry.id;

      setEntries((prev) =>
        wasUpdate
          ? prev.map((e) => (e.id === entry.id ? entry : e))
          : [entry, ...prev]
      );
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
    if (!trimmed) {
      // Panel dikosongkan — mulai catatan baru berikutnya, bukan revisi entri lama.
      activeEntryIdRef.current = null;
      lastPolishedRef.current = "";
      setStatus("idle");
      return;
    }

    if (trimmed === lastPolishedRef.current.trim()) {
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

  const handleNewNote = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    activeEntryIdRef.current = null;
    lastPolishedRef.current = "";
    setRawText("");
    setPolishedText("");
    setActionToDo("");
    setStatus("idle");
    setErrorMessage("");
  };

  const handleDeleteEntry = async (id: string) => {
    const confirmed = window.confirm(
      "Hapus entri ini dari Riwayat? Tindakan ini tidak bisa dibatalkan."
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/entries/${id}`, { method: "DELETE" });
      if (!res.ok) return;
      setEntries((prev) => prev.filter((e) => e.id !== id));
      if (activeEntryIdRef.current === id) {
        activeEntryIdRef.current = null;
        lastPolishedRef.current = "";
      }
    } catch {
      // ignore, user can retry
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const { topicGroups, pendingEntries } = useMemo(() => {
    const groups = new Map<
      string,
      { entry: Entry; insightId: string; insightText: string; createdAt: string }[]
    >();
    const pending: Entry[] = [];

    for (const entry of entries) {
      const insights = entry.insights ?? [];
      if (entry.insightsStatus !== "done" || insights.length === 0) {
        pending.push(entry);
        continue;
      }
      for (const insight of insights) {
        const list = groups.get(insight.topic) ?? [];
        list.push({
          entry,
          insightId: insight.id,
          insightText: insight.insightText,
          createdAt: insight.createdAt,
        });
        groups.set(insight.topic, list);
      }
    }

    const sortedTopics = Array.from(groups.entries())
      .map(([topic, items]) => ({
        topic,
        items: items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      }))
      .sort((a, b) => {
        const latestA = a.items[0]?.createdAt ?? "";
        const latestB = b.items[0]?.createdAt ?? "";
        return latestB.localeCompare(latestA);
      });

    return { topicGroups: sortedTopics, pendingEntries: pending };
  }, [entries]);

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
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-medium text-gray-500">Catatan mentah</h2>
            <button
              type="button"
              onClick={handleNewNote}
              disabled={!rawText.trim() && !polishedText}
              className="text-xs px-3 py-1 rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            >
              Catatan Baru
            </button>
          </div>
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
            {polishedText ? (
              <>
                <p>{polishedText}</p>
                {actionToDo && actionToDo !== "N/A" && (
                  <p className="mt-3 pt-3 border-t border-gray-200">
                    <span className="font-medium">Action to Do:</span> {actionToDo}
                  </p>
                )}
              </>
            ) : (
              <span className="text-gray-400">Insight akan muncul di sini setelah Anda berhenti mengetik.</span>
            )}
          </div>
          {status === "error" && (
            <p className="text-sm text-red-500 mt-2">{errorMessage}</p>
          )}
        </section>
      </main>

      <section className="border-t px-6 py-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium text-gray-500">Riwayat</h2>
          <a
            href="/api/export"
            className="text-xs px-3 py-1 rounded-md border border-green-500 text-green-600 hover:bg-green-50"
          >
            Export to Excel
          </a>
        </div>

        {entries.length === 0 ? (
          <p className="text-sm text-gray-400">Belum ada entri tersimpan.</p>
        ) : (
          <div className="space-y-6 max-h-[60vh] overflow-y-auto">
            {topicGroups.map((group) => (
              <div key={group.topic}>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
                  {group.topic}
                </h3>
                <ul className="space-y-3">
                  {group.items.map((item) => (
                    <li key={item.insightId} className="border rounded-md p-3">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <p className="text-xs text-gray-400">
                          {new Date(item.createdAt).toLocaleString()}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(item.entry.id)}
                          className="text-xs text-red-500 hover:underline shrink-0"
                        >
                          Hapus Catatan
                        </button>
                      </div>
                      <p className="text-sm whitespace-pre-wrap">{item.insightText}</p>
                      <details className="mt-1">
                        <summary className="text-xs text-gray-400 cursor-pointer">
                          Lihat catatan asli
                        </summary>
                        <p className="text-xs text-gray-500 whitespace-pre-wrap mt-1">
                          {item.entry.rawText}
                        </p>
                      </details>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            {pendingEntries.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
                  Belum Dikelompokkan
                </h3>
                <ul className="space-y-3">
                  {pendingEntries.map((entry) => (
                    <li key={entry.id} className="border rounded-md p-3">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <p className="text-xs text-gray-400">
                          Dibuat: {new Date(entry.createdAt).toLocaleString()}
                          {entry.insightsStatus !== "done" && (
                            <> &middot; sedang diproses...</>
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry.id)}
                          className="text-xs text-red-500 hover:underline shrink-0"
                        >
                          Hapus
                        </button>
                      </div>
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
              </div>
            )}
          </div>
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
