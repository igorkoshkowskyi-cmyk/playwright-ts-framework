import { expect, signedInAs, test } from '../../fixtures';

// Tests tagged with a device run only in that device's project (grepInvert in the config).
// Tests without a device tag run on every device through the same page object methods.
test.describe('Responsive layout', () => {
    // every test starts on the page with one expense listed, as a row or a card of this layout
    test.beforeEach(async ({ app, expense }) => {
        await app.expensesPage.openPage();
        await expect(app.expensesPage.item(expense.title)).toBeVisible();
    });

    test(
        'Web shows the form and the account area, expenses as a table',
        { tag: ['@web', '@expenses'] },
        async ({ app, currentUser }) => {
            await signedInAs(currentUser);

            const expenses = app.expensesPage;

            await test.step('The form is on screen without a toggle', async () => {
                await expect(expenses.form).toBeVisible();
                await expect(expenses.newExpenseToggle).toBeHidden();
            });

            await test.step('The account area is on screen without a menu', async () => {
                await expect(expenses.userName).toBeVisible();
                await expect(expenses.menuToggle).toBeHidden();
            });

            await test.step('Expenses are a table', async () => {
                await expect(expenses.table).toBeVisible();
                await expect(expenses.cards).toBeHidden();
            });
        }
    );

    test(
        'Tablet opens the form with New expense, expenses as a table',
        { tag: ['@tablet', '@expenses'] },
        async ({ app, currentUser }) => {
            await signedInAs(currentUser);

            const expenses = app.expensesPage;

            await test.step('The form is hidden at first', async () => {
                await expect(expenses.form).toBeHidden();
            });

            await test.step('Open the form with New expense', () => expenses.openForm());

            await test.step('The form is on screen', async () => {
                await expect(expenses.form).toBeVisible();
            });

            await test.step('The account area is on screen', async () => {
                await expect(expenses.userName).toBeVisible();
            });

            await test.step('Expenses are a table', async () => {
                await expect(expenses.table).toBeVisible();
                await expect(expenses.cards).toBeHidden();
            });
        }
    );

    test(
        'Mobile shows expenses as cards and the account area in the menu',
        { tag: ['@mobile', '@expenses'] },
        async ({ app, account, currentUser }) => {
            await signedInAs(currentUser);

            const expenses = app.expensesPage;

            await test.step('Expenses are cards', async () => {
                await expect(expenses.cards).toBeVisible();
                await expect(expenses.table).toBeHidden();
            });

            await test.step('The account area is hidden', async () => {
                await expect(expenses.userName).toBeHidden();
            });

            await test.step('Open the account menu', () => expenses.openAccountMenu());

            await test.step(`The menu shows "${account.name}"`, async () => {
                await expect(expenses.userName).toHaveText(account.name);
            });
        }
    );

    test(
        'Signing out returns to the sign-in page on any layout',
        { tag: '@login' },
        async ({ app, page, currentUser }) => {
            await signedInAs(currentUser);

            await app.expensesPage.signOut();

            await expect(page).toHaveURL(/\/login$/);
        }
    );
});
