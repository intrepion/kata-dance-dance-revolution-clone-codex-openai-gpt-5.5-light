# Neon Step District authored coverage

From the repository root with Node 24:

```sh
npm ci --prefix .github/test-fixtures/neon-step-coverage --ignore-scripts
npm exec --prefix .github/test-fixtures/neon-step-coverage -- playwright install --only-shell chromium
npm run --prefix .github/test-fixtures/neon-step-coverage report
```

Opt-in Istanbul coverage of the only authored runtime module in real localhost
Chromium. Browser clock control makes manual timing, pause and autoplay
deterministic. An audio constructor alias exercises the legacy lookup path;
the test does not measure audio output. No runtime or CI gate changes.

On pull requests CI prints the authored coverage and shipped-browser results as an informational step. Add `-- --shipped` to check the committed bundle locally without instrumentation.
