export const SCREENSHOT_IMAGE_TIMEOUT = 15000;

export function canCaptureScreenshot() {
    return typeof window.html2canvas === 'function';
}

export async function captureScreenshot(element, getOptions) {
    const images = [...element.querySelectorAll('img')];
    images.forEach(image => { image.loading = 'eager'; });
    await Promise.all(images.map(waitForImage));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return window.html2canvas(element, getOptions());
}

function waitForImage(image) {
    return new Promise(resolve => {
        const timer = window.setTimeout(finish, SCREENSHOT_IMAGE_TIMEOUT);

        function finish() {
            window.clearTimeout(timer);
            image.removeEventListener('load', finish);
            image.removeEventListener('error', finish);
            resolve();
        }

        if (image.complete) {
            if (typeof image.decode === 'function') image.decode().then(finish, finish);
            else finish();
        } else {
            image.addEventListener('load', finish);
            image.addEventListener('error', finish);
        }
    });
}

export function downloadCanvasAsPng(canvas, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
}
