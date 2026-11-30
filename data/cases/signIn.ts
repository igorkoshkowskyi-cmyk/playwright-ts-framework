import type { Credentials } from '../../api/types';

/** One row of a data-driven sign-in test: the case name and how to spoil the account's credentials. */
export interface CredentialsCase {
    name: string;
    credentials: (account: Credentials) => Credentials;
}

const UNKNOWN_EMAIL = 'nobody@example.test';
const WRONG_PASSWORD = 'Wrong-Passw0rd';

/** Filled in but wrong: the request reaches the server, which responds with 401. */
export const WRONG_CREDENTIALS: readonly CredentialsCase[] = [
    {
        name: 'an unknown email',
        credentials: ({ password }) => ({ email: UNKNOWN_EMAIL, password }),
    },
    {
        name: 'a wrong password',
        credentials: ({ email }) => ({ email, password: WRONG_PASSWORD }),
    },
    {
        name: 'an unknown email and a wrong password',
        credentials: () => ({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD }),
    },
];

/** Left empty: the page stops these before any request; the API responds to them with 401 too. */
export const EMPTY_CREDENTIALS: readonly CredentialsCase[] = [
    {
        name: 'an empty email',
        credentials: ({ password }) => ({ email: '', password }),
    },
    {
        name: 'an empty password',
        credentials: ({ email }) => ({ email, password: '' }),
    },
    {
        name: 'empty email and password',
        credentials: () => ({ email: '', password: '' }),
    },
];

/**
 * A request body that is not a pair of text values. The cast is here because the API client
 * takes credentials as text only, and the server must not trust that.
 */
const untyped = (body: Record<string, unknown>): Credentials => body as unknown as Credentials;

/**
 * Wrong in ways only a direct request can be. The API must respond to each as to any wrong pair,
 * with the same 401. The page has no row for these: its form cannot send them.
 */
export const API_ONLY_WRONG_CREDENTIALS: readonly CredentialsCase[] = [
    {
        name: 'the right password with spaces around it',
        credentials: ({ email, password }) => ({ email, password: ` ${password} ` }),
    },
    {
        name: 'a number as the email',
        credentials: ({ password }) => untyped({ email: 123, password }),
    },
    {
        name: 'a boolean as the password',
        credentials: ({ email }) => untyped({ email, password: true }),
    },
    { name: 'an empty body', credentials: () => untyped({}) },
];

/** The email is not case-sensitive and may come with spaces around it: these must sign in. */
export const ACCEPTED_CREDENTIALS: readonly CredentialsCase[] = [
    {
        name: 'the email in upper case',
        credentials: ({ email, password }) => ({ email: email.toUpperCase(), password }),
    },
    {
        name: 'spaces around the email',
        credentials: ({ email, password }) => ({ email: `  ${email}  `, password }),
    },
];
