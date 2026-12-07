import fs from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { SHEET_URL } from '../js/config.js';
import { parseGameCatalog } from '../js/data.js';
import { getSteamAppIdFromGame } from '../js/steam-app-id.js';

const PRICES_FILE = new URL('../prices.json', import.meta.url);
const STEAM_API_URL = 'https://store.steampowered.com/api/appdetails';
const REQUEST_DELAY = 1000;
const REQUEST_TIMEOUT = 15000;
const MAX_TEMPORARY_FAILURE_RATE = 0.25;

export async function fetchSteamPrice(appId, fetchImpl = fetch) {
    const url = `${STEAM_API_URL}?appids=${appId}&cc=ru&l=russian`;

    try {
        const response = await fetchImpl(url, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            signal: AbortSignal.timeout(REQUEST_TIMEOUT)
        });

        if (!response.ok) {
            return { temporaryError: `HTTP ${response.status}` };
        }

        const result = await response.json();
        const app = result?.[appId];
        if (app?.success === false) {
            // Steam does not say why appdetails rejected the request.
            return { temporaryError: 'Steam не вернул данные игры' };
        }
        if (app?.success !== true || !app.data || typeof app.data !== 'object') {
            return { temporaryError: 'Неожиданный ответ Steam' };
        }

        if (app.data.is_free) {
            return { price: {
                available: true,
                finalFormatted: 'Бесплатно',
                initialFormatted: '',
                discountPercent: 0
            } };
        }

        const overview = app.data.price_overview;
        if (!overview) {
            return { price: { available: false, error: 'Цена отсутствует' } };
        }
        if (!overview.final_formatted) {
            return { temporaryError: 'Steam вернул цену без итогового значения' };
        }

        return { price: {
            available: true,
            finalFormatted: overview.final_formatted,
            initialFormatted: overview.initial_formatted || '',
            discountPercent: Number(overview.discount_percent) || 0
        } };
    } catch (error) {
        return { temporaryError: error.message };
    }
}

export async function collectPrices(appIds, previousPrices, {
    getPrice = fetchSteamPrice,
    delay = () => wait(REQUEST_DELAY),
    warn = console.warn
} = {}) {
    if (!appIds.length) throw new Error('В каталоге не найдено ни одного Steam App ID');

    const prices = {};
    let temporaryFailures = 0;

    for (const [index, appId] of appIds.entries()) {
        const { price, temporaryError } = await getPrice(appId);

        if (temporaryError !== undefined) {
            temporaryFailures++;
            warn(`Steam ${appId}: ${temporaryError}`);
            if (Object.hasOwn(previousPrices, appId)) {
                prices[appId] = previousPrices[appId];
            }

            // Once over budget, remaining successes cannot salvage this run.
            if (temporaryFailures / appIds.length > MAX_TEMPORARY_FAILURE_RATE) {
                throw new Error(`Слишком много ошибок Steam (${temporaryFailures} из ${appIds.length}); цены не изменены`);
            }
        } else {
            prices[appId] = price;
        }

        if (index < appIds.length - 1) await delay();
    }

    return prices;
}

async function readPreviousPrices() {
    try {
        const snapshot = JSON.parse(await fs.readFile(PRICES_FILE, 'utf8'));
        if (!snapshot?.prices || typeof snapshot.prices !== 'object' || Array.isArray(snapshot.prices)) {
            throw new Error('Некорректный файл prices.json');
        }
        return snapshot.prices;
    } catch (error) {
        if (error.code === 'ENOENT') return {};
        throw error;
    }
}

async function main() {
    const response = await fetch(SHEET_URL, { signal: AbortSignal.timeout(REQUEST_TIMEOUT) });
    if (!response.ok) throw new Error(`Ошибка загрузки Google Sheets: ${response.status}`);

    const games = parseGameCatalog(await response.text());
    const appIds = [...new Set(games.map(getSteamAppIdFromGame).filter(Boolean))];
    const previousPrices = await readPreviousPrices();
    const prices = await collectPrices(appIds, previousPrices);

    if (JSON.stringify(prices) === JSON.stringify(previousPrices)) {
        console.log('Цены не изменились');
        return;
    }

    await fs.writeFile(PRICES_FILE, JSON.stringify({
        updatedAt: new Date().toISOString(),
        prices
    }, null, 2) + '\n');
    console.log(`Цены обновлены. Игр: ${Object.keys(prices).length}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch(error => {
        console.error(error);
        process.exitCode = 1;
    });
}
