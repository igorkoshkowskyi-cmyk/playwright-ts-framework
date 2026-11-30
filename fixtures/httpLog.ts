import { test as base, type Page } from '@playwright/test';
import { HttpLog, type HttpExchange } from '../utils/HttpLog';

const BODY_NOT_AVAILABLE = '(the body is not available)';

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
        // the body comes after the headers, and a page that has moved on no longer has it
        bodyReads.push(
            response.text().then(
                (text) => {
                    exchange.responseBody = parseBody(text);
                },
                () => {
                    exchange.responseBody = BODY_NOT_AVAILABLE;
                }
            )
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

    // the built-in page, with its API exchanges recorded
    page: async ({ page, httpLog }, use) => {
        const bodiesRead = recordPageExchanges(page, httpLog);
        await use(page);
        await bodiesRead();
    },
});
