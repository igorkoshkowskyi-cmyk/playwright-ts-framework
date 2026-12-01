import { expenseListSchema, expenseSchema, userSchema } from '../../api/schemas';
import type { Expense, ExpenseList, User } from '../../api/types';
import { buildExpense, buildUser } from '../../data/builders';
import { expect, signedInAs, test } from '../../fixtures';

// Contract checks, one per endpoint: the exact status of a successful response, and a body that
// has exactly the shape of its JSON Schema in api/schemas/, with no missing, extra or mistyped
// field. These tests send their requests through api.http, because the services return the body
// alone and accept any 2xx status. Error responses are held to the error schema as well: every
// negative test checks it through toBeApiError or toFailWithApiError.
test.describe('API contract', () => {
    test(
        'POST /api/auth/register responds with 201 and a user',
        { tag: '@registration' },
        async ({ anonApi, db, cleanup }) => {
            const input = buildUser();
            cleanup.add(() => db.users.deleteByEmail(input.email));

            const response = await test.step(`Register ${input.email}`, () =>
                anonApi.http.fetch<User>('POST', '/api/auth/register', input));

            await test.step('The status is 201', () => {
                expect(response.status).toBe(201);
            });

            await test.step('The body matches the user schema', () => {
                expect(response.body).toMatchSchema(userSchema);
            });
        }
    );

    test(
        'POST /api/auth/login responds with 200 and a user',
        { tag: '@login' },
        async ({ anonApi, account }) => {
            const { email, password } = account;

            const response = await test.step(`Sign in as ${email}`, () =>
                anonApi.http.fetch<User>('POST', '/api/auth/login', { email, password }));

            await test.step('The status is 200', () => {
                expect(response.status).toBe(200);
            });

            await test.step('The body matches the user schema', () => {
                expect(response.body).toMatchSchema(userSchema);
            });
        }
    );

    test(
        'POST /api/auth/logout responds with 204 and no body',
        { tag: '@login' },
        async ({ anonApi, account }) => {
            // a session of its own: the one the worker's tests share is never ended
            await test.step(`Sign in as ${account.email}`, () => anonApi.auth.login(account));

            const response = await test.step('Sign out', () =>
                anonApi.http.fetch('POST', '/api/auth/logout'));

            await test.step('The status is 204', () => {
                expect(response.status).toBe(204);
            });

            await test.step('The response has no body', () => {
                expect(response.body).toBeUndefined();
            });
        }
    );

    test(
        'GET /api/me responds with 200 and a user',
        { tag: '@login' },
        async ({ api, currentUser }) => {
            await signedInAs(currentUser);

            const response = await test.step('Get the signed-in user', () =>
                api.http.fetch<User>('GET', '/api/me'));

            await test.step('The status is 200', () => {
                expect(response.status).toBe(200);
            });

            await test.step('The body matches the user schema', () => {
                expect(response.body).toMatchSchema(userSchema);
            });
        }
    );

    test(
        'POST /api/expenses responds with 201 and an expense',
        { tag: '@expenses' },
        async ({ api, cleanup, currentUser }) => {
            await signedInAs(currentUser);

            const input = buildExpense();

            const response =
                await test.step(`Create "${input.title}" for ${input.amountCents} cents`, async () => {
                    const created = await api.http.fetch<Expense>('POST', '/api/expenses', input);
                    cleanup.add(() => api.expenses.delete(created.body.id));
                    return created;
                });

            await test.step('The status is 201', () => {
                expect(response.status).toBe(201);
            });

            await test.step('The body matches the expense schema', () => {
                expect(response.body).toMatchSchema(expenseSchema);
            });
        }
    );

    test(
        'GET /api/expenses/:id responds with 200 and an expense',
        { tag: '@expenses' },
        async ({ api, expense, currentUser }) => {
            await signedInAs(currentUser);

            const response = await test.step(`Get "${expense.title}" by its id`, () =>
                api.http.fetch<Expense>('GET', `/api/expenses/${expense.id}`));

            await test.step('The status is 200', () => {
                expect(response.status).toBe(200);
            });

            await test.step('The body matches the expense schema', () => {
                expect(response.body).toMatchSchema(expenseSchema);
            });
        }
    );

    test(
        'PUT /api/expenses/:id responds with 200 and an expense',
        { tag: '@expenses' },
        async ({ api, expense, currentUser }) => {
            await signedInAs(currentUser);

            const changes = buildExpense();

            const response =
                await test.step(`Update "${expense.title}" to "${changes.title}"`, () =>
                    api.http.fetch<Expense>('PUT', `/api/expenses/${expense.id}`, changes));

            await test.step('The status is 200', () => {
                expect(response.status).toBe(200);
            });

            await test.step('The body matches the expense schema', () => {
                expect(response.body).toMatchSchema(expenseSchema);
            });
        }
    );

    test(
        'DELETE /api/expenses/:id responds with 204 and no body',
        { tag: '@expenses' },
        async ({ api, expense, currentUser }) => {
            await signedInAs(currentUser);

            const response = await test.step(`Delete "${expense.title}"`, () =>
                api.http.fetch('DELETE', `/api/expenses/${expense.id}`));

            await test.step('The status is 204', () => {
                expect(response.status).toBe(204);
            });

            await test.step('The response has no body', () => {
                expect(response.body).toBeUndefined();
            });
        }
    );

    test(
        'GET /api/expenses responds with 200, the items and their total',
        { tag: '@expenses' },
        async ({ api, expense, currentUser }) => {
            await signedInAs(currentUser);

            const response = await test.step('List the expenses', () =>
                api.http.fetch<ExpenseList>('GET', '/api/expenses'));

            await test.step('The status is 200', () => {
                expect(response.status).toBe(200);
            });

            // the list is not empty, so the schema of its items is checked too
            await test.step(`The list has "${expense.title}"`, () => {
                const ids = response.body.items.map((item) => item.id);
                expect(ids).toContain(expense.id);
            });

            await test.step('The body matches the expense list schema', () => {
                expect(response.body).toMatchSchema(expenseListSchema);
            });
        }
    );
});
