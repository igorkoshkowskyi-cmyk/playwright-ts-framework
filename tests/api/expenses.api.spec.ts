import { buildExpense, buildUser } from '../../data/builders';
import { EXPENSE_BY_ID_CALLS } from '../../data/cases/protectedCalls';
import { expect, signedInAs, test } from '../../fixtures';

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

        const found = await api.expenses.getById(expense.id);

        expect(found).toEqual(expense);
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

    test('Creating an expense with a non-positive amount is rejected', async ({
        api,
        currentUser,
    }) => {
        await signedInAs(currentUser);

        await expect(api.expenses.create(buildExpense({ amountCents: 0 }))).toFailWithApiError(
            400,
            'validation',
            'amountCents'
        );
    });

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

            await test.step('The call is rejected with 404', async () => {
                await expect(call(anonApi, expense)).toFailWithApiError(404, 'not_found');
            });

            await test.step('The expense stays as it was', async () => {
                const stored = await api.expenses.getById(expense.id);
                expect(stored).toEqual(expense);
            });
        });
    }
});
