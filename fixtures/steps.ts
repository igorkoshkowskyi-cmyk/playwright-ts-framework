import { test } from '@playwright/test';
import type { User } from '../api/types';
import { HIDDEN, isSecret } from '../utils/secrets';

/**
 * A line in the report that names whose session the test runs with. Call it first in the test
 * body: only steps of the body are listed at the top level, fixture steps go under Before Hooks.
 */
export async function signedInAs(user: Pick<User, 'email'>) {
    await test.step(`Signed in as ${user.email}`, () => undefined);
}

// A longer text is cut in a step title and its length is named instead: the length is what such
// a case is about.
const LONGEST_TEXT_SHOWN = 40;
const CUT_TEXT_LENGTH = 10;

function fieldAsText(key: string, value: unknown): string {
    if (value === undefined) {
        return `no ${key}`;
    }
    if (isSecret(key)) {
        return `${key} ${HIDDEN}`;
    }
    if (typeof value === 'string' && value.length > LONGEST_TEXT_SHOWN) {
        return `${key} "${value.slice(0, CUT_TEXT_LENGTH)}…" of ${value.length} characters`;
    }
    return `${key} ${JSON.stringify(value)}`;
}

/**
 * The fields of a request body as the text of a step title: `title "", amountCents 0`. A field
 * that is left out reads `no title`, and a password is never shown.
 */
export function fieldsOf(body: object): string {
    const fields = Object.entries(body).map(([key, value]) => fieldAsText(key, value));
    return fields.length > 0 ? fields.join(', ') : 'an empty body';
}
