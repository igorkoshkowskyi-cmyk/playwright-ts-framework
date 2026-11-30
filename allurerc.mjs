import { defineConfig } from 'allure';

// The number of tests in a full run: every project, both shards. Raise it when tests are added.
const FULL_RUN_TESTS = 85;

// The tests a release cannot go without: signing in, registering and adding an expense through
// the page, each on three screens, plus registering and creating an expense through the API.
// Specs mark them with the @blocking tag, which the adapter writes as a tag label.
const BLOCKING_RESULTS = 11;
const isBlocking = ({ labels }) =>
    labels.some((label) => label.name === 'tag' && label.value === 'blocking');

// The Graphs page. Allure draws sixteen charts by default, and most of them need labels these
// tests do not have (severity, epic, feature, story, layer), so they come out empty. These are
// the ones this suite fills. The last two are empty on a green run: they say what changed between
// runs and on which device the problems are.
const GRAPHS = [
    { type: 'currentStatus', title: 'Current status' },
    { type: 'statusDynamics', title: 'Status by run' },
    { type: 'testBaseGrowthDynamics', title: 'Tests added and removed by run' },
    { type: 'durations', title: 'Test durations', groupBy: 'none' },
    { type: 'durationDynamics', title: 'Run duration and the speedup from parallel workers' },
    {
        type: 'stabilityDistribution',
        title: 'Stability by test group',
        groupBy: 'label-name:subSuite',
        skipStatuses: ['skipped', 'unknown'],
        threshold: 90,
    },
    { type: 'statusTransitions', title: 'Status changes between runs' },
    { type: 'problemsDistribution', title: 'Problems by environment', by: 'environment' },
];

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
    plugins: {
        awesome: {
            options: {
                // The tree goes describe, test: a reader looks for a feature, not for a file.
                // The default puts the repository name and the spec file above them.
                groupBy: ['subSuite'],
                charts: GRAPHS,
            },
        },
    },
    // The gate answers one question: may this build go further? Any failed test makes its test
    // job red, but only two things fail the gate. A full run that lost tests, through a wrong
    // grep, a skipped project or a lost shard: the test jobs cannot see that themselves. And a
    // blocking test that failed or did not run at all. A failure of any other test is work to do,
    // not a stop. The gate is for the full run only, so CI switches it on (tests.yml); a local run
    // of a few tests and the load-test report are built without it.
    qualityGate: {
        enabled: process.env.QUALITY_GATE === 'true',
        rules: [
            { id: 'full-run', minTestsCount: FULL_RUN_TESTS },
            {
                id: 'blocking-tests',
                filter: isBlocking,
                minTestsCount: BLOCKING_RESULTS,
                maxFailures: 0,
            },
        ],
    },
});
