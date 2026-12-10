import { transact } from "./yard-store";

/** Durable jobs survive a response/process failure; provider keys prevent duplicate delivery. */
export async function flushMail() {
  if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) {
    return;
  }
  const jobs = await transact((s) => {
    const pending = s.emailJobs.filter((j) => !j.sent && j.retryAt <= Date.now()).slice(0, 5);
    for (const job of pending) {
      job.retryAt = Date.now() + 60_000;
    }
    return structuredClone(pending);
  });
  for (const job of jobs) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(10_000),
        headers: {
          Authorization: "Bearer " + process.env.RESEND_API_KEY,
          "Content-Type": "application/json",
          "Idempotency-Key": "yard-update/" + job.id,
        },
        body: JSON.stringify({
          from: process.env.MAIL_FROM,
          to: [job.to],
          subject: job.subject,
          text: job.text,
        }),
      });
      if (!response.ok) {
        throw new Error("Email provider did not accept the update.");
      }
      await transact((s) => {
        const stored = s.emailJobs.find((j) => j.id === job.id);
        if (stored) {
          stored.sent = true;
        }
      });
    } catch {
      // Retain failed jobs for the next activity or authenticated worker retry.
      await transact((s) => {
        const stored = s.emailJobs.find((j) => j.id === job.id);
        if (stored) {
          stored.retryAt = Date.now() + 5 * 60_000;
        }
      });
    }
  }
}
