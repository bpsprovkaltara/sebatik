# Local E2E tests

E2E uses headless Chromium with isolated profiles. Each test receives a test server on a free port, a fresh database and a separate browser context. The role matrix smoke (`test_e2e_peran.py`) shares one server per module and uses storage state from one login per test account. CI runs this directory on each PR except visual regression and uploads `tmp/e2e/` as `e2e-trace` on failure.

1. Install `pip install -r requirements-e2e.txt` and, if needed, `PLAYWRIGHT_SKIP_BROWSER_GC=1 python -m playwright install chromium`. The variable preserves browser cache builds used by other projects.
2. Run `cd frontend && bun run build && cd ..`; the test server serves `frontend/dist`.
3. Run `python -m pytest tests/e2e -v`. This directory is collected only when explicitly named; regular pytest and the CI backend job skip it.

CDP against the user's Chrome is available only when explicitly requested. Enable remote debugging at `chrome://inspect/#remote-debugging`, run `SEBATIK_E2E_CDP=auto python -m pytest tests/e2e -v`, and accept the debugging prompt. Auto mode reads the port and WebSocket path from the active profile's `DevToolsActivePort`. Disable remote debugging afterward.

Failures save screenshots, traces and video under `tmp/e2e/<test-name>/`; role-matrix login setup uses `tmp/e2e/status-masuk-<account>/`. Open traces with `python -m playwright show-trace <file.zip>`.

## Visual regression

```sh
python -m pytest tests/e2e/test_e2e_visual.py
```

After the new UI is explicitly approved, update baselines with:

```sh
SEBATIK_E2E_UPDATE_VISUAL=1 python -m pytest tests/e2e/test_e2e_visual.py
```

Baselines live in `tmp/e2e/visual/acuan/` and diffs exceeding 0.75% of pixels in `tmp/e2e/visual/selisih/`; both are Git-ignored. Tests use fresh data, desktop and mobile sizes, reduced motion and fixed time to avoid incidental footer-year changes.
