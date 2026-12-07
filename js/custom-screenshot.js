import { closeAllPreviews } from './previews.js';
import { canCaptureScreenshot, captureScreenshot, downloadCanvasAsPng, SCREENSHOT_IMAGE_TIMEOUT } from './screenshot-capture.js';

export async function downloadCustomScreenshot(showStatus) {
    const tierList =
        document.querySelector(
            '.custom-tier-list'
        );

    if (
        !tierList
    ) {
        return;
    }

    if (!canCaptureScreenshot()) {
        showStatus(
            'Модуль скриншота ещё не загрузился'
        );

        return;
    }

    const button =
        document.querySelector(
            '#download-custom-screenshot'
        );

    if (
        button
    ) {
        button.disabled =
            true;

        button.textContent =
            'Создание скриншота…';
    }

    closeAllPreviews();

    try {
        const canvas = await captureScreenshot(tierList, () => {
            const tierListRect = tierList.getBoundingClientRect();
            return {
            backgroundColor:
                '#f3f4f6',

            scale: 2,

            useCORS:
                true,

            allowTaint:
                false,

            foreignObjectRendering:
                false,

            logging:
                false,

            imageTimeout:
                SCREENSHOT_IMAGE_TIMEOUT,

            width:
                Math.ceil(
                    tierListRect.width
                ),

            height:
                Math.ceil(
                    tierListRect.height
                ),

            windowWidth:
                window.innerWidth,

            windowHeight:
                window.innerHeight,

            scrollX:
                0,

            scrollY:
                0,

            onclone:
                clonedDocument => {
                    const clonedTierList =
                        clonedDocument.querySelector(
                            '.custom-tier-list'
                        );

                    if (
                        !clonedTierList
                    ) {
                        return;
                    }

                    clonedTierList.classList.add(
                        'custom-screenshot-render'
                    );

                    const style =
                        clonedDocument.createElement(
                            'style'
                        );

                    style.textContent = `
                        /*
                         * Отключаем эффекты, которые
                         * могут изменить геометрию.
                         */
                        *,
                        *::before,
                        *::after {
                            animation: none !important;
                            transition: none !important;
                        }

                        /*
                         * html2canvas нестабильно обрабатывает
                         * object-fit внутри Grid. Размер и позиция
                         * обложек задаются вручную в JavaScript
                         * после добавления этого style.
                         */
                        .custom-screenshot-render
                        .game-media {
                            position: relative !important;
                            overflow: hidden !important;
                        }

                        .custom-screenshot-render
                        .game-cover {
                            position: absolute !important;

                            display: block !important;

                            min-width: 0 !important;
                            min-height: 0 !important;
                            max-width: none !important;
                            max-height: none !important;

                            object-position: center !important;
                        }

                        /*
                         * Отключаем hover, focus и тени карточек.
                         */
                        .custom-screenshot-render
                        .game-card,
                        .custom-screenshot-render
                        .game-card:hover,
                        .custom-screenshot-render
                        .game-card:focus,
                        .custom-screenshot-render
                        .game-card:focus-within {
                            transform: none !important;
                            translate: none !important;
                            rotate: none !important;
                            scale: none !important;

                            opacity: 1 !important;
                            filter: none !important;
                            box-shadow: none !important;
                        }

                        /*
                         * Не допускаем выхода содержимого
                         * карточек и рядов за их границы.
                         */
                        .custom-screenshot-render
                        .custom-tier-row,
                        .custom-screenshot-render
                        .custom-games-container {
                            overflow: hidden !important;
                            box-shadow: none !important;
                        }

                        /*
                         * Скрываем служебные элементы.
                         */
                        .custom-screenshot-render
                        .favorite-button,
                        .custom-screenshot-render
                        .game-info-button,
                        .custom-screenshot-render
                        .custom-move-card,
                        .custom-screenshot-render
                        .game-preview-popup,
                        .custom-screenshot-render
                        .custom-drop-placeholder,
                        .custom-screenshot-render
                        .is-dragging {
                            display: none !important;
                        }

                        /*
                         * Не даём карточкам сжиматься.
                         */
                        .custom-screenshot-render
                        .game-card {
                            flex-shrink: 0 !important;
                        }

                        /*
                         * Сохраняем фон рядов без зазоров.
                         */
                        .custom-screenshot-render
                        .custom-tier-row-s {
                            background: #fffcf1 !important;
                        }

                        .custom-screenshot-render
                        .custom-tier-row-a {
                            background: #fff9f5 !important;
                        }

                        .custom-screenshot-render
                        .custom-tier-row-b {
                            background: #fffdf5 !important;
                        }

                        .custom-screenshot-render
                        .custom-tier-row-c {
                            background: #f8fcf5 !important;
                        }

                        .custom-screenshot-render
                        .custom-tier-row-d {
                            background: #f5fbfd !important;
                        }

                        .custom-screenshot-render
                        .custom-tier-row-e {
                            background: #faf9fd !important;
                        }

                        .custom-screenshot-render
                        .custom-tier-row-f {
                            background: #f7f9fc !important;
                        }
                    `;

                    clonedDocument.head.appendChild(
                        style
                    );

                    /*
                     * Ручная реализация object-fit: cover.
                     *
                     * Это обход ограничения html2canvas:
                     * обложки масштабируются до заполнения
                     * блока .game-media и обрезаются по краям.
                     */
                    clonedDocument
                        .querySelectorAll(
                            '.custom-screenshot-render .game-media'
                        )
                        .forEach(
                            media => {
                                const image =
                                    media.querySelector(
                                        '.game-cover'
                                    );

                                if (
                                    !image ||
                                    !image.naturalWidth ||
                                    !image.naturalHeight
                                ) {
                                    return;
                                }

                                const mediaWidth =
                                    media.offsetWidth;

                                const mediaHeight =
                                    media.offsetHeight;

                                if (
                                    !mediaWidth ||
                                    !mediaHeight
                                ) {
                                    return;
                                }

                                const imageRatio =
                                    image.naturalWidth /
                                    image.naturalHeight;

                                const mediaRatio =
                                    mediaWidth /
                                    mediaHeight;

                                let renderedWidth;
                                let renderedHeight;

                                /*
                                 * Повторяем поведение cover:
                                 * широкая картинка обрезается
                                 * слева и справа, высокая —
                                 * сверху и снизу.
                                 */
                                if (
                                    imageRatio >
                                    mediaRatio
                                ) {
                                    renderedHeight =
                                        mediaHeight;

                                    renderedWidth =
                                        mediaHeight *
                                        imageRatio;
                                } else {
                                    renderedWidth =
                                        mediaWidth;

                                    renderedHeight =
                                        mediaWidth /
                                        imageRatio;
                                }

                                const offsetLeft =
                                    (
                                        mediaWidth -
                                        renderedWidth
                                    ) / 2;

                                const offsetTop =
                                    (
                                        mediaHeight -
                                        renderedHeight
                                    ) / 2;

                                image.style.setProperty(
                                    'position',
                                    'absolute',
                                    'important'
                                );

                                image.style.setProperty(
                                    'display',
                                    'block',
                                    'important'
                                );

                                image.style.setProperty(
                                    'width',
                                    `${renderedWidth}px`,
                                    'important'
                                );

                                image.style.setProperty(
                                    'height',
                                    `${renderedHeight}px`,
                                    'important'
                                );

                                image.style.setProperty(
                                    'max-width',
                                    'none',
                                    'important'
                                );

                                image.style.setProperty(
                                    'max-height',
                                    'none',
                                    'important'
                                );

                                image.style.setProperty(
                                    'left',
                                    `${offsetLeft}px`,
                                    'important'
                                );

                                image.style.setProperty(
                                    'top',
                                    `${offsetTop}px`,
                                    'important'
                                );

                                image.style.setProperty(
                                    'right',
                                    'auto',
                                    'important'
                                );

                                image.style.setProperty(
                                    'bottom',
                                    'auto',
                                    'important'
                                );

                                image.style.setProperty(
                                    'object-fit',
                                    'fill',
                                    'important'
                                );
                            }
                        );
                }
            };
        });

        downloadCanvasAsPng(canvas, 'my-roguelike-tierlist.png');

        showStatus(
            'Скриншот сохранён'
        );
    } catch (
        error
    ) {
        console.error(
            'Ошибка создания скриншота:',
            error
        );

        showStatus(
            'Не удалось создать скриншот'
        );
    } finally {
        if (
            button
        ) {
            button.disabled =
                false;

            button.textContent =
                'Скачать скриншот';
        }
    }
}
