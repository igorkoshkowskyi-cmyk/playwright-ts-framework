import { test as base, type Page, type Response } from '@playwright/test';
import { HttpLog, type HttpExchange } from '../utils/HttpLog';

const BODY_NOT_AVAILABLE = '(the body is not available)';
// long enough for a body that is on its way, short enough not to hold up a failed test
const BODY_READ_TIMEOUT_MS = 2_000;

/** JSON when the text is JSON, the text itself when it is not, undefined when there is none. */
function parseBody(text: string | null): unknown {
    if (!text) {
        return undefined;
    }
    try {
        return JSON.parse(text) as unknown;
    } catch {
        return text;
    }
}

/**
 * The body of a response, or a note when it cannot be read. The read is given a time limit: a
 * response cut off by a navigation may never deliver its body, and without the limit that read
 * would hang the teardown until the test timeout.
 */
async function readBody(response: Response): Promise<unknown> {
    let timer: NodeJS.Timeout | undefined;
    const gaveUp = new Promise<string>((resolve) => {
        timer = setTimeout(() => {
            resolve(BODY_NOT_AVAILABLE);
        }, BODY_READ_TIMEOUT_MS);
    });
    try {
        return await Promise.race([response.text().then(parseBody), gaveUp]);
    } catch {
        return BODY_NOT_AVAILABLE;
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Adds every API response the page receives to the log, mocked ones included.
 * Returns a wait for the response bodies that are still being read.
 */
function recordPageExchanges(page: Page, log: HttpLog): () => Promise<unknown> {
    const bodyReads: Promise<void>[] = [];
    page.on('response', (response) => {
        if (!new URL(response.url()).pathname.startsWith('/api/')) {
            return;
        }
        const request = response.request();
        const exchange: HttpExchange = {
            from: 'page',
            method: request.method(),
            url: response.url(),
            requestBody: parseBody(request.postData()),
            status: response.status(),
        };
        log.add(exchange);
        // the body comes after the headers
        bodyReads.push(
            readBody(response).then((body) => {
                exchange.responseBody = body;
            })
        );
    });
    return () => Promise.all(bodyReads);
}

export const test = base.extend<{ httpLog: HttpLog }>({
    // One log per test: the API clients and the page write into it, see fixtures/api.ts and the
    // page fixture below. A failed test gets it as an attachment; a passed one needs no evidence.
    httpLog: async ({}, use, testInfo) => {
        const log = new HttpLog();
        await use(log);
        if (testInfo.status !== testInfo.expectedStatus && !log.isEmpty) {
            await testInfo.attach('HTTP exchanges', {
                body: log.toJson(),
                contentType: 'application/json',
            });
        }
    },

    // The built-in page, with its API exchanges recorded. Only a failed test waits for the bodies
    // that are still being read: a passed one has no use for the log.
    page: async ({ page, httpLog }, use, testInfo) => {
        const bodiesRead = recordPageExchanges(page, httpLog);
        await use(page);
        if (testInfo.status !== testInfo.expectedStatus) {
            await bodiesRead();
        }
    },
});
