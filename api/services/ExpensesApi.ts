import { BaseApiService } from '../BaseApiService';
import type { HttpClient } from '../http';
import type { Expense, ExpenseInput, ExpenseList } from '../types';

export class ExpensesApi extends BaseApiService<ExpenseInput, Expense> {
    constructor(http: HttpClient) {
        super(http, '/api/expenses');
    }

    list(): Promise<ExpenseList> {
        return this.http.get<ExpenseList>(this.basePath);
    }
}
