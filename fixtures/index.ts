import { mergeTests } from '@playwright/test';
import { test as apiTest } from './api';
import { test as appTest } from './app';

/** The one test object every spec imports: accounts, API, DB, cleanup and page objects. */
export const test = mergeTests(apiTest, appTest);

/**
 * Playwright's expect with the custom matchers toMatchSchema, toFailWithApiError and
 * toBeApiError; outcomeOf takes the outcome of a call for the last one.
 */
export { expect, outcomeOf } from './expect';

/**
 * For step titles: signedInAs is the first step of a test that runs with the worker's session,
 * fieldsOf turns the values of a data-driven row into text.
 */
export { fieldsOf, signedInAs } from './steps';
