import type { APIRequestContext } from '@playwright/test';
import type { HttpLog } from '../utils/HttpLog';
import { HttpClient } from './http';
import { AuthApi } from './services/AuthApi';
import { ExpensesApi } from './services/ExpensesApi';

/** API container: one entry point to every service, so tests never build URLs or parse JSON. */
export class ApiClient {
    readonly auth: AuthApi;
    readonly expenses: ExpensesApi;
    /**
     * For what no service method gives: a path that does not exist, a broken body, and the status
     * of a response.
     */
    readonly http: HttpClient;

    /** With a log, every exchange of every service is recorded there. */
    constructor(request: APIRequestContext, log?: HttpLog) {
        this.http = new HttpClient(request, log);
        this.auth = new AuthApi(this.http);
        this.expenses = new ExpensesApi(this.http);
    }
}
