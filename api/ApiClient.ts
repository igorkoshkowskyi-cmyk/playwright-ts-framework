import type { APIRequestContext } from '@playwright/test';
import type { HttpLog } from '../utils/HttpLog';
import { HttpClient } from './http';
import { AuthApi } from './services/AuthApi';
import { ExpensesApi } from './services/ExpensesApi';

/** API container: one entry point to every service, so tests never build URLs or parse JSON. */
export class ApiClient {
    readonly auth: AuthApi;
    readonly expenses: ExpensesApi;

    /** With a log, every exchange of every service is recorded there. */
    constructor(request: APIRequestContext, log?: HttpLog) {
        const http = new HttpClient(request, log);
        this.auth = new AuthApi(http);
        this.expenses = new ExpensesApi(http);
    }
}
