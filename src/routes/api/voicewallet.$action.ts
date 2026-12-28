import { createFileRoute } from "@tanstack/react-router";
import { SERVER_URL } from "@/lib/server-address";

/**
 * Passes voice, receipt and question requests to the owner's server, which only accepts
 * browsers from its own list of addresses. Only these stateless actions go through: routes
 * that read stored people and phone numbers, or place calls, are deliberately left out.
 */
const ACTIONS: Record<string, string> = {
  transcribe: "/api/transcribe",
  extract: "/api/extract",
  "scan-receipt": "/api/scan-receipt",
  "health-score": "/api/health-score",
  ask: "/api/agent/ask",
  "ask-voice": "/api/agent/ask-voice",
};
const MAX_BYTES = 12 * 1024 * 1024;

const reply = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const fromThisApp = (request: Request) => {
  const site = request.headers.get("sec-fetch-site");
  return site === null || site === "same-origin";
};

export const Route = createFileRoute("/api/voicewallet/$action")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (params.action !== "status") return reply(404, { error: "Not found" });
        try {
          const res = await fetch(`${SERVER_URL}/`, { signal: AbortSignal.timeout(4000) });
          return reply(200, { up: res.ok });
        } catch {
          return reply(200, { up: false });
        }
      },
      POST: async ({ params, request }) => {
        const path = ACTIONS[params.action];
        if (!path) return reply(404, { error: "Not found" });
        if (!fromThisApp(request)) return reply(403, { error: "Not allowed" });
        const body = await request.arrayBuffer();
        if (body.byteLength > MAX_BYTES) return reply(413, { error: "File is too large" });
        try {
          const res = await fetch(`${SERVER_URL}${path}`, {
            method: "POST",
            headers: { "Content-Type": request.headers.get("content-type") ?? "application/json" },
            body,
          });
          if (!res.ok) {
            console.error(`VoiceWallet server: ${path} answered ${res.status}`);
            return reply(502, { error: "The server could not do that" });
          }
          return new Response(res.body, {
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          });
        } catch (error) {
          console.error(`VoiceWallet server: ${path} unreachable`, error);
          return reply(502, { error: "The server is unreachable" });
        }
      },
    },
  },
});
