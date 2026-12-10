"use client";

import Link from "next/link";
import { CalendarDays, Store } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { useYard } from "./yard-provider";
import { ErrorMessage, safeNext } from "./yard-ui";
import type { Command } from "@/lib/yard-model";

export function YardAuth({ mode }: { mode: "signin" | "signup" | "verify" | "recover" | "reset" }) {
  const { data, act } = useYard();
  const router = useRouter();
  const sp = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [devLink, setDevLink] = useState("");

  const next = safeNext(sp.get("next"));
  const save = sp.get("save");
  const [intent, setIntent] = useState<"organizer" | "business">(() =>
    next.startsWith("/host") ? "business" : "organizer",
  );
  const effectiveNext =
    mode === "signup" && intent === "business"
      ? next.startsWith("/host")
        ? next
        : "/host/profile"
      : next;
  const continuation = new URLSearchParams({ next: effectiveNext });
  if (save) {
    continuation.set("save", save);
  }
  const suffix = `?${continuation}`;

  const copy = {
    signin: {
      title: "Welcome back",
      subtitle: "Sign in to save favorites and manage your event requests.",
    },
    signup: {
      title: "Create your Yard account",
      subtitle: "One account for planning events and managing your business.",
    },
    verify: {
      title: "Verify your email",
      subtitle: "Confirm your email address to finish setting up your account.",
    },
    recover: {
      title: "Reset your password",
      subtitle: "Enter your email and we’ll send you a recovery link.",
    },
    reset: {
      title: "Set a new password",
      subtitle: "Choose a strong password of at least 10 characters.",
    },
  }[mode];

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    const fields = new FormData(e.currentTarget);
    const email = String(fields.get("email") || "");
    const password = String(fields.get("password") || "");
    let command: Command;
    if (mode === "signup") {
      command = {
        action: "signup",
        name: String(fields.get("name")),
        email,
        password,
        next: effectiveNext,
        save: save || undefined,
      };
    } else if (mode === "signin") {
      command = { action: "signin", email, password };
    } else if (mode === "recover") {
      command = { action: "recover", email, next };
    } else if (mode === "reset") {
      command = { action: "reset", token: sp.get("token") || "", password };
    } else {
      command = sp.get("token")
        ? { action: "verify", token: sp.get("token") || "" }
        : { action: "resend", next, save: save || undefined };
    }
    try {
      const result = await act(command);
      if (result.message) {
        setMessage(result.message);
      }
      if (result.developmentLink) {
        setDevLink(`${result.developmentLink}&${continuation}`);
      }
      if (result.href && !(result.developmentLink && mode === "signup")) {
        if (
          (mode === "signin" && result.href !== "/verify-email") ||
          (mode === "verify" && result.href)
        ) {
          if (save && !data?.user?.saved.includes(save)) {
            await act({ action: "save", id: save, ensure: true });
          }
          router.push(next);
        } else {
          router.push(result.href + suffix);
        }
        router.refresh();
      }
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main-content" className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <header className="auth-card-header">
          <h1 id="auth-title">{copy.title}</h1>
          <p>{copy.subtitle}</p>
        </header>

        {next !== "/account" ? (
          <p className="yard-notice auth-continuation">
            Your selection stays saved. You’ll return to review it after signing in.
          </p>
        ) : null}

        <form onSubmit={(event) => void submit(event)} className="auth-form">
          {mode === "signup" ? (
            <div className="form-field">
              <span>What brings you to Yard?</span>
              <div className="auth-intent-grid" role="radiogroup" aria-label="Account purpose">
                <button
                  type="button"
                  role="radio"
                  aria-checked={intent === "organizer"}
                  className="auth-intent-option"
                  onClick={() => setIntent("organizer")}
                >
                  <CalendarDays size={18} aria-hidden="true" />
                  <strong>Plan events</strong>
                  <small>Book venues &amp; rentals</small>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={intent === "business"}
                  className="auth-intent-option"
                  onClick={() => setIntent("business")}
                >
                  <Store size={18} aria-hidden="true" />
                  <strong>List my business</strong>
                  <small>Publish venues or gear</small>
                </button>
              </div>
            </div>
          ) : null}

          {mode === "signup" ? (
            <label className="form-field">
              <span>Full name</span>
              <input
                name="name"
                autoComplete="name"
                placeholder="Your name"
                required
                minLength={2}
              />
            </label>
          ) : null}

          {["signin", "signup", "recover"].includes(mode) ? (
            <label className="form-field">
              <span>Email</span>
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </label>
          ) : null}

          {["signin", "signup", "reset"].includes(mode) ? (
            <div className="form-field">
              <div className="auth-field-label-row">
                <label htmlFor="auth-password">
                  Password{mode !== "signin" ? " (10+ characters)" : ""}
                </label>
                {mode === "signin" ? (
                  <Link className="text-link auth-forgot-link" href={`/forgot-password${suffix}`}>
                    Forgot password?
                  </Link>
                ) : null}
              </div>
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                placeholder={mode === "signin" ? "Enter your password" : "Create a password"}
                minLength={mode === "signin" ? 1 : 10}
                maxLength={128}
                required
              />
            </div>
          ) : null}

          {mode === "verify" ? (
            <p className="auth-verify-copy">
              {sp.get("token")
                ? "Confirm this email address to continue to Yard."
                : "Check your inbox for a verification link. Links expire after 30 minutes."}
            </p>
          ) : null}

          {mode === "signup" ? (
            <p className="fine-print auth-terms">
              By creating an account, you agree to our <Link href="/terms">Terms</Link> and
              acknowledge our <Link href="/privacy">Privacy Policy</Link>.
            </p>
          ) : null}

          <ErrorMessage message={error} />
          {message ? (
            <p className="auth-status" role="status">
              {message}
            </p>
          ) : null}

          <button type="submit" className="primary-button auth-submit" disabled={busy}>
            {busy
              ? "Please wait…"
              : {
                  signin: "Sign in",
                  signup: "Create account",
                  verify: sp.get("token")
                    ? "Verify email & continue"
                    : "Resend verification email",
                  recover: "Send reset instructions",
                  reset: "Save new password",
                }[mode]}
          </button>

          {devLink ? (
            <div className="development-email">
              <strong>Local development email</strong>
              <p>Email delivery isn’t configured on this computer.</p>
              <Link className="text-link" href={devLink}>
                Open {mode === "recover" ? "password reset" : "verification"} link
              </Link>
            </div>
          ) : null}
        </form>

        <footer className="auth-card-footer">
          {mode === "signin" ? (
            <p>
              New to Yard?{" "}
              <Link className="text-link" href={`/sign-up${suffix}`}>
                Create an account
              </Link>
            </p>
          ) : (
            <p>
              Already have an account?{" "}
              <Link className="text-link" href={`/sign-in${suffix}`}>
                Sign in
              </Link>
            </p>
          )}
        </footer>
      </section>
    </main>
  );
}
