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

/** A response as it came: the status and the parsed body, whatever the status is. */
export interface HttpResponse<T> {
    status: number;
    statusText: string;
    /** True for a 2xx status. */
    ok: boolean;
    /** What the caller expects on success; an error response has the error body here instead. */
    body: T;
}

/**
 * The one place that sends a request. The methods named after HTTP methods return the parsed body
 * of a 2xx response or throw ApiError; fetch returns any response as it came. With a log, every
 * exchange is recorded there, so a failed test can show them.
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

    /**
     * The response whatever its status, never an ApiError: for tests of the status itself, such
     * as the contract checks, which must tell a 201 from a 200.
     */
    async fetch<T>(
        method: HttpMethod,
        path: string,
        data?: unknown,
        headers?: Record<string, string>
    ): Promise<HttpResponse<T>> {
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
        return { status, statusText: response.statusText(), ok: response.ok(), body: body as T };
    }

    private async send<T>(
        method: HttpMethod,
        path: string,
        data?: unknown,
        headers?: Record<string, string>
    ): Promise<T> {
        const { status, statusText, ok, body } = await this.fetch<T>(method, path, data, headers);
        if (!ok) {
            throw new ApiError(status, body, statusText);
        }
        return body;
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
