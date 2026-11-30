import { buildExpenseForm } from '../../data/builders';
import { expect, signedInAs, test } from '../../fixtures';

// Front-end behaviour on responses the real backend cannot easily give: page.route replaces them.
// Nothing here reaches the database, so the real end-to-end flows live in expenses.spec.ts.
// No beforeEach that opens the page: a mock of the first list load must be set before it.
test.describe('Expenses: mocked backend', { tag: '@expenses' }, () => {
    test('A failed save shows an error and keeps the form', async ({ app, page, currentUser }) => {
        await signedInAs(currentUser);

        await page.route('**/api/expenses', (route) =>
            route.request().method() === 'POST'
                ? route.fulfill({
                      status: 500,
                      json: { error: { code: 'internal', message: 'Something went wrong' } },
                  })
                : route.fallback()
        );
        await app.expensesPage.openPage();
        const form = buildExpenseForm();

        await test.step(`Submit "${form.title}" while the server responds with 500`, async () => {
            const response = await app.expensesPage.add(form);
            expect(response.status()).toBe(500);
        });

        await test.step('The page shows the save error', async () => {
            await expect(app.expensesPage.error).toHaveText(
                'Could not save the expense. Try again.'
            );
        });

        await test.step('The form keeps the entered title', async () => {
            await expect(app.expensesPage.titleInput).toHaveValue(form.title);
        });

        await test.step('The expense is not added to the list', async () => {
            await expect(app.expensesPage.item(form.title)).toHaveCount(0);
        });
    });

    test('An empty list shows the empty state', async ({ app, page, currentUser }) => {
        await signedInAs(currentUser);

        await page.route('**/api/expenses', (route) =>
            route.request().method() === 'GET'
                ? route.fulfill({ json: { items: [], totalCents: 0 } })
                : route.fallback()
        );

        await app.expensesPage.openPage();

        await expect(app.expensesPage.emptyState).toBeVisible();
        await expect(app.expensesPage.total).toHaveText('0.00');
    });

    test('Adding an expense with an invalid amount is stopped by the form without a request', async ({
        app,
        apiCalls,
        currentUser,
    }) => {
        await signedInAs(currentUser);

        await app.expensesPage.openPage();

        await test.step('Submit the form with a zero amount', async () => {
            await app.expensesPage.fillForm(buildExpenseForm({ amount: '0' }));
            await app.expensesPage.submit.click();
        });

        await test.step('The form asks for an amount greater than 0', async () => {
            await expect(app.expensesPage.error).toHaveText('Enter an amount greater than 0');
        });

        await test.step('No request is sent to the API', () => {
            expect(apiCalls).not.toContain('POST /api/expenses');
        });
    });
});
