import { expect, test as setup } from '@playwright/test';
import * as allure from 'allure-js-commons';
import { ApiClient } from '../api/ApiClient';
import { ACCOUNTS, authFile } from '../fixtures/accounts';

// Runs before the API and E2E projects (dependencies in playwright.config.ts).
// Find-or-create every account from data/accounts.json, sign in, save the session file.
// One cookie file serves both the browser context and the API request context.
// Request contexts take baseURL from the config, so paths below are relative.

/**
 * Every CI shard prepares its own sessions, so the setup test runs once per shard. The shard
 * number keeps those runs apart in the Allure report, which reads the same test twice as a retry.
 */
async function nameShardInReport() {
    const { shard } = setup.info().config;
    if (shard) {
        await allure.parameter('Shard', `${shard.current}/${shard.total}`);
    }
}

setup('Register test accounts and save their sessions', async ({ playwright, baseURL }) => {
    await nameShardInReport();

    const probe = await playwright.request.newContext();
    const health = await probe.get('/health').catch(() => undefined);
    await probe.dispose();
    expect(
        health?.ok(),
        `The app is not reachable at ${baseURL}. Start it with "npm run env:up".`
    ).toBe(true);

    for (const account of ACCOUNTS) {
        const request = await playwright.request.newContext();
        const api = new ApiClient(request);
        await api.auth.ensureRegistered(account);
        await api.auth.login(account);
        // the saved session must really work, or every dependent test fails later and less clearly
        const profile = await api.auth.currentUser();
        expect(profile).toMatchObject({ email: account.email });
        await request.storageState({ path: authFile(account) });
        await request.dispose();
    }
});
