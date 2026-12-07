import {
    SHEET_URL,
    TIER_NAMES
} from './config.js';
import { getSteamAppId } from './steam-app-id.js';


export async function loadGames() {
    const response =
        await fetch(
            SHEET_URL
        );

    if (!response.ok) {
        throw new Error(
            `Ошибка загрузки таблицы: ${response.status}`
        );
    }

    const csvText =
        await response.text();

    return parseGameCatalog(csvText);
}

export function getGameId(game) {
    return String(game?.ID ?? '').trim();
}

export function parseGameCatalog(text) {
    const games = parseCSV(text, ['ID', 'Name', 'Steam Link']);
    const seen = new Set();

    return games.filter(game => {
        const id = getGameId(game);
        if (!id || !game.Name || seen.has(id)) return false;
        seen.add(id);
        return true;
    });
}

export function parseCSV(
    text,
    requiredHeaders = []
) {
    /*
     * Удаляем BOM в начале CSV-файла.
     */
    text =
        String(
            text || ''
        ).replace(
            /^\uFEFF/,
            ''
        );

    const rows = [];
    let row = [];
    let value = '';
    let insideQuotes = false;

    for (
        let index = 0;
        index < text.length;
        index++
    ) {
        const character =
            text[index];

        const nextCharacter =
            text[index + 1];

        /*
         * Две кавычки внутри значения
         * считаются одной кавычкой.
         */
        if (
            character === '"' &&
            insideQuotes &&
            nextCharacter === '"'
        ) {
            value += '"';
            index++;

            continue;
        }

        /*
         * Открытие или закрытие значения
         * в кавычках.
         */
        if (
            character === '"'
        ) {
            insideQuotes =
                !insideQuotes;

            continue;
        }

        /*
         * Запятая разделяет ячейки только
         * за пределами кавычек.
         */
        if (
            character === ',' &&
            !insideQuotes
        ) {
            row.push(
                value.trim()
            );

            value = '';

            continue;
        }

        /*
         * Перенос строки завершает строку только
         * за пределами кавычек.
         */
        if (
            (
                character === '\n' ||
                character === '\r'
            ) &&
            !insideQuotes
        ) {
            /*
             * Windows-перенос строки:
             * \r\n считается одним переносом.
             */
            if (
                character === '\r' &&
                nextCharacter === '\n'
            ) {
                index++;
            }

            row.push(
                value.trim()
            );

            value = '';

            /*
             * Не добавляем полностью пустые строки.
             */
            if (
                row.some(
                    cell => cell !== ''
                )
            ) {
                rows.push(
                    row
                );
            }

            row = [];

            continue;
        }

        value += character;
    }

    /*
     * Обрабатываем последнюю строку CSV,
     * если файл не заканчивается переносом.
     */
    if (insideQuotes) {
        throw new Error('CSV: незакрытая кавычка');
    }

    if (
        value.length > 0 ||
        row.length > 0
    ) {
        row.push(
            value.trim()
        );

        if (
            row.some(
                cell => cell !== ''
            )
        ) {
            rows.push(
                row
            );
        }
    }

    const headers = rows[0] ?? [];
    for (const header of requiredHeaders) {
        if (headers.filter(value => value === header).length !== 1) {
            throw new Error(`CSV: ожидается одна колонка «${header}»`);
        }
    }

    /*
     * Создаём объект для каждой игры.
     */
    return rows
        .slice(1)
        .map(columns => Object.fromEntries(
            headers.flatMap((header, index) =>
                header ? [[header, columns[index] ?? '']] : []
            )
        ));
}


export function getGameTags(
    game
) {
    return String(
        game['Tag'] || ''
    )
        .split(
            /[,;|/]+/
        )
        .map(
            tag => tag.trim()
        )
        .filter(
            Boolean
        );
}


export function normalizeTier(
    tier
) {
    const normalizedTier =
        String(
            tier || ''
        )
            .trim()
            .toUpperCase();

    return TIER_NAMES.includes(
        normalizedTier
    )
        ? normalizedTier
        : 'F';
}


export function compareGamesByOrder(
    firstGame,
    secondGame
) {
    const firstOrder =
        readOrder(firstGame.Order);

    const secondOrder =
        readOrder(secondGame.Order);

    if (firstOrder !== secondOrder) {
        return firstOrder < secondOrder ? -1 : 1;
    }

    /*
     * Если в таблице случайно встретятся
     * одинаковые Order, порядок всё равно
     * останется стабильным и понятным.
     */
    return String(
        firstGame['Name'] || ''
    ).localeCompare(
        String(
            secondGame['Name'] || ''
        ),
        'ru'
    );
}

function readOrder(value) {
    const text = String(value ?? '').trim();
    const order = Number(text);
    return text && Number.isFinite(order) ? order : Infinity;
}

/*
 * URL видео берётся только из основной таблицы игр.
 *
 * "Video Type" — это заголовок служебной таблицы справа
 * на том же листе, поэтому использовать его здесь нельзя:
 * данные из той же строки иначе ошибочно приклеиваются
 * к игре слева.
 */
export function getVideoUrl(
    game
) {
    return String(
        game?.['Video'] ||
        ''
    ).trim();
}




/*
 * Название ролика хранится в основной левой таблице.
 *
 * "Title" справа — служебная колонка таблицы соответствия,
 * поэтому она не должна использоваться как fallback.
 */
export function getVideoTitle(
    game
) {
    return String(
        game?.['Video Title'] ||
        ''
    ).trim();
}



/*
 * Возвращает номер выпуска.
 */
export function getVideoNumber(
    game
) {
    const value =
        String(
            game?.['Video Number'] || ''
        ).trim();

    const match =
        value.match(
            /\d+(?:[.,]\d+)*/
        );

    if (
        !match
    ) {
        return null;
    }

    const number =
        Number(
            match[0].replace(
                ',',
                '.'
            )
        );

    return Number.isFinite(
        number
    )
        ? number
        : null;
}


/*
 * Возвращает отображаемое название видео.
 */
export function getVideoLabel(
    game,
    latestVideoNumber
) {
    const title =
        getVideoTitle(
            game
        );

    const videoNumber =
        getVideoNumber(
            game
        );

    const isLatest =
        videoNumber !== null &&
        videoNumber === latestVideoNumber;

    const prefix =
        isLatest
            ? '🔥 NEW 🔥'
            : videoNumber !== null
                ? String(videoNumber)
                : 'Без номера';

    return title
        ? `${prefix} ${title}`
        : prefix;
}



export function getSteamImage(
    steamLink
) {
    const appId = getSteamAppId(steamLink);
    if (!appId) return '';

    return (
        'https://cdn.cloudflare.steamstatic.com/' +
        `steam/apps/${appId}/header.jpg`
    );
}
