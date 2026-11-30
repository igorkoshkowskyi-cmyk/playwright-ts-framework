import { defineConfig } from 'allure';

export default defineConfig({
    name: 'Expense tracker: API, E2E and load tests',
    output: './allure-report',
    historyPath: './allure-history.jsonl',
    // One environment per Playwright project: the report can be switched between the API and each
    // screen size, and a test page compares the same test across the screens. The adapter writes
    // the project name into the parentSuite label; the pattern drops the E2E- prefix, so the
    // screens are shown under their device names: Web, Tablet, Mobile. A new project becomes an
    // environment by itself. The load tests write "Performance" there (perf/lib/summary.ts).
    dynamicEnvironments: { label: 'parentSuite', pattern: /^(?:E2E-)?(.+)$/ },
});
