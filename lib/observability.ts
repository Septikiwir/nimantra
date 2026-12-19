/**
 * Observability ringan Batch 6 (audit B-07).
 *
 * - Log terstruktur satu baris JSON agar bisa dicari di log Vercel
 *   (filter teks event-nya, mis. "cron.notifications.failed").
 * - Alert opsional ke ALERT_WEBHOOK_URL (server-only): POST JSON
 *   { text } yang kompatibel Slack/Discord/Telegram-bot-relay.
 *   Tanpa env itu, alert hanya log — tidak ada layanan berbayar
 *   yang diasumsikan, dan tidak ada secret yang diminta di chat.
 * - Konteks disanitasi: kunci berbau secret/token/password dibuang,
 *   nilai dipotong, tidak pernah mengirim payload webhook/pembayaran
 *   mentah atau data pribadi tamu.
 * - Semua fungsi tidak pernah melempar: kegagalan alert tidak boleh
 *   menggagalkan cron/webhook yang sedang ditangani.
 */

const SENSITIVE_KEY = /(secret|token|password|authorization|cookie|api[_-]?key|pepper)/i;
const MAX_VALUE = 300;

export type LogContext = Record<string, unknown>;

function sanitize(context?: LogContext): LogContext {
  if (!context) return {};
  const out: LogContext = {};
  for (const [key, value] of Object.entries(context)) {
    if (SENSITIVE_KEY.test(key)) continue;
    if (value === null || value === undefined) continue;
    if (typeof value === "string") out[key] = value.slice(0, MAX_VALUE);
    else if (typeof value === "number" || typeof value === "boolean") out[key] = value;
    else out[key] = String(value).slice(0, MAX_VALUE);
  }
  return out;
}

export function logEvent(
  level: "info" | "warn" | "error",
  event: string,
  context?: LogContext
): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...sanitize(context),
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message.slice(0, MAX_VALUE);
  if (typeof error === "string") return error.slice(0, MAX_VALUE);
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === "string" ? message.slice(0, MAX_VALUE) : "unknown error";
}

/**
 * Catat error server + kirim alert bila ALERT_WEBHOOK_URL diatur.
 * `event` harus stabil dan bisa dicari, mis. "xendit.webhook.failed".
 */
export async function reportServerError(
  event: string,
  error: unknown,
  context?: LogContext
): Promise<void> {
  const message = errorMessage(error);
  const safe = sanitize(context);
  logEvent("error", event, { ...safe, message });

  const url = process.env.ALERT_WEBHOOK_URL?.trim();
  if (!url || !url.startsWith("https://")) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text: `[nimantra] ${event}: ${message}`,
        event,
        message,
        context: safe,
        ts: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Alert gagal tidak boleh menjatuhkan pemanggil; log di atas
    // tetap menjadi catatan yang bisa dicari.
    logEvent("warn", "observability.alert_failed", { forEvent: event });
  }
}
