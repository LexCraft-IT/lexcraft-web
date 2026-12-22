# «Collega la tua IA»

`/collega-app` is «Collega la tua IA» (`features/connections/ConnectAiAppPage`: the MCP address from `GET /api/oauth/connection` with
  «Copia», one card per client that connects today — `aiClients.ts`, the survey of 13 Oct 2026, with
  the clients our server refuses listed apart and why —, the personal-data notice (what a connected app reads: dossier
  names, entry titles and citations, notes, study cards and courses; no clients' personal data there, or only trusted AI apps — the owner,
  13 Oct 2026, in place of pseudonymisation; the consent page `/connect` carries the same notice), what a connected app can do, and
  `ConnectedAppsSection`, the same list Impostazioni shows; reached from the user menu. The page has two
  tabs, «LexCraft (web)» (`#lexcraft-web`, all of the above) and «LexCraft (app)» (`#lexcraft-app`, the desktop app's
  local server, `AppServerPanel`), then «mcp-legal-it» (`#mcp-legal-it`, a
  separate MCP server installed on the user's own computer, no account, drawn whatever the address says):
  `legalItClients.ts`, the same card shape (`ClientCard`, without the deletion line), uv first, Claude Desktop and
  Claude Code, the clients that cannot run it, the rest left to the README. Its privacy sentence is the owner's,
  word for word; it writes no version number (`releases/latest`, `legal-it-….mcpb`), links only to the repository
  and its latest release, names neither the licence nor Brocardi — `legalItClients.test.ts` reads the file and checks all of it).

## «Calcolatori per la tua IA»

`features/calculators/`, in the desktop app only, and only when the app ships them (`useCalculatorsShipped`): an older app shows no
entry and no section. Profiles add up, «Tutti» stands alone, and a switch moved by hand makes the choice «Scelta tua». Each change
is kept at once, in the order made; one that fails brings the page back to the last choice kept, never to what it hoped. The line on
top must keep saying that what is written to the AI reaches who provides it (lexcraft-core's spec
`2026-12-21-app-calculators-design.md`).
