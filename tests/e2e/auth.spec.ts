import { buildUser } from '../../data/builders';
import { EMPTY_CREDENTIALS, WRONG_CREDENTIALS } from '../../data/cases/signIn';
import { expect, test } from '../../fixtures';

// these tests are about getting a session, so they start without one
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Sign in', { tag: '@login' }, () => {
    test.beforeEach(async ({ app }) => {
        await app.loginPage.openPage();
    });

    test(
        'Signing in opens the expenses page for the user',
        { tag: '@blocking' },
        async ({ app, account, page }) => {
            await test.step(`Sign in as ${account.email}`, async () => {
                const response = await app.loginPage.signIn(account.email, account.password);
                expect(response.status()).toBe(200);
            });

            await test.step('The expenses page opens', async () => {
                await expect(page).toHaveURL(/\/expenses$/);
            });

            await test.step('Open the account menu', () => app.expensesPage.openAccountMenu());

            await test.step(`The account area shows "${account.name}"`, async () => {
                await expect(app.expensesPage.userName).toHaveText(account.name);
            });
        }
    );

    // data-driven: one test per row of data/cases/signIn.ts, each rejected by the server
    for (const { name, credentials } of WRONG_CREDENTIALS) {
        test(`Signing in with ${name} shows an error and creates no session`, async ({
            app,
            account,
            context,
        }) => {
            const { email, password } = credentials(account);

            const response = await test.step(`Sign in with ${name} (${email})`, () =>
                app.loginPage.signIn(email, password));

            await test.step('The server responds with 401', () => {
                expect(response.status()).toBe(401);
            });

            await test.step('The form shows the sign-in error', async () => {
                await expect(app.loginPage.error).toHaveText('Invalid email or password');
            });

            await test.step('No session cookie is set', async () => {
                const cookieNames = (await context.cookies()).map((c) => c.name);
                expect(cookieNames).not.toContain('sid');
            });
        });
    }

    // data-driven: the form itself stops each row, so nothing reaches the server
    for (const { name, credentials } of EMPTY_CREDENTIALS) {
        test(`Signing in with ${name} is stopped by the form without a request`, async ({
            app,
            account,
            apiCalls,
        }) => {
            const { email, password } = credentials(account);

            await test.step(`Submit the form with ${name}`, async () => {
                await app.loginPage.fillCredentials(email, password);
                await app.loginPage.submit.click();
            });

            await test.step('The form asks for the email and the password', async () => {
                await expect(app.loginPage.error).toHaveText('Email and password are required');
            });

            await test.step('No sign-in request is sent', () => {
                expect(apiCalls).not.toContain('POST /api/auth/login');
            });
        });
    }
});

test.describe('Registration', { tag: '@registration' }, () => {
    test.beforeEach(async ({ app }) => {
        await app.registerPage.openPage();
    });

    test(
        'Registering opens the expenses page and stores the user in the database',
        { tag: '@blocking' },
        async ({ app, db, cleanup, page }) => {
            const user = buildUser();

            await test.step(`Register ${user.email} through the form`, async () => {
                const response = await app.registerPage.register(user);
                cleanup.add(() => db.users.deleteByEmail(user.email));
                expect(response.status()).toBe(201);
            });

            await test.step('The expenses page opens', async () => {
                await expect(page).toHaveURL(/\/expenses$/);
            });

            await test.step('Open the account menu', () => app.expensesPage.openAccountMenu());

            await test.step(`The account area shows "${user.name}"`, async () => {
                await expect(app.expensesPage.userName).toHaveText(user.name);
            });

            await test.step('The user is stored in the database', async () => {
                const row = await db.users.findByEmail(user.email);
                expect(row).toMatchObject({ name: user.name });
            });
        }
    );
});
