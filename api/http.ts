import type { APIRequestContext } from '@playwright/test';
import type { HttpLog } from '../utils/HttpLog';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

// What can be read safely from any error response, even one that breaks the contract;
// the contract itself is ApiErrorBody in types.ts and apiErrorSchema in schemas/apiErrorSchema.ts.
interface LooseErrorBody {
    error?: { code?: string; message?: string; field?: string };
}

/**
 * A non-2xx response, with the fields tests assert on: status, code and the invalid field.
 * The parsed body is kept as well, so a test can check it against the error schema.
 */
export class ApiError extends Error {
    override readonly name = 'ApiError';
    readonly code: string | undefined;
    readonly field: string | undefined;

    constructor(
        readonly status: number,
        readonly body: unknown,
        statusText: string
    ) {
        const error = (body as LooseErrorBody | undefined)?.error;
        super(`HTTP ${status} ${error?.code ?? 'unknown'}: ${error?.message ?? statusText}`);
        this.code = error?.code;
        this.field = error?.field;
    }
}

/**
 * The one place that sends a request: returns the parsed body of a 2xx response, or throws
 * ApiError. With a log, every exchange is recorded there, so a failed test can show them.
 */
export class HttpClient {
    constructor(
        private readonly request: APIRequestContext,
        private readonly log?: HttpLog
    ) {}

    get<T>(path: string): Promise<T> {
        return this.send<T>('GET', path);
    }

    post<T>(path: string, data?: unknown): Promise<T> {
        return this.send<T>('POST', path, data);
    }

    put<T>(path: string, data: unknown): Promise<T> {
        return this.send<T>('PUT', path, data);
    }

    async delete(path: string) {
        await this.send('DELETE', path);
    }

    /** Sends the text as it is, declared as JSON: for tests of bodies that are not valid JSON. */
    postText<T>(path: string, text: string): Promise<T> {
        return this.send<T>('POST', path, Buffer.from(text), {
            'content-type': 'application/json',
        });
    }

    private async send<T>(
        method: HttpMethod,
        path: string,
        data?: unknown,
        headers?: Record<string, string>
    ): Promise<T> {
        const response = await this.request.fetch(path, {
            method,
            data,
            ...(headers && { headers }),
        });
        const status = response.status();
        // 204 No Content has no body to parse
        const body: unknown =
            status === 204 ? undefined : await response.json().catch(() => undefined);
        this.log?.add({
            from: 'api client',
            method,
            url: response.url(),
            requestBody: Buffer.isBuffer(data) ? data.toString() : data,
            status,
            responseBody: body,
        });
        if (!response.ok()) {
            throw new ApiError(status, body, response.statusText());
        }
        return body as T;
    }
}

/** Cleanup helper: deleting something that is already gone is fine, any other error is not. */
export async function ignoreNotFound(action: Promise<unknown>) {
    try {
        await action;
    } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) {
            throw error;
        }
    }
}
