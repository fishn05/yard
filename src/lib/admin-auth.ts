const DEFAULT_ADMIN_EMAILS = ["charlesjadeargawanon@gmail.com"] as const;

export function isAdminEmail(email?: string | null): boolean {
  if (!email) {
    return false;
  }
  const normalized = email.trim().toLowerCase();
  const envEmails = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  return (
    DEFAULT_ADMIN_EMAILS.some((admin) => admin === normalized) || envEmails.includes(normalized)
  );
}
