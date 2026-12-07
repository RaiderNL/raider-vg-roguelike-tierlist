import { createGameCard } from './cards.js';
import { gameMatchesFilters } from './filters.js';
import { CUSTOM_TIER_NAMES, REMOVED_TIER_NAME } from './custom-tierlist.js';

const TIERS = [...CUSTOM_TIER_NAMES, REMOVED_TIER_NAME];

export function renderCustomCards({
    layout, gameById, tierContainers, mode, filterState,
    movedGameId, prepareCardEnterAnimation, onMove
}) {
    const isEditing = mode === 'edit';
    let visibleGamesCount = 0;

    for (const tier of TIERS) {
        const container = tierContainers[tier];
        if (!container) continue;

        const fragment = document.createDocumentFragment();
        for (const gameId of layout[tier] ?? []) {
            const game = gameById.get(gameId);
            if (!game || !gameMatchesFilters(game, filterState)) continue;

            const card = createGameCard(game, {
                videoFilterActive: filterState.selectedVideo !== '',
                showInfo: isEditing,
                openOnCardClick: !isEditing
            });

            card.dataset.gameId = gameId;
            card.draggable = isEditing;
            if (isEditing) card.appendChild(createMoveControl(game, gameId, tier, onMove));
            else card.classList.add('custom-card-view-only');

            if (gameId === movedGameId) prepareCardEnterAnimation(card);
            fragment.appendChild(card);
            visibleGamesCount++;
        }

        container.replaceChildren(fragment);
    }

    return visibleGamesCount;
}

function createMoveControl(game, gameId, currentTier, onMove) {
    const select = document.createElement('select');
    select.className = 'custom-move-card';
    select.setAttribute('aria-label', `Переместить «${game.Name}» в тир`);
    select.append(new Option('Переместить…', ''));

    for (const tier of TIERS) {
        if (tier === currentTier) continue;
        const label = tier === 'UNRANKED' ? 'Не распределены' :
            tier === REMOVED_TIER_NAME ? 'Скрытые игры' : tier;
        select.append(new Option(label, tier));
    }

    select.addEventListener('change', () => {
        const targetTier = select.value;
        select.value = '';
        if (targetTier) onMove(gameId, targetTier);
    });

    return select;
}
