# Frontend SEBATIK

Antarmuka React JavaScript untuk dasbor ISV–IUP. Konteks produk dan desain berlaku dari [root](../README.md), [PRODUCT](../PRODUCT.md), [DESIGN](../DESIGN.md).

## Setup

Node 22 yang memenuhi engines lock (jsdom ^22.22.2), pnpm 9 sesuai CI. Setelah backend/schema/seed disiapkan melalui [pengembangan](../docs/development.md):

```sh
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

Vite bind 127.0.0.1, default port 5173, proxy /api ke FastAPI 8000. Build dist dilayani backend/Docker; source tidak memakai TypeScript. Versi resolved dari pnpm-lock.yaml, bukan latest pada manifest.

## Perintah

| Script package.json | Fungsi |
|---|---|
| pnpm dev | vite --host 127.0.0.1 |
| pnpm build | vite build |
| pnpm test | vitest run |
| pnpm lint | eslint src |
| pnpm format | prettier --write src |
| pnpm format:check | prettier --check src |

## Rujukan

[AGENTS](../AGENTS.md), [API](../docs/api.md), [arsitektur](../docs/architecture.md), [pengembangan](../docs/development.md), [UAT](../docs/pengujian/skenario-operasional.md). App.jsx/HashRouter dan lib/rute.js mengatur rute; pages memakai api/endpoints.js. api/client.js menangani refresh sekali saat 401 dan keluarSesi menghapus cookie. tokens.js/styles.css/theme.js sumber visual; data kosong/status wajib tetap punya label.

Skill lokal frontend/.claude/skills/ (impeccable/vercel-react-best-practices) dirawat manual; aturan/workflow root tetap berlaku.
