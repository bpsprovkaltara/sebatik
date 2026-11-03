# Frontend SEBATIK

Antarmuka React JavaScript untuk dasbor ISV–IUP. Konteks produk dan desain berlaku dari [root](../README.md), [PRODUCT](../PRODUCT.md), [DESIGN](../DESIGN.md).

## Setup

Bun 1.3.14 (`packageManager`; pnpm/npm ditolak `preinstall`) dan Node 24 untuk vitest/jsdom, dipin di `.node-version` root yang juga dibaca CI. Setelah backend/schema/seed disiapkan melalui [pengembangan](../docs/development.md):

```sh
cd frontend
bun install --frozen-lockfile
bun dev
```

Vite bind 127.0.0.1, default port 5173, proxy /api ke FastAPI 8000. Build dist dilayani backend/Docker; source tidak memakai TypeScript. Versi resolved dari bun.lock, bukan latest pada manifest.

## Perintah

| Script package.json | Fungsi |
|---|---|
| bun dev | bun --bun vite --host 127.0.0.1 |
| bun run build | bun --bun vite build |
| bun run test | vitest run (Node) |
| bun run test:coverage | vitest run --coverage (V8, ambang di vite.config.js) |
| bun run lint | eslint src, termasuk aturan uji @vitest/eslint-plugin |
| bun run typecheck | tsc -p jsconfig.json (checkJs) |
| bun run check | lint + typecheck + test |
| bun run format | prettier --write src |
| bun run format:check | prettier --check src |

## Rujukan

[AGENTS](../AGENTS.md), [API](../docs/api.md), [arsitektur](../docs/architecture.md), [pengembangan](../docs/development.md), [UAT](../docs/pengujian/skenario-operasional.md). App.jsx/HashRouter dan lib/rute.js mengatur rute; pages memakai api/endpoints.js. api/client.js menangani refresh sekali saat 401 dan keluarSesi menghapus cookie. tokens.js/styles.css/theme.js sumber visual; data kosong/status wajib tetap punya label.

Skill lokal frontend/.claude/skills/ (impeccable/vercel-react-best-practices) dirawat manual; aturan/workflow root tetap berlaku.
