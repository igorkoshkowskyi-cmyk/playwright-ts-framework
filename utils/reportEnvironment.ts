// What a run was made with, for the environment block of the Allure report: a report opened from
// GitHub Pages must say which build of the app and which browsers it describes.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { requireEnv } from './requireEnv';

const UNKNOWN = 'unknown';

interface PlaywrightPackage {
    version: string;
}

interface PlaywrightBrowsers {
    browsers: { name: string; browserVersion?: string }[];
}

const playwrightDir = dirname(require.resolve('playwright-core/package.json'));

/**
 * Reads a JSON file of the installed Playwright. browsers.json is not a public API, so a file
 * that is missing or has changed reads as empty: the report then says "unknown", and the run
 * itself is not affected.
 */
function readPlaywrightJson<T>(file: string): Partial<T> {
    try {
        return JSON.parse(readFileSync(join(playwrightDir, file), 'utf8')) as Partial<T>;
    } catch {
        return {};
    }
}

/** Name and value pairs as the report shows them. */
export function reportEnvironment(baseURL: string): Record<string, string> {
    const { version } = readPlaywrightJson<PlaywrightPackage>('package.json');
    // Playwright pins one build of every browser: these are the builds the projects run on
    const { browsers = [] } = readPlaywrightJson<PlaywrightBrowsers>('browsers.json');
    const browserVersion = (name: string): string =>
        browsers.find((browser) => browser.name === name)?.browserVersion ?? UNKNOWN;

    return {
        'App URL': baseURL,
        // the same variable docker compose and the CI service container take the image from
        'App image': requireEnv('APP_IMAGE'),
        'Node.js': process.version,
        Playwright: version ?? UNKNOWN,
        Chromium: browserVersion('chromium'),
        WebKit: browserVersion('webkit'),
    };
}
