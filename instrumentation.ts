import { logEvent } from "./lib/observability";

/**
 * Error server yang tidak tertangkap route handler (render, RSC,
 * route) dicatat terstruktur agar kegagalan tidak senyap (B-07).
 * Hanya log — alert webhook dipakai jalur kritis eksplisit
 * (cron, webhook pembayaran) agar tidak banjir dari error render.
 */
export function onRequestError(
  error: unknown,
  request: { path?: string; method?: string },
  context: { routerKind?: string; routePath?: string; routeType?: string }
): void {
  const err = error as { message?: string; digest?: string };
  logEvent("error", "server.request_error", {
    message: err?.message || "unknown error",
    digest: err?.digest,
    path: request?.path,
    method: request?.method,
    routerKind: context?.routerKind,
    routePath: context?.routePath,
    routeType: context?.routeType,
  });
}
