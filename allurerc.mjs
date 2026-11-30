import { defineConfig } from 'allure';

// The number of tests in a full run: every project, both shards. Raise it when tests are added.
const FULL_RUN_TESTS = 85;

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
    // The gate catches what the test jobs cannot see themselves: tests that silently stopped
    // running, through a wrong grep, a skipped project or a lost shard. Failed tests are not a rule
    // here: they already fail the test job, and a failed gate would keep the report of a red run
    // from being published. It is for the full run only, so CI switches it on (tests.yml); a local
    // run of a few tests and the load-test report are built without it.
    qualityGate: {
        enabled: process.env.QUALITY_GATE === 'true',
        rules: [{ minTestsCount: FULL_RUN_TESTS }],
    },
});
