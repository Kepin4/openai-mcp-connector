<p align="center"><img src="assets/logo.png" width="96" alt=""></p>

# OpenAI connector for Claude

Remote MCP server that gives Claude OpenAI image generation, image editing and document Q&A, plus a usage and cost dashboard. See [USAGE_RULES.md](USAGE_RULES.md).

Unofficial project, not affiliated with or endorsed by OpenAI or Anthropic.

## Tools

| Tool | Does | Cost |
|---|---|---|
| `generate_image` | new images and edits, custom sizes, transparent background | paid |
| `remove_bg` | transparent PNG | paid |
| `edit_region` | changes one rectangle, the rest stays as it was | paid |
| `ask_document` | answers about PDF, txt, md, csv, docx, xlsx, pptx | paid |
| `resize_convert` | resize, crop, png/jpg/webp | free |
| `get_usage` | calls today, your cost, credit left | free |
| `list_images` | your recent images | free |
| `create_upload_url` | one-time upload link | free |

## Dashboard

![The dashboard, filled with sample data](assets/dashboard.png)

Cost for the last 30 days by model, day and user, credit left, today's cap, and every call with its image. Server-rendered pages with no client-side JavaScript, light and dark. The preview shows sample data.

OpenAI has no API for the credit balance. Type the figure from OpenAI's Billing page into the dashboard once (and again after a top-up); it subtracts what the whole organization is billed after that. Needs `OPENAI_ADMIN_KEY`.

## OpenAI setup

1. Create a dedicated project (Settings → Organization → Projects) and set a budget alert.
2. Project key (`sk-proj-...`): <https://platform.openai.com/api-keys>, with that project selected.
3. Optional Admin key (`sk-admin-...`), for billed cost: <https://platform.openai.com/settings/organization/admin-keys>. Organization Owner only. Give it read-only usage access if offered.
4. Complete organization verification if OpenAI asks for it.

## Run

Needs Node 24 or newer.

```bash
npm ci
cp .env.example .env   # then fill it in
npm start              # or: npm run dev, which restarts on every save
```

`.env.example` explains each setting, including the daily cap (`MAX_IMAGES_PER_DAY`) and how long files are kept (`RETENTION_DAYS`).

| Path | Access |
|---|---|
| `/mcp` | `Authorization: Bearer <token>` |
| `/images/<id>.png`, `/files/<id>.<ext>` | anyone with the link |
| `/logo.png` | anyone |
| `/upload/<ticket>` | one-time link from `create_upload_url`, 10 minutes |
| `/` (dashboard), `/balance` | signed in at `/login` with `DASHBOARD_PASSWORD` |

A sign-in lasts 7 days, or until the server restarts. 10 wrong passwords from one address block it for 15 minutes.

Files attached in a Claude chat cannot reach a custom connector directly. Claude uploads them itself: it calls `create_upload_url` and sends the file from its code sandbox. That needs code execution on, and your domain allowed on claude.ai under Settings > Capabilities. Without it, only public https links work, and not with `edit_region` or `resize_convert`. 10 MB at most.

Images, uploads and the usage log are stored in `data/`. Back it up if you care about the history.

## Test with MCP Inspector

Inspector asks for Node 24.22.1 or newer (it also ran on 24.13.0).

```bash
TOKEN=...   # the part after "name:" in CONNECTOR_TOKENS
npx @modelcontextprotocol/inspector --cli http://localhost:8095/mcp --transport http \
  --header "Authorization: Bearer $TOKEN" --method tools/list

# Generates a real image (costs money)
npx @modelcontextprotocol/inspector --cli http://localhost:8095/mcp --transport http \
  --header "Authorization: Bearer $TOKEN" --method tools/call \
  --tool-name generate_image --tool-arg prompt="a red bicycle, flat illustration"

# Must be rejected with 401
curl -i -X POST http://localhost:8095/mcp
```

## Add to Claude

Claude needs a public HTTPS address (not set up here). Add a custom connector with URL `<PUBLIC_URL>/mcp` and request header `authorization` = `Bearer <token>`.

## Files

| File | What |
|---|---|
| `server.js` | config, MCP tools, HTTP routes |
| `openai.js` | OpenAI requests, models, prices |
| `db.js` | SQLite usage log, stored files |
| `uploads.js` | accepted file types, link checks |
| `image.js` | image processing with `sharp` |
| `dashboard.js`, `style.js` | dashboard and sign-in pages |

## License

[MIT](LICENSE)
