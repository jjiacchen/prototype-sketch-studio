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
- A round's data travels in the link (`encodeGroove`/`decodeGroove` in `src/lib/groove.ts`); there is no backend. Why: two players on separate devices need no accounts or storage.
- Game rules (step timing, note mapping, scoring, link format) live in `src/lib/groove.ts` and are covered by `src/test/groove.test.ts`; sound lives in `src/lib/groove-audio.ts` and is called only from handlers/effects. Why: keeps rules testable and SSR-safe.
- Camera frames are analysed in the browser only and never sent anywhere. Why: privacy promise shown to players.
- Body tracking uses MediaPipe Pose (`@mediapipe/tasks-vision`, loaded in `src/lib/pose-tracker.ts` from a click handler; wasm and model come from CDN). Which hand plays and the nine-joint figure live in `src/lib/pose.ts`. Why: same library as the owner's air-orchestra prototype, and pose gives the figure shown as a hint.
