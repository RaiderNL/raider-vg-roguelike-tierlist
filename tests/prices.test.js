import assert from 'node:assert/strict';
import test from 'node:test';
import { collectPrices, fetchSteamPrice } from '../scripts/update-prices.mjs';

test('Steam distinguishes transient HTTP errors from a successful response without a price', async () => {
    assert.deepEqual(await fetchSteamPrice('1', async () => ({ ok: false, status: 429 })), {
        temporaryError: 'HTTP 429'
    });
    assert.deepEqual(await fetchSteamPrice('1', async () => ({
        ok: true, json: async () => ({ 1: { success: true, data: { is_free: false } } })
    })), { price: { available: false, error: 'Цена отсутствует' } });
});

test('collectPrices keeps old entries for failed apps and replaces confirmed unavailable prices', async () => {
    const oldPrice = { available: true, finalFormatted: '100 ₽' };
    const noPrice = { available: false, error: 'Цена отсутствует' };
    const updated = await collectPrices(['1', '2', '3', '4'], { 1: oldPrice, 2: oldPrice }, {
        getPrice: async id => id === '1' ? { temporaryError: 'HTTP 429' } : { price: noPrice },
        delay: async () => {}, warn: () => {}
    });
    assert.deepEqual(updated, { 1: oldPrice, 2: noPrice, 3: noPrice, 4: noPrice });
});

test('collectPrices aborts an empty catalog or a widespread failure', async () => {
    await assert.rejects(collectPrices([], {}), /Steam App ID/);
    await assert.rejects(collectPrices(['1', '2', '3'], {}, {
        getPrice: async () => ({ temporaryError: 'HTTP 429' }),
        delay: async () => {}, warn: () => {}
    }), /цены не изменены/);
});
