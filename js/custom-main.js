import {
    loadGames
} from './data.js';
import {
    fillTagFilter, fillVideoFilter,
    readFilters, setFiltersFromUrl, updateUrlFromFilters
} from './filters.js';
import { downloadCustomScreenshot } from './custom-screenshot.js';
import {
    isFavoritesFilterActive,
    getActiveFavoriteIds,
    setFavoritesFilter
} from './favorites.js';
import {
    setPriceMode
} from './steam-price.js';

import { renderCustomCards } from './custom-renderer.js';

import {
    CUSTOM_TIER_NAMES,
    REMOVED_TIER_NAME,
    getGameId,
    getStartLayout,
    saveLocalLayout,
    createInitialLayout,
    createShareUrl,
    moveGameToTier,
    removeSharedLayoutFromUrl
} from './custom-tierlist.js';

import {
    setupCustomDragAndDrop,
    animateCustomLayoutChange
} from './custom-dnd.js';
import {
    closeAllPreviews
} from './previews.js';


let games = [];
let gameById = new Map();
let currentLayout = null;
let isSharedLayout = false;
let currentMode = 'edit';

const tierContainers = {};
const filterControls = {};


document.addEventListener(
    'DOMContentLoaded',
    init
);
window.addEventListener(
    'favoriteschange',
    () => {
        renderCustomTierList();
    }
);
function resetCustomFilters() {
    for (const control of Object.values(filterControls)) {
        if (control) control.value = '';
    }

    setFavoritesFilter(
        false
    );

    renderCustomTierList();
}

/*
 * =========================================================
 * Инициализация страницы
 * =========================================================
 */

async function init() {
    filterControls.searchInput = document.querySelector('#custom-search');
    filterControls.tagFilter = document.querySelector('#custom-tag-filter');
    filterControls.videoFilter = document.querySelector('#custom-video-filter');
    cacheTierContainers();
    setupModeSwitcher();
    setupControls();
    setupRemovedGamesToggle();
    setupCustomToolbar();

    try {
        games =
            await loadGames();

        gameById = new Map(games.map(game => [getGameId(game), game]));
        fillTagFilter(games, filterControls.tagFilter);
        fillVideoFilter(games, filterControls.videoFilter);
        setFiltersFromUrl(filterControls);


        const startData =
            getStartLayout(
                games
            );

        currentLayout =
            startData.layout;

        isSharedLayout =
            startData.isShared;

        currentMode =
            isSharedLayout
                ? 'view'
                : 'edit';

        updateInterface();
        renderCustomTierList();
        setupCustomDragAndDrop({
            getLayout: () => currentLayout,
            onLayoutChange: applyLayoutChange
        });
    } catch (
        error
    ) {
        console.error(
            'Ошибка загрузки игр:',
            error
        );

        showLoadingError();
    }
}

function setupCustomToolbar() {
    const button = document.querySelector('.custom-toolbar-toggle');
    const content = document.querySelector('#custom-toolbar-content');
    if (!button || !content) return;
    content.hidden = window.matchMedia('(max-width: 600px)').matches;
    button.setAttribute('aria-expanded', String(!content.hidden));

    button.addEventListener('click', () => {
        const collapsed = content.hidden = !content.hidden;
        button.setAttribute('aria-expanded', String(!collapsed));
    });
}


/*
 * =========================================================
 * Кэширование контейнеров
 * =========================================================
 */

function cacheTierContainers() {
    [
        ...CUSTOM_TIER_NAMES,
        REMOVED_TIER_NAME
    ].forEach(
        tier => {
            tierContainers[tier] =
                document.querySelector(
                    `[data-tier-container="${tier}"]`
                );
        }
    );
}


/*
 * =========================================================
 * Переключение режима
 * =========================================================
 */

function setupModeSwitcher() {
    document
        .querySelectorAll(
            '[data-custom-mode]'
        )
        .forEach(
            button => {
                button.addEventListener(
                    'click',
                    () => {
                        setCustomMode(
                            button.dataset.customMode
                        );
                    }
                );
            }
        );
}


function setCustomMode(
    mode
) {
    currentMode =
        mode === 'view'
            ? 'view'
            : 'edit';

    updateInterface();
    renderCustomTierList();
}


function updateInterface() {
    const isEditMode =
        currentMode === 'edit';

    const isViewMode =
        currentMode === 'view';

    document.body.classList.toggle(
        'custom-mode-edit',
        isEditMode
    );

    document.body.classList.toggle(
        'custom-mode-view',
        isViewMode
    );

    updateModeButton(
        '#custom-edit-mode-button',
        isEditMode
    );

    updateModeButton(
        '#custom-view-mode-button',
        isViewMode
    );

    /*
     * Панель фильтров видна в обоих режимах.
     */
    setHidden(
        '#custom-edit-controls',
        false
    );

    /*
     * Кнопки редактирования видны
     * только в режиме редактирования.
     */
    setHidden(
        '#custom-edit-actions',
        !isEditMode
    );

    /*
     * Кнопки просмотра видны
     * только в режиме просмотра.
     */
    setHidden(
        '#custom-view-actions',
        !isViewMode
    );

    /*
     * Уведомление показывается только
     * при открытии чужой ссылки.
     */
    setHidden(
        '#custom-shared-notice',
        !isSharedLayout
    );

    /*
     * «Сохранить как свой» нужно показывать
     * только для чужого тир-листа.
     */
    setHidden(
        '#save-shared-tierlist',
        !isViewMode || !isSharedLayout
    );

    updateModeTexts();
}



function updateModeButton(
    selector,
    isActive
) {
    const button =
        document.querySelector(
            selector
        );

    if (
        !button
    ) {
        return;
    }

    button.classList.toggle(
        'is-active',
        isActive
    );

    button.setAttribute(
        'aria-pressed',
        String(
            isActive
        )
    );
}


function setHidden(
    selector,
    isHidden
) {
    const element =
        document.querySelector(
            selector
        );

    if (
        element
    ) {
        element.hidden =
            isHidden;
    }
}


function updateModeTexts() {
    const title =
        document.querySelector(
            '#custom-mode-title'
        );

    const description =
        document.querySelector(
            '#custom-page-description'
        );

    const status =
        document.querySelector(
            '#custom-mode-status'
        );

    if (
        currentMode === 'view'
    ) {
        if (
            title
        ) {
            title.textContent =
                isSharedLayout
                    ? 'Просмотр чужого тир-листа'
                    : 'Просмотр собственного тир-листа';
        }

        if (
            description
        ) {
            description.textContent =
                'Готовая пользовательская версия тир-листа';
        }

        if (
            status
        ) {
            status.textContent =
                'Режим просмотра без редактирования';
        }

        return;
    }

    if (
        title
    ) {
        title.textContent =
            isSharedLayout
                ? 'Редактирование копии тир-листа'
                : 'Создание собственного тир-листа';
    }

    if (
        description
    ) {
        description.textContent =
            'Соберите собственную версию тир-листа';
    }

    if (
        status
    ) {
        status.textContent =
            'Перетащите игры в нужные уровни';
    }
}


/*
 * =========================================================
 * Фильтры и кнопки действий
 * =========================================================
 */

function setupControls() {
    document
        .querySelector(
            '#custom-search'
        )
        ?.addEventListener(
            'input',
            renderCustomTierList
        );

    document
        .querySelector(
            '#custom-tag-filter'
        )
        ?.addEventListener(
            'change',
            renderCustomTierList
        );

    document
        .querySelector(
            '#save-custom-tierlist'
        )
        ?.addEventListener(
            'click',
            saveCurrentLayout
        );

    document
        .querySelector(
            '#share-custom-tierlist'
        )
        ?.addEventListener(
            'click',
            shareCurrentLayout
        );

    document
        .querySelector(
            '#share-custom-tierlist-view'
        )
        ?.addEventListener(
            'click',
            shareCurrentLayout
        );

    document
        .querySelector(
            '#reset-custom-tierlist'
        )
        ?.addEventListener(
            'click',
            resetCurrentLayout
        );

    document
        .querySelector(
            '#save-shared-tierlist'
        )
        ?.addEventListener(
            'click',
            saveSharedLayout
        );
    document
    .querySelector(
        '#custom-video-filter'
    )
    ?.addEventListener(
        'change',
        renderCustomTierList
    );
    document
    .querySelector(
        '#download-custom-screenshot'
    )
    ?.addEventListener(
        'click',
        () => downloadCustomScreenshot(showStatus)
    );


document
    .querySelector(
        '#custom-favorites-filter'
    )
    ?.addEventListener(
        'click',
        () => {
            const isActive =
                isFavoritesFilterActive();

            setFavoritesFilter(
                !isActive
            );

            renderCustomTierList();
        }
    );

document
    .querySelector(
        '#custom-price-mode-toggle'
    )
    ?.addEventListener(
        'change',
        event => {
            setPriceMode(
                event.target.checked
            );
        }
    );

document
    .querySelector(
        '#custom-reset-filters'
    )
    ?.addEventListener(
        'click',
        resetCustomFilters
    );

}


/*
 * =========================================================
 * Переключатель скрытых игр
 * =========================================================
 */

function setupRemovedGamesToggle() {
    const toggleButton =
        document.querySelector(
            '#custom-removed-games-toggle'
        );

    const removedContainer =
        document.querySelector(
            '#custom-removed-games-container'
        );

    if (
        !toggleButton ||
        !removedContainer
    ) {
        return;
    }

    toggleButton.addEventListener(
        'click',
        () => {
            const isExpanded =
                toggleButton.getAttribute(
                    'aria-expanded'
                ) === 'true';

            toggleButton.setAttribute(
                'aria-expanded',
                String(
                    !isExpanded
                )
            );

            removedContainer.hidden =
                isExpanded;

            updateRemovedCounters();
        }
    );
}

/*
 * =========================================================
 * Рендер тир-листа
 * =========================================================
 */

function renderCustomTierList(
    transitionInfo = null
) {
    if (
        !transitionInfo?.animate
    ) {
        renderCustomTierListNow(
            transitionInfo
        );

        return;
    }

    const editorContent =
        document.querySelector(
            '#custom-editor-content'
        );

    if (
        !editorContent
    ) {
        renderCustomTierListNow(
            transitionInfo
        );

        return;
    }

    animateCustomLayoutChange(
        editorContent,
        () => {
            renderCustomTierListNow(
                transitionInfo
            );
        }
    );
}


function renderCustomTierListNow(
    transitionInfo = null
) {
    if (
        !currentLayout
    ) {
        return;
    }

    closeAllPreviews();
    const filterState = {
        ...readFilters(filterControls),
        favoritesFilterActive: isFavoritesFilterActive(),
        activeFavoriteIds: getActiveFavoriteIds()
    };
    const visibleGamesCount = renderCustomCards({
        layout: currentLayout,
        gameById,
        tierContainers,
        mode: currentMode,
        filterState,
        movedGameId: transitionInfo?.gameId,
        prepareCardEnterAnimation,
        onMove: (gameId, targetTier) => {
            applyLayoutChange(moveGameToTier(currentLayout, gameId, targetTier), {
                gameId, targetTier, restoreFocus: true
            });
        }
    });

    updateEmptyMessage(visibleGamesCount);
    updateRemovedCounters();
    updateCustomFavoritesFilterState();
    if (transitionInfo?.syncUrl !== false) updateUrlFromFilters(filterControls);

    if (transitionInfo?.restoreFocus) {
        const card = tierContainers[transitionInfo.targetTier]?.querySelector(
            `[data-game-id="${CSS.escape(transitionInfo.gameId)}"]`
        );
        const control = card?.querySelector('.custom-move-card');
        const fallback = document.querySelector('#custom-removed-games-toggle');
        (control?.getClientRects().length ? control : fallback)?.focus();
    }
}

function applyLayoutChange(updatedLayout, transition) {
    if (updatedLayout === currentLayout) return;
    currentLayout = updatedLayout;
    renderCustomTierList({ ...transition, animate: true });
    showStatus('Порядок игр обновлён');
}

function prepareCardEnterAnimation(
    card
) {
    card.classList.add(
        'custom-card-enter'
    );

    requestAnimationFrame(
        () => {
            card.classList.add(
                'custom-card-enter-active'
            );

            window.setTimeout(
                () => {
                    card.classList.remove(
                        'custom-card-enter',
                        'custom-card-enter-active'
                    );
                },
                320
            );
        }
    );
}


/*
 * =========================================================
 * Счётчики
 * =========================================================
 */

function updateRemovedCounters() {
    const unrankedCount =
        currentLayout?.UNRANKED?.length || 0;

    const removedCount =
        currentLayout?.[REMOVED_TIER_NAME]
            ?.length || 0;

    setText(
        '#custom-unranked-count',
        unrankedCount
    );

    setText(
        '#custom-trash-count',
        removedCount
    );

    const toggleButton =
        document.querySelector(
            '#custom-removed-games-toggle'
        );

    if (
        !toggleButton
    ) {
        return;
    }

    const isExpanded =
        toggleButton.getAttribute(
            'aria-expanded'
        ) === 'true';

    if (
        removedCount === 0
    ) {
        toggleButton.textContent =
            'Скрытые игры отсутствуют';

        return;
    }

    toggleButton.textContent =
        isExpanded
            ? 'Скрыть скрытые игры'
            : 'Показать скрытые игры';
}


function setText(
    selector,
    value
) {
    const element =
        document.querySelector(
            selector
        );

    if (
        element
    ) {
        element.textContent =
            String(
                value
            );
    }
}


function updateCustomFavoritesFilterState() {
    const button =
        document.querySelector(
            '#custom-favorites-filter'
        );

    if (
        !button
    ) {
        return;
    }

    const isActive =
        isFavoritesFilterActive();

    button.classList.toggle(
        'is-active',
        isActive
    );

    button.setAttribute(
        'aria-pressed',
        String(
            isActive
        )
    );

    button.setAttribute(
        'aria-label',
        isActive
            ? 'Показывать все игры'
            : 'Показывать только избранные игры'
    );

    button.title =
        isActive
            ? 'Показывать все игры'
            : 'Показывать только избранные игры';

    const icon =
        button.querySelector(
            'span'
        );

    if (
        icon
    ) {
        icon.textContent =
            isActive
                ? '★'
                : '☆';
    }
}



function updateEmptyMessage(
    visibleGamesCount
) {
    const emptyMessage =
        document.querySelector(
            '#custom-empty-message'
        );

    if (
        emptyMessage
    ) {
        emptyMessage.hidden =
            visibleGamesCount > 0;
    }
}


/*
 * =========================================================
 * Сохранение и ссылки
 * =========================================================
 */

function saveCurrentLayout() {
    if (
        !currentLayout
    ) {
        return false;
    }

    const saved =
        saveLocalLayout(
            currentLayout
        );

    if (
        !saved
    ) {
        showStatus(
            'Не удалось сохранить тир-лист'
        );

        return false;
    }

    isSharedLayout =
        false;

    removeSharedLayoutFromUrl();
    updateInterface();

    showStatus(
        'Ваш тир-лист сохранён'
    );
    return true;
}


function saveSharedLayout() {
    if (saveCurrentLayout()) {
        setCustomMode(
            'edit'
        );

        showStatus(
            'Версия сохранена как ваша'
        );
    }
}


async function shareCurrentLayout() {
    if (
        !currentLayout
    ) {
        return;
    }

    const shareUrl =
        createShareUrl(
            currentLayout
        );

    try {
        await copyText(
            shareUrl
        );

        showStatus(
            'Ссылка скопирована'
        );
    } catch (
        error
    ) {
        console.warn(
            'Не удалось скопировать ссылку:',
            error
        );

        showStatus(
            'Не удалось скопировать ссылку'
        );
    }
}


function resetCurrentLayout() {
    if (
        !games.length
    ) {
        return;
    }

    const confirmed =
        window.confirm(
            'Вернуть все игры в состояние «Не распределены»?'
        );

    if (
        !confirmed
    ) {
        return;
    }

    currentLayout =
        createInitialLayout(
            games
        );

    renderCustomTierList();

    showStatus(
        'Изменения сброшены'
    );
}


/*
 * =========================================================
 * Уведомления
 * =========================================================
 */

function showStatus(
    message
) {
    const status =
        document.querySelector(
            '#custom-mode-status'
        );

    if (
        !status
    ) {
        return;
    }

    status.textContent =
        message;

    window.clearTimeout(
        showStatus.timer
    );

    showStatus.timer =
        window.setTimeout(
            updateModeTexts,
            1800
        );
}


/*
 * =========================================================
 * Копирование текста
 * =========================================================
 */

async function copyText(
    text
) {
    if (
        navigator.clipboard &&
        window.isSecureContext
    ) {
        await navigator.clipboard.writeText(
            text
        );

        return;
    }

    const textarea =
        document.createElement(
            'textarea'
        );

    textarea.value =
        text;

    textarea.style.position =
        'fixed';

    textarea.style.opacity =
        '0';

    document.body.appendChild(
        textarea
    );

    textarea.select();

    const copied =
        document.execCommand(
            'copy'
        );

    textarea.remove();

    if (
        !copied
    ) {
        throw new Error(
            'Копирование не поддерживается'
        );
    }
}

function showLoadingError() {
    const tierList =
        document.querySelector(
            '.custom-tier-list'
        );

    if (
        !tierList
    ) {
        return;
    }

    tierList.replaceChildren(
        Object.assign(
            document.createElement(
                'p'
            ),
            {
                className: 'loading-error',
                textContent:
                    'Не удалось загрузить данные из Google Sheets.'
            }
        )
    );
}
