/**
 * Pull-down-to-force-refresh.
 * When the page is scrolled to the top, pulling down past THRESHOLD and releasing
 * clears the service worker caches, asks the service worker to update, and reloads,
 * so the newest deployed version is always fetched.
 */
const THRESHOLD = 90;   // px of pull needed to trigger
const MAX_PULL = 140;

export async function forceRefresh() {
    try {
        if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map(r => r.update().catch(() => {})));
        }
    } catch (e) {
        console.warn('Force refresh cleanup failed:', e);
    }
    const url = new URL(window.location.href);
    url.searchParams.set('refresh', Date.now());
    window.location.replace(url.toString());
}

export function setupPullToRefresh() {
    const indicator = document.createElement('div');
    indicator.id = 'pull-refresh-indicator';
    indicator.innerHTML = '<span class="ptr-arrow">↓</span><span class="ptr-text">Pull to refresh</span>';
    document.body.appendChild(indicator);

    let startY = null;
    let pull = 0;
    let refreshing = false;

    const modalOpen = () => !!document.querySelector('.modal-backdrop:not(.hidden)');

    const reset = () => {
        startY = null;
        pull = 0;
        indicator.style.transition = 'transform 0.2s ease, opacity 0.2s ease';
        indicator.style.transform = 'translate(-50%, -60px)';
        indicator.style.opacity = '0';
    };

    window.addEventListener('touchstart', (e) => {
        if (refreshing || e.touches.length !== 1) return;
        if (window.scrollY > 0 || modalOpen()) return;
        startY = e.touches[0].clientY;
        pull = 0;
        indicator.style.transition = 'none';
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
        if (startY === null || refreshing) return;
        if (window.scrollY > 0) { reset(); return; }
        const dy = e.touches[0].clientY - startY;
        if (dy <= 0) { pull = 0; indicator.style.opacity = '0'; return; }
        pull = Math.min(MAX_PULL, dy * 0.5);
        const ready = pull >= THRESHOLD * 0.5 + 25;
        indicator.style.opacity = String(Math.min(1, pull / 50));
        indicator.style.transform = `translate(-50%, ${pull - 50}px)`;
        indicator.classList.toggle('ready', ready);
        indicator.querySelector('.ptr-text').textContent = ready ? 'Release to refresh' : 'Pull to refresh';
    }, { passive: true });

    window.addEventListener('touchend', () => {
        if (startY === null || refreshing) return;
        if (indicator.classList.contains('ready')) {
            refreshing = true;
            indicator.classList.add('refreshing');
            indicator.querySelector('.ptr-text').textContent = 'Updating…';
            forceRefresh();
        } else {
            reset();
        }
    });

    reset();
}
