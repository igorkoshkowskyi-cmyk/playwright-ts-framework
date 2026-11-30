import { mergeTests } from '@playwright/test';
import { test as apiTest } from './api';
import { test as appTest } from './app';

/** The one test object every spec imports: accounts, API, DB, cleanup and page objects. */
export const test = mergeTests(apiTest, appTest);

/** Playwright's expect with the custom matchers toMatchSchema and toFailWithApiError. */
export { expect } from './expect';

/** The first step of a test that runs with the worker's session: names the account. */
export { signedInAs } from './steps';
