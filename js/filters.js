import { appState } from './state.js';
import { getGameId, getGameTags, getVideoUrl, getVideoNumber, getVideoLabel } from './data.js';
import { elements } from './dom.js';

const FILTER_PARAMS = {
    searchInput: 'search',
    tagFilter: 'tag',
    videoFilter: 'video'
};

export function readFilters(controls) {
    return {
        searchValue: normalizeSearch(controls.searchInput?.value),
        selectedTag: controls.tagFilter?.value ?? '',
        selectedVideo: controls.videoFilter?.value ?? ''
    };
}

function normalizeSearch(value) {
    return String(value ?? '').trim().toLocaleLowerCase('ru');
}

export function gameMatchesFilters(game, {
    searchValue = '', selectedTag = '', selectedVideo = '',
    favoritesFilterActive = false, activeFavoriteIds
} = {}) {
    return normalizeSearch(game.Name).includes(searchValue) &&
        (!selectedTag || getGameTags(game).includes(selectedTag)) &&
        (!selectedVideo || getVideoUrl(game) === selectedVideo) &&
        (!favoritesFilterActive || activeFavoriteIds?.has(getGameId(game)) === true);
}

export function fillTagFilter(games = appState.games, select = elements.tagFilter) {
    if (!select) return;

    const tags = [...new Set(games.flatMap(getGameTags))]
        .sort((a, b) => a.localeCompare(b, 'ru'));
    select.replaceChildren(
        createOption('', 'Все жанры'),
        ...tags.map(tag => createOption(tag, tag))
    );
}

export function fillVideoFilter(games = appState.games, select = elements.videoFilter) {
    if (!select) return;

    const uniqueVideos = new Map();
    for (const game of games) {
        const url = getVideoUrl(game);
        if (url && !uniqueVideos.has(url)) uniqueVideos.set(url, game);
    }

    const videos = [...uniqueVideos].map(([url, game]) => ({ url, game, number: getVideoNumber(game) }));
    videos.sort((a, b) => (b.number ?? -Infinity) - (a.number ?? -Infinity));
    const latest = videos[0]?.number ?? null;

    select.replaceChildren(
        createOption('', 'Все ролики'),
        ...videos.map(({ url, game }) => createOption(url, getVideoLabel(game, latest)))
    );
}

export function getSelectedVideo() {
    return readFilters(elements).selectedVideo;
}

export function getSelectedTag() {
    return readFilters(elements).selectedTag;
}

export function getSearchValue() {
    return readFilters(elements).searchValue;
}

export function setFiltersFromUrl(controls = elements) {
    const url = new URL(window.location.href);

    for (const [key, param] of Object.entries(FILTER_PARAMS)) {
        const control = controls[key];
        if (!control) continue;
        const value = url.searchParams.get(param) ?? '';
        control.value = !control.options || [...control.options].some(option => option.value === value)
            ? value : '';
    }
}

export function urlWithFilters(href, { searchValue, selectedTag, selectedVideo }) {
    const url = new URL(href);
    for (const [param, value] of Object.entries({ search: searchValue, tag: selectedTag, video: selectedVideo })) {
        if (value) url.searchParams.set(param, value);
        else url.searchParams.delete(param);
    }
    return url;
}

export function updateUrlFromFilters(controls = elements) {
    const url = urlWithFilters(window.location.href, readFilters(controls));
    if (url.href !== window.location.href) window.history.replaceState({}, '', url);
    return url;
}

function createOption(value, text) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    return option;
}
