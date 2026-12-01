import { HIDDEN, isSecret } from './secrets';

// The HTTP exchanges of one test, from its API clients and from the page. The httpLog fixture
// attaches them to the report when the test fails, so the cause is readable without a rerun.

export interface HttpExchange {
    /** Who sent the request: an API client of the test, or the page under test. */
    from: 'api client' | 'page';
    method: string;
    url: string;
    requestBody?: unknown;
    status: number;
    responseBody?: unknown;
}

/** A copy with every password replaced: the log goes into a report that is published. */
function withoutSecrets(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(withoutSecrets);
    }
    if (value !== null && typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value).map(([key, item]) => [
                key,
                isSecret(key) ? HIDDEN : withoutSecrets(item),
            ])
        );
    }
    return value;
}

export class HttpLog {
    private readonly exchanges: HttpExchange[] = [];

    add(exchange: HttpExchange) {
        this.exchanges.push(exchange);
    }

    get isEmpty(): boolean {
        return this.exchanges.length === 0;
    }

    /** The exchanges in the order they were sent, without passwords. */
    toJson(): string {
        return JSON.stringify(withoutSecrets(this.exchanges), null, 4);
    }
}
