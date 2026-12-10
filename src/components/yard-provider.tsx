"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { businessSchema, listingSchema, requestSchema, userSchema } from "@/lib/yard-model";
import type { Command, YardSnapshot } from "@/lib/yard-model";
const snapshotSchema = z.object({
  user: userSchema.omit({ password: true }).nullable(),
  businesses: z.array(businessSchema),
  listings: z.array(listingSchema),
  requests: z.array(requestSchema),
  reserved: z.record(z.string(), z.record(z.string(), z.number())),
  notifications: z.array(
    z.object({
      id: z.string(),
      userId: z.string(),
      message: z.string(),
      href: z.string(),
      created: z.string(),
    }),
  ),
});
const resultSchema = z.object({
  ok: z.boolean().optional(),
  error: z.string().optional(),
  href: z.string().optional(),
  message: z.string().optional(),
  developmentLink: z.string().optional(),
});
const YardContext = createContext<{
  data: YardSnapshot | null;
  error: string;
  refresh: () => Promise<void>;
  act: (command: Command) => Promise<z.infer<typeof resultSchema>>;
} | null>(null);
export function YardProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<YardSnapshot | null>(null);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/yard", { cache: "no-store" });
      if (!response.ok) {
        throw new Error("Yard is temporarily unavailable. Please try again.");
      }
      const snapshot = snapshotSchema.safeParse(await response.json());
      if (!snapshot.success) {
        throw new Error("Unable to load Yard. Please try again.");
      }
      setData(snapshot.data);
      setError("");
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Unable to load Yard.");
    }
  }, []);
  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);
  useEffect(() => {
    const update = () => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    };
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, [refresh]);
  const act = useCallback(
    async (command: Command) => {
      const response = await fetch("/api/yard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(command),
      });
      const result = resultSchema.parse(await response.json());
      if (!response.ok) {
        if (response.status === 401) {
          await refresh();
        }
        throw new Error(result.error || "Unable to save.");
      }
      await refresh();
      return result;
    },
    [refresh],
  );
  return (
    <YardContext.Provider value={{ data, error, refresh, act }}>{children}</YardContext.Provider>
  );
}
export function useYard() {
  const c = useContext(YardContext);
  if (!c) {
    throw new Error("YardProvider is missing.");
  }
  return c;
}
export function SaveButton({
  id,
  label = "Save",
  className = "secondary-button",
}: {
  id: string;
  label?: string;
  className?: string;
}) {
  const { data, act } = useYard();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const saved = data?.user?.saved.includes(id);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-pressed={Boolean(saved)}
        disabled={busy}
        onClick={(e) => {
          void (async () => {
            e.preventDefault();
            e.stopPropagation();
            if (!data?.user) {
              router.push(
                "/sign-in?next=" +
                  encodeURIComponent(window.location.pathname + window.location.search) +
                  "&save=" +
                  encodeURIComponent(id),
              );
              return;
            }
            setBusy(true);
            try {
              await act({ action: "save", id });
              setError("");
            } catch (error_) {
              setError(error_ instanceof Error ? error_.message : "Unable to save.");
            } finally {
              setBusy(false);
            }
          })();
        }}
      >
        {saved ? "Saved" : label}
      </button>
      {error ? (
        <span role="alert" className="form-error">
          {error}
        </span>
      ) : null}
    </>
  );
}
