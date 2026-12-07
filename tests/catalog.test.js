import assert from 'node:assert/strict';
import test from 'node:test';
import { compareGamesByOrder, parseGameCatalog } from '../js/data.js';
import { getSteamAppIdFromGame } from '../js/steam-app-id.js';
import { gameMatchesFilters, readFilters, urlWithFilters } from '../js/filters.js';

test('catalog accepts BOM, quoted commas, escaped quotes and multi-line cells', () => {
    const csv = '\uFEFFID,Name,Description,Steam Link\r\n' +
        'a,"Hello, game","First ""line""\r\nSecond line",https://store.steampowered.com/app/123/\r\n' +
        'a,Duplicate,,\r\n,Lookup only,,\r\n';
    const [game, extra] = parseGameCatalog(csv);
    assert.equal(extra, undefined);
    assert.equal(game.Name, 'Hello, game');
    assert.equal(game.Description, 'First "line"\r\nSecond line');
    assert.equal(getSteamAppIdFromGame(game), '123');
});

test('catalog rejects missing/duplicate required headers and unfinished quoted cells', () => {
    assert.throws(() => parseGameCatalog('ID,Name\na,Game'), /Steam Link/);
    assert.throws(() => parseGameCatalog('ID,Name,ID,Steam Link'), /ID/);
    assert.throws(() => parseGameCatalog('ID,Name,Steam Link\na,"Game'), /кавычка/);
});

test('zero is a valid order and missing order sorts last', () => {
    const games = [{ Order: '' }, { Order: '1' }, { Order: '0' }];
    assert.deepEqual(games.sort(compareGamesByOrder).map(game => game.Order), ['0', '1', '']);
});

test('shared filters preserve unrelated URL parameters and match favorites', () => {
    const state = readFilters({
        searchInput: { value: ' ИГРА ' }, tagFilter: { value: 'Action' }, videoFilter: { value: 'clip' }
    });
    const game = { ID: 'a', Name: 'Моя игра', Tag: 'Action; Deckbuilder', Video: 'clip' };
    assert.ok(gameMatchesFilters(game, state));
    assert.equal(gameMatchesFilters(game, { ...state, selectedVideo: 'other' }), false);
    assert.equal(gameMatchesFilters(game, { ...state, favoritesFilterActive: true, activeFavoriteIds: new Set() }), false);
    const url = urlWithFilters('https://example.test/custom.html?layout=old&favoriteList=a', state);
    assert.equal(url.searchParams.get('layout'), 'old');
    assert.equal(url.searchParams.get('favoriteList'), 'a');
    assert.equal(url.searchParams.get('search'), 'игра');
});
