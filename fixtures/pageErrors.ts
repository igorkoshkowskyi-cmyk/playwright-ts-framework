import type { Page } from '@playwright/test';
import { test as httpLogTest } from './httpLog';

// The browser writes this line itself for every response with a 4xx or 5xx status. Tests of
// rejected requests cause it on purpose, and the HTTP exchanges of the test already hold the
// status, so it is not an error of the page.
const FAILED_REQUEST_LINE = 'Failed to load resource';

/** Collects what goes wrong inside the page: exceptions nobody caught and errors it logs. */
function recordPageErrors(page: Page): readonly string[] {
    const errors: string[] = [];
    page.on('pageerror', (error) => {
        errors.push(`uncaught exception: ${error.message}`);
    });
    page.on('console', (message) => {
        if (message.type() === 'error' && !message.text().startsWith(FAILED_REQUEST_LINE)) {
            errors.push(`console error: ${message.text()}`);
        }
    });
    return errors;
}

export const test = httpLogTest.extend({
    // A scenario can get through while the page is broken underneath: a script throws, a handler
    // logs an error, and every step still passes. So a test also fails when its page had errors.
    page: async ({ page }, use) => {
        const errors = recordPageErrors(page);
        await use(page);
        if (errors.length > 0) {
            throw new Error(`The page had errors while the test ran:\n- ${errors.join('\n- ')}`);
        }
    },
});
