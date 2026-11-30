import type { Expense } from '../../api/types';
import { buildExpenseForm } from '../../data/builders';
import { expect, signedInAs, test } from '../../fixtures';
import { formatCents } from '../../utils/money';

// Signed in through storageState: the worker's account session from the setup project.
test.describe('Expenses', { tag: '@expenses' }, () => {
    // Every test starts on the page with one expense already listed. The expense is requested
    // here, not in the tests: a test's own fixtures are set up after beforeEach, so it would be
    // created after the page has loaded and never be shown.
    test.beforeEach(async ({ app, expense }) => {
        await app.expensesPage.openPage();
        await expect(app.expensesPage.item(expense.title)).toBeVisible();
    });

    test(
        'Adding an expense lists it and stores it for the current user',
        { tag: '@blocking' },
        async ({ app, api, db, currentUser, cleanup }) => {
            await signedInAs(currentUser);

            const form = buildExpenseForm({ amount: '12.50' });

            const { created, request } =
                await test.step(`Add "${form.title}" for ${form.amount} through the form`, async () => {
                    const response = await app.expensesPage.add(form);
                    expect(response.status()).toBe(201);
                    const expense = (await response.json()) as Expense;
                    cleanup.add(() => api.expenses.delete(expense.id));
                    return { created: expense, request: response.request() };
                });

            await test.step('The page sent JSON with the amount in cents', () => {
                expect(request.headers()['content-type']).toContain('application/json');
                expect(request.postDataJSON()).toEqual({
                    title: form.title,
                    amountCents: 1250,
                    category: form.category,
                    spentOn: form.spentOn,
                });
            });

            await test.step(`The expense appears in the list with ${form.amount}`, async () => {
                await expect(app.expensesPage.item(form.title)).toContainText('12.50');
            });

            await test.step('The row is stored for the current user', async () => {
                const row = await db.expenses.findById(created.id);
                expect(row).toMatchObject({
                    user_id: currentUser.id,
                    amount_cents: 1250,
                    category: form.category,
                    spent_on: form.spentOn,
                });
            });
        }
    );

    test('Deleting an expense removes it from the page and the database', async ({
        app,
        db,
        expense,
        currentUser,
    }) => {
        await signedInAs(currentUser);

        await test.step(`Delete "${expense.title}" from the list`, async () => {
            const response = await app.expensesPage.delete(expense.title);
            expect(response.status()).toBe(204);
        });

        await test.step('The expense disappears from the page', async () => {
            await expect(app.expensesPage.item(expense.title)).toHaveCount(0);
        });

        await test.step('The row is removed from the database', async () => {
            const row = await db.expenses.findById(expense.id);
            expect(row).toBeUndefined();
        });
    });

    test('The total matches the sum stored in the database', async ({ app, db, currentUser }) => {
        await signedInAs(currentUser);

        const totalCents = await db.expenses.totalCentsFor(currentUser.id);

        await expect(app.expensesPage.total).toHaveText(formatCents(totalCents));
    });
});
