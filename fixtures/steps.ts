import { test } from '@playwright/test';
import type { User } from '../api/types';

/**
 * A line in the report that names whose session the test runs with. Call it first in the test
 * body: only steps of the body are listed at the top level, fixture steps go under Before Hooks.
 */
export async function signedInAs(user: Pick<User, 'email'>) {
    await test.step(`Signed in as ${user.email}`, () => undefined);
}
