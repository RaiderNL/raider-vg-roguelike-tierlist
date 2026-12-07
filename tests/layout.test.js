import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialLayout, moveGameToTier, normalizeLayout, createShareUrl, getStartLayout } from '../js/custom-tierlist.js';

const games = [{ ID: 'а' }, { ID: 'b' }, { ID: 'c' }, { ID: 'c' }];

test('layout keeps known placements, removes duplicate and unknown IDs and adds new games once', () => {
    const layout = normalizeLayout({ S: ['а', 'missing'], B: ['а'], REMOVED: ['b'] }, games);
    assert.deepEqual(layout.S, ['а']);
    assert.deepEqual(layout.B, []);
    assert.deepEqual(layout.REMOVED, ['b']);
    assert.deepEqual(layout.UNRANKED, ['c']);
    assert.deepEqual(createInitialLayout(games).UNRANKED, ['а', 'b', 'c']);
});

test('moves between tiers and within the same tier without mutating the original', () => {
    const initial = createInitialLayout(games);
    const reordered = moveGameToTier(initial, 'а', 'UNRANKED', 3);
    assert.deepEqual(reordered.UNRANKED, ['b', 'c', 'а']);
    assert.deepEqual(initial.UNRANKED, ['а', 'b', 'c']);
    const hidden = moveGameToTier(reordered, 'c', 'REMOVED');
    assert.deepEqual(hidden.UNRANKED, ['b', 'а']);
    assert.deepEqual(hidden.REMOVED, ['c']);
    assert.deepEqual(moveGameToTier(hidden, 'c', 'S').S, ['c']);
    assert.equal(moveGameToTier(initial, 'а', 'UNRANKED', 0), initial);
    assert.equal(moveGameToTier(initial, 'missing', 'S'), initial);
});

test('existing shared layout format still takes priority over local storage', t => {
    const previousWindow = globalThis.window;
    const storageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    globalThis.window = { location: { href: 'https://example.test/custom.html?tag=Deck&favoriteList=b' } };
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: () => JSON.stringify({ A: ['b'] })
    } });
    t.after(() => {
        if (previousWindow === undefined) delete globalThis.window;
        else globalThis.window = previousWindow;
        if (storageDescriptor) Object.defineProperty(globalThis, 'localStorage', storageDescriptor);
        else delete globalThis.localStorage;
    });

    const legacy = btoa(encodeURIComponent(JSON.stringify({ S: ['а'] })));
    const share = new URL(window.location.href);
    share.searchParams.set('layout', legacy);
    window.location.href = share.href;
    const opened = getStartLayout(games);
    assert.equal(opened.isShared, true);
    assert.deepEqual(opened.layout.S, ['а']);
    assert.deepEqual(opened.layout.A, []);
    assert.equal(new URL(createShareUrl(opened.layout)).searchParams.get('tag'), 'Deck');
});
