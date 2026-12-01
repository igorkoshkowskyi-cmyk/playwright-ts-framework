import { buildExpense, buildUntypedExpense, buildUser, unique } from '../../data/builders';
import { MISSING_EXPENSE_IDS, withId } from '../../data/cases/expenseIds';
import { INVALID_EXPENSES, TITLE_WITH_MARKUP, VALID_EXPENSES } from '../../data/cases/expenses';
import { EXPENSE_BY_ID_CALLS } from '../../data/cases/protectedCalls';
import { expect, fieldsOf, outcomeOf, signedInAs, test } from '../../fixtures';

test.describe('Expenses API', { tag: '@expenses' }, () => {
    test(
        'Creating an expense stores it for the current user',
        { tag: '@blocking' },
        async ({ api, db, currentUser, cleanup }) => {
            await signedInAs(currentUser);

            const input = buildExpense();

            const created =
                await test.step(`Create "${input.title}" for ${input.amountCents} cents`, async () => {
                    const expense = await api.expenses.create(input);
                    cleanup.add(() => api.expenses.delete(expense.id));
                    return expense;
                });

            await test.step('The response has the input, an id and a creation time', () => {
                expect(created).toEqual({
                    ...input,
                    id: expect.any(Number),
                    createdAt: expect.any(String),
                });
            });

            await test.step('The row is stored for the current user', async () => {
                const row = await db.expenses.findById(created.id);
                expect(row).toEqual({
                    id: created.id,
                    user_id: currentUser.id,
                    title: input.title,
                    amount_cents: input.amountCents,
                    category: input.category,
                    spent_on: input.spentOn,
                });
            });
        }
    );

    test('Getting an expense by id returns it', async ({ api, expense, currentUser }) => {
        await signedInAs(currentUser);

        const found = await test.step(`Get "${expense.title}" by its id`, () =>
            api.expenses.getById(expense.id));

        await test.step('The response is the expense as it was created', () => {
            expect(found).toEqual(expense);
        });
    });

    test('Updating an expense replaces the stored values', async ({
        api,
        db,
        expense,
        currentUser,
    }) => {
        await signedInAs(currentUser);

        const changes = buildExpense({ title: `${expense.title}-upd`, amountCents: 999 });

        const updated =
            await test.step(`Update the expense to "${changes.title}" for ${changes.amountCents} cents`, () =>
                api.expenses.update(expense.id, changes));

        await test.step('The response has the new values', () => {
            expect(updated).toEqual({ ...changes, id: expense.id, createdAt: expense.createdAt });
        });

        await test.step('The database has the new values', async () => {
            const row = await db.expenses.findById(expense.id);
            expect(row).toMatchObject({
                title: changes.title,
                amount_cents: 999,
            });
        });
    });

    test('Deleting an expense removes it', async ({ api, db, expense, currentUser }) => {
        await signedInAs(currentUser);

        await test.step(`Delete "${expense.title}"`, () => api.expenses.delete(expense.id));

        await test.step('The API no longer returns the expense', async () => {
            await expect(api.expenses.getById(expense.id)).toFailWithApiError(404, 'not_found');
        });

        await test.step('The row is removed from the database', async () => {
            const row = await db.expenses.findById(expense.id);
            expect(row).toBeUndefined();
        });
    });

    test('Deleting an expense twice responds with 404 the second time', async ({
        api,
        expense,
        currentUser,
    }) => {
        await signedInAs(currentUser);

        await test.step(`Delete "${expense.title}"`, () => api.expenses.delete(expense.id));

        const outcome = await test.step('Delete it again', () =>
            outcomeOf(api.expenses.delete(expense.id)));

        await test.step('The response is 404 not_found', () => {
            expect(outcome).toBeApiError(404, 'not_found');
        });
    });

    test('Listing expenses returns the newest first and the total of all of them', async ({
        api,
        db,
        cleanup,
        currentUser,
    }) => {
        await signedInAs(currentUser);

        // created oldest first, so the expected order is the reverse of the creation order
        const days = ['2026-01-10', '2026-01-20', '2026-01-30'];

        const created =
            await test.step(`Create an expense on each of ${days.join(', ')}`, async () => {
                const expenses = [];
                for (const spentOn of days) {
                    const expense = await api.expenses.create(buildExpense({ spentOn }));
                    cleanup.add(() => api.expenses.delete(expense.id));
                    expenses.push(expense);
                }
                return expenses;
            });

        const list = await test.step('List the expenses', () => api.expenses.list());

        await test.step('The new expenses come newest first', () => {
            const createdIds = new Set(created.map(({ id }) => id));
            const listed = list.items.filter(({ id }) => createdIds.has(id));
            expect(listed).toEqual([...created].reverse());
        });

        await test.step('The total is the sum the database has for this user', async () => {
            const totalCents = await db.expenses.totalCentsFor(currentUser.id);
            expect(list.totalCents).toBe(totalCents);
        });
    });

    test('Listing expenses of a new user returns an empty list', async ({
        anonApi,
        db,
        cleanup,
    }) => {
        const user = buildUser();

        await test.step(`Register ${user.email}, which signs the user in`, async () => {
            await anonApi.auth.register(user);
            cleanup.add(() => db.users.deleteByEmail(user.email));
        });

        const list = await test.step('List the expenses', () => anonApi.expenses.list());

        await test.step('The list is empty and the total is 0', () => {
            expect(list).toEqual({ items: [], totalCents: 0 });
        });
    });

    test('Listing expenses does not show the expenses of another user', async ({
        anonApi,
        db,
        cleanup,
        expense,
        currentUser,
    }) => {
        await signedInAs(currentUser);

        const stranger = buildUser();

        await test.step(`Sign up as another user ${stranger.email}`, async () => {
            await anonApi.auth.register(stranger);
            cleanup.add(() => db.users.deleteByEmail(stranger.email));
        });

        const list = await test.step('List the expenses as that user', () =>
            anonApi.expenses.list());

        await test.step(`"${expense.title}" is not in the list`, () => {
            const titles = list.items.map(({ title }) => title);
            expect(titles).not.toContain(expense.title);
        });
    });

    test('Creating an expense stores the title without the spaces around it', async ({
        api,
        cleanup,
        currentUser,
    }) => {
        await signedInAs(currentUser);

        const title = unique('Lunch');

        const created = await test.step(`Create an expense titled "  ${title}  "`, async () => {
            const expense = await api.expenses.create(buildExpense({ title: `  ${title}  ` }));
            cleanup.add(() => api.expenses.delete(expense.id));
            return expense;
        });

        await test.step(`The response has the title "${title}"`, () => {
            expect(created.title).toBe(title);
        });
    });

    test('Creating an expense keeps markup and SQL in the title as plain text', async ({
        api,
        db,
        cleanup,
        currentUser,
    }) => {
        await signedInAs(currentUser);

        const created =
            await test.step(`Create an expense titled ${TITLE_WITH_MARKUP}`, async () => {
                const expense = await api.expenses.create(
                    buildExpense({ title: TITLE_WITH_MARKUP })
                );
                cleanup.add(() => api.expenses.delete(expense.id));
                return expense;
            });

        await test.step('The response has the title character by character', () => {
            expect(created.title).toBe(TITLE_WITH_MARKUP);
        });

        await test.step('The database has the same title', async () => {
            const row = await db.expenses.findById(created.id);
            expect(row?.title).toBe(TITLE_WITH_MARKUP);
        });
    });

    // data-driven: the nearest allowed value of every boundary, each must be accepted as it is
    for (const { name, input } of VALID_EXPENSES) {
        test(`Creating an expense with ${name} is accepted`, async ({
            api,
            cleanup,
            currentUser,
        }) => {
            await signedInAs(currentUser);

            const expense = buildExpense(input);

            const created =
                await test.step(`Create an expense with ${fieldsOf(input)}`, async () => {
                    const stored = await api.expenses.create(expense);
                    cleanup.add(() => api.expenses.delete(stored.id));
                    return stored;
                });

            await test.step('The response has the input, an id and a creation time', () => {
                expect(created).toEqual({
                    ...expense,
                    id: expect.any(Number),
                    createdAt: expect.any(String),
                });
            });
        });
    }

    // data-driven: one test per row, each names the field the API must reject, and a rejected
    // request must leave the user's expenses as they were
    for (const { name, input, field } of INVALID_EXPENSES) {
        test(`Creating an expense with ${name} is rejected`, async ({ api, currentUser }) => {
            await signedInAs(currentUser);

            const before = await api.expenses.list();

            const outcome = await test.step(`Create an expense with ${fieldsOf(input)}`, () =>
                outcomeOf(api.expenses.create(buildUntypedExpense(input))));

            await test.step(`The response is 400 validation on the field "${field}"`, () => {
                expect(outcome).toBeApiError(400, 'validation', field);
            });

            await test.step('No expense is added', async () => {
                const after = await api.expenses.list();
                expect(after).toEqual(before);
            });
        });
    }

    // data-driven: updating follows the same rules as creating
    for (const { name, input, field } of INVALID_EXPENSES) {
        test(`Updating an expense with ${name} is rejected`, async ({
            api,
            expense,
            currentUser,
        }) => {
            await signedInAs(currentUser);

            const outcome =
                await test.step(`Update "${expense.title}" with ${fieldsOf(input)}`, () =>
                    outcomeOf(api.expenses.update(expense.id, buildUntypedExpense(input))));

            await test.step(`The response is 400 validation on the field "${field}"`, () => {
                expect(outcome).toBeApiError(400, 'validation', field);
            });

            await test.step('The expense stays as it was', async () => {
                const stored = await api.expenses.getById(expense.id);
                expect(stored).toEqual(expense);
            });
        });
    }

    // data-driven: every call that takes an id, with every kind of id that no expense has
    for (const { endpoint, call } of EXPENSE_BY_ID_CALLS) {
        for (const { name, id } of MISSING_EXPENSE_IDS) {
            test(`${endpoint} responds with 404 to ${name}`, async ({
                api,
                expense,
                currentUser,
            }) => {
                await signedInAs(currentUser);

                const outcome = await test.step(`Call ${endpoint} with the id ${id}`, () =>
                    outcomeOf(call(api, withId(expense, id))));

                await test.step('The response is 404 not_found', () => {
                    expect(outcome).toBeApiError(404, 'not_found');
                });
            });
        }
    }

    // data-driven: one test per call that takes an expense id, made by a signed-in user who does
    // not own the expense; 404, not 403, so the API does not reveal that the expense exists
    for (const { endpoint, call } of EXPENSE_BY_ID_CALLS) {
        test(`${endpoint} responds with 404 to another user`, async ({
            anonApi,
            api,
            db,
            cleanup,
            expense,
            currentUser,
        }) => {
            await signedInAs(currentUser);

            const stranger = buildUser();

            await test.step(`Sign up as another user ${stranger.email}`, async () => {
                // register signs anonApi in as the stranger
                await anonApi.auth.register(stranger);
                cleanup.add(() => db.users.deleteByEmail(stranger.email));
            });

            const outcome =
                await test.step(`Call ${endpoint} as that user for "${expense.title}"`, () =>
                    outcomeOf(call(anonApi, expense)));

            await test.step('The response is 404 not_found', () => {
                expect(outcome).toBeApiError(404, 'not_found');
            });

            await test.step('The expense stays as it was', async () => {
                const stored = await api.expenses.getById(expense.id);
                expect(stored).toEqual(expense);
            });
        });
    }
});

// Requests that no method of the API client can produce, sent through its HTTP client.
test.describe('Expenses API: requests it cannot serve', { tag: '@expenses' }, () => {
    test('A path that does not exist responds with 404', async ({ api, expense, currentUser }) => {
        await signedInAs(currentUser);

        const path = `/api/expenses/${expense.id}/attachments`;

        const outcome = await test.step(`Send GET ${path}`, () => outcomeOf(api.http.get(path)));

        await test.step('The response is 404 not_found', () => {
            expect(outcome).toBeApiError(404, 'not_found');
        });
    });

    test('A body that is not JSON is rejected', async ({ api, currentUser }) => {
        await signedInAs(currentUser);

        // cut off in the middle of the object
        const body = '{"title": "Lunch",';

        const before = await api.expenses.list();

        const outcome = await test.step(`Send POST /api/expenses with the body ${body}`, () =>
            outcomeOf(api.http.postText('/api/expenses', body)));

        await test.step('The response is 400 validation', () => {
            expect(outcome).toBeApiError(400, 'validation');
        });

        await test.step('No expense is added', async () => {
            const after = await api.expenses.list();
            expect(after).toEqual(before);
        });
    });
});
