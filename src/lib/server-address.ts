/**
 * Public address of the owner's VoiceWallet server (Sarvam and Gemini).
 * Set VITE_API_URL to its public address; without one, the server on this computer is used.
 */
const CURRENT = "http://localhost:8000";

export const SERVER_URL = (
  (import.meta.env["VITE_API_URL"] as string | undefined) || CURRENT
).replace(/\/$/, "");
