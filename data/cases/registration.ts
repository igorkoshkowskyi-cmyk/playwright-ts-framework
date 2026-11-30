import type { RegisterInput } from '../../api/types';

// The registration rules: a name of 1 to 50 characters, counted without the spaces around it; an
// email as name@domain.tld without spaces; a password of at least 8 characters. Each boundary is
// checked from both sides: the nearest value that must be rejected and the nearest one that must
// be accepted.

/** One row of a data-driven registration test: what to spoil and which field the API must name. */
export interface InvalidRegistration {
    name: string;
    /** Values of any type: a row may send what the types of the API client forbid. */
    input: Partial<Record<keyof RegisterInput, unknown>>;
    field: keyof RegisterInput;
}

/** Outside the rules: each row must be rejected on its own field. */
export const INVALID_REGISTRATIONS: readonly InvalidRegistration[] = [
    { name: 'an empty name', input: { name: '' }, field: 'name' },
    { name: 'a name of spaces only', input: { name: '   ' }, field: 'name' },
    { name: 'a name of 51 characters', input: { name: 'n'.repeat(51) }, field: 'name' },
    { name: 'a number as the name', input: { name: 123 }, field: 'name' },
    { name: 'no name', input: { name: undefined }, field: 'name' },

    // the email rows stay text: the test looks the user up by this email afterwards
    { name: 'an empty email', input: { email: '' }, field: 'email' },
    { name: 'an email without @', input: { email: 'not-an-email' }, field: 'email' },
    { name: 'an email with two @', input: { email: 'user@@example.test' }, field: 'email' },
    {
        name: 'an email without a dot in the domain',
        input: { email: 'user@example' },
        field: 'email',
    },
    {
        name: 'an email with a space inside',
        input: { email: 'us er@example.test' },
        field: 'email',
    },

    { name: 'an empty password', input: { password: '' }, field: 'password' },
    { name: 'a password of 7 characters', input: { password: 'Pass-07' }, field: 'password' },
    { name: 'a number as the password', input: { password: 12345678 }, field: 'password' },
    { name: 'no password', input: { password: undefined }, field: 'password' },
];

/** One row of a data-driven registration test: a value the API must accept. */
export interface ValidRegistration {
    name: string;
    input: Partial<RegisterInput>;
}

/** Just inside the rules: the shortest and the longest name, the shortest password. */
export const VALID_REGISTRATIONS: readonly ValidRegistration[] = [
    { name: 'a name of 1 character', input: { name: 'n' } },
    { name: 'a name of 50 characters', input: { name: 'n'.repeat(50) } },
    { name: 'a password of 8 characters', input: { password: 'Pass-008' } },
];
