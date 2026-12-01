import { buildUntypedUser, buildUser } from '../../data/builders';
import { PROTECTED_CALLS } from '../../data/cases/protectedCalls';
import { INVALID_REGISTRATIONS, VALID_REGISTRATIONS } from '../../data/cases/registration';
import {
    ACCEPTED_CREDENTIALS,
    API_ONLY_WRONG_CREDENTIALS,
    EMPTY_CREDENTIALS,
    WRONG_CREDENTIALS,
} from '../../data/cases/signIn';
import { expect, fieldsOf, outcomeOf, signedInAs, test } from '../../fixtures';

test.describe('Auth API: registration', { tag: '@registration' }, () => {
    test(
        'Registering creates a user and stores only a password hash',
        { tag: '@blocking' },
        async ({ anonApi, db, cleanup }) => {
            const input = buildUser();

            const user = await test.step(`Register a new user ${input.email}`, async () => {
                const created = await anonApi.auth.register(input);
                cleanup.add(() => db.users.deleteByEmail(input.email));
                return created;
            });

            await test.step('The response has the user without the password', () => {
                expect(user).toEqual({
                    id: expect.any(Number),
                    email: input.email,
                    name: input.name,
                });
            });

            await test.step('The database stores only a password hash', async () => {
                const row = await db.users.findByEmail(input.email);
                expect(row?.id).toBe(user.id);
                expect(row?.password_hash).not.toContain(input.password);
                expect(row?.password_hash).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
            });

            await test.step('The new user is signed in', async () => {
                const current = await anonApi.auth.currentUser();
                expect(current).toEqual(user);
            });
        }
    );

    test('Registering stores the email in lower case and the name without spaces around it', async ({
        anonApi,
        db,
        cleanup,
    }) => {
        const { name, email, password } = buildUser();
        cleanup.add(() => db.users.deleteByEmail(email));

        const user = await test.step(`Register "  ${name}  " with ${email.toUpperCase()}`, () =>
            anonApi.auth.register({
                name: `  ${name}  `,
                email: `  ${email.toUpperCase()}  `,
                password,
            }));

        await test.step('The response has the email in lower case and the trimmed name', () => {
            expect(user).toEqual({ id: expect.any(Number), email, name });
        });

        await test.step('The database stores the same values', async () => {
            const row = await db.users.findByEmail(email);
            expect(row).toMatchObject({ email, name });
        });
    });

    test('Registering with an email that is already taken is rejected', async ({
        anonApi,
        account,
    }) => {
        const outcome = await test.step(`Register again with ${account.email}`, () =>
            outcomeOf(anonApi.auth.register(account)));

        await test.step('The response is 409 email_taken on the field "email"', () => {
            expect(outcome).toBeApiError(409, 'email_taken', 'email');
        });
    });

    test('Registering with a taken email in another case is rejected', async ({
        anonApi,
        account,
    }) => {
        const sameEmail = account.email.toUpperCase();

        const outcome = await test.step(`Register again with ${sameEmail}`, () =>
            outcomeOf(anonApi.auth.register({ ...account, email: sameEmail })));

        await test.step('The response is 409 email_taken on the field "email"', () => {
            expect(outcome).toBeApiError(409, 'email_taken', 'email');
        });
    });

    // data-driven: one test per row, each names the field the API must reject
    for (const { name, input, field } of INVALID_REGISTRATIONS) {
        test(`Registering with ${name} is rejected`, async ({ anonApi, db, cleanup }) => {
            const user = buildUntypedUser(input);
            // only matters if the API wrongly accepts the input: the user must not stay behind
            cleanup.add(() => db.users.deleteByEmail(user.email));

            const outcome = await test.step(`Register with ${fieldsOf(input)}`, () =>
                outcomeOf(anonApi.auth.register(user)));

            await test.step(`The response is 400 validation on the field "${field}"`, () => {
                expect(outcome).toBeApiError(400, 'validation', field);
            });

            await test.step('No user is stored under that email', async () => {
                const row = await db.users.findByEmail(user.email);
                expect(row).toBeUndefined();
            });
        });
    }

    // data-driven: the same boundaries from the allowed side, each row must be accepted as it is
    for (const { name, input } of VALID_REGISTRATIONS) {
        test(`Registering with ${name} is accepted`, async ({ anonApi, db, cleanup }) => {
            const user = buildUser(input);
            cleanup.add(() => db.users.deleteByEmail(user.email));

            const created = await test.step(`Register with ${fieldsOf(input)}`, () =>
                anonApi.auth.register(user));

            await test.step('The response has the user as it was sent, without the password', () => {
                expect(created).toEqual({
                    id: expect.any(Number),
                    email: user.email,
                    name: user.name,
                });
            });
        });
    }
});

test.describe('Auth API: sign-in', { tag: '@login' }, () => {
    test(
        'Signing in returns the user and starts a session',
        { tag: '@blocking' },
        async ({ anonApi, account }) => {
            const user = await test.step(`Sign in as ${account.email}`, () =>
                anonApi.auth.login(account));

            await test.step('The response has the user without the password', () => {
                expect(user).toEqual({
                    id: expect.any(Number),
                    email: account.email,
                    name: account.name,
                });
            });

            await test.step('The session works: the API returns the same user', async () => {
                const current = await anonApi.auth.currentUser();
                expect(current).toEqual(user);
            });
        }
    );

    // data-driven: the email is matched without its case and the spaces around it
    for (const { name, credentials } of ACCEPTED_CREDENTIALS) {
        test(`Signing in with ${name} is accepted`, async ({ anonApi, account }) => {
            const { email, password } = credentials(account);

            const user = await test.step(`Sign in with the email "${email}"`, () =>
                anonApi.auth.login({ email, password }));

            await test.step(`The response has the user of ${account.email}`, () => {
                expect(user.email).toBe(account.email);
            });
        });
    }

    // data-driven: every wrong or empty pair gets the same response, so the API never tells
    // which part was wrong and cannot be used to find registered emails
    for (const { name, credentials } of [
        ...WRONG_CREDENTIALS,
        ...EMPTY_CREDENTIALS,
        ...API_ONLY_WRONG_CREDENTIALS,
    ]) {
        test(`Signing in with ${name} is rejected`, async ({ anonApi, account }) => {
            const sent = credentials(account);

            const outcome = await test.step(`Sign in with ${fieldsOf(sent)}`, () =>
                outcomeOf(anonApi.auth.login(sent)));

            await test.step('The response is 401 invalid_credentials', () => {
                expect(outcome).toBeApiError(401, 'invalid_credentials');
            });
        });
    }
});

test.describe('Auth API: sign-out', { tag: '@login' }, () => {
    // These tests sign in with a context of their own: the session of the worker's account, which
    // the other tests share, is never ended.
    test('Signing out ends the session', async ({ anonApi, account }) => {
        await test.step(`Sign in as ${account.email}`, () => anonApi.auth.login(account));

        await test.step('Sign out', () => anonApi.auth.logout());

        await test.step('The API asks to sign in again', async () => {
            await expect(anonApi.auth.currentUser()).toFailWithApiError(401, 'unauthorized');
        });
    });

    test('Signing out without a session is not an error', async ({ anonApi }) => {
        await test.step('Sign out', () => anonApi.auth.logout());

        await test.step('The API still asks to sign in', async () => {
            await expect(anonApi.auth.currentUser()).toFailWithApiError(401, 'unauthorized');
        });
    });

    test('A session of a deleted user is rejected', async ({ anonApi, db, cleanup }) => {
        const user = buildUser();

        await test.step(`Register ${user.email}, which signs the user in`, async () => {
            await anonApi.auth.register(user);
            cleanup.add(() => db.users.deleteByEmail(user.email));
        });

        await test.step('Delete the user from the database', () =>
            db.users.deleteByEmail(user.email));

        await test.step('The session no longer works', async () => {
            await expect(anonApi.auth.currentUser()).toFailWithApiError(401, 'unauthorized');
        });
    });
});

test.describe('Auth API: session required', () => {
    // data-driven: one test per protected endpoint, called without a session; each row carries
    // the tag of what its endpoint works with
    for (const { endpoint, tag, call } of PROTECTED_CALLS) {
        // the rule reads only string literals; the ProtectedCallTag type checks this tag instead
        // eslint-disable-next-line playwright/valid-test-tags
        test(
            `${endpoint} requires a session`,
            { tag },
            async ({ anonApi, api, expense, currentUser }) => {
                await signedInAs(currentUser);

                const outcome = await test.step(`Call ${endpoint} without a session`, () =>
                    outcomeOf(call(anonApi, expense)));

                await test.step('The response is 401 unauthorized', () => {
                    expect(outcome).toBeApiError(401, 'unauthorized');
                });

                // a rejected call must not have changed or deleted anything on the way
                await test.step('The expense stays as it was', async () => {
                    const stored = await api.expenses.getById(expense.id);
                    expect(stored).toEqual(expense);
                });
            }
        );
    }
});
