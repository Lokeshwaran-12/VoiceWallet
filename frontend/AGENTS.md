<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Ledger data (entries, parties, voice language) lives in the browser through `src/lib/store.ts`; routes read it with `useLedger()` and never touch localStorage directly. Why: the uploaded app was local-first and SSR needs one hydration-safe reader.
- Money maths and speech-to-entry parsing are pure functions in `src/lib/ledger.ts` and `src/lib/parse.ts`, covered by `src/test/ledger.test.ts`. Why: they are the rules the owner cares about.
- The owner's Sarvam/Gemini server is reached through `ask()` in `src/lib/api.ts` (proxied by `src/routes/api/voicewallet.$action.ts`, stateless actions only). Stored ledger data and phone calls go `direct()` from the browser and are never proxied. Why: the server only accepts listed browser addresses, and an open proxy would expose names, numbers and calling.
- Every server feature has an on-device fallback, and the screen names a Sarvam product only when it really answered. Why: the server is a temporary tunnel.
- AI-written insights pass `trustedLines()` before display. Why: the model invents sums that contradict the charts.
- App pages sit under the pathless `src/routes/_workspace` layout (nav + recorder); `/` is the marketing page with its own header.
