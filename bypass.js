// ==================== UNIVERSAL BYPASS BRIDGE (ISOLATED WORLD) ====================
// Управляет состоянием обхода из хранилища Chrome без модификации DOM-атрибутов страницы.

(function () {
    'use strict';

    // Оставляем обработку событий в MAIN, чтобы не блокировать события форм повторно.
    let settings = {};
    const keys = ['bypassEnabled', 'isEnabled'];
    function syncState() {
        const enabled = (settings.bypassEnabled ?? settings.isEnabled) !== false;
        window.postMessage({ type: 'GEMINI_BYPASS_UPDATE', enabled }, '*');
    }

    chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'sync') return;
        let changed = false;
        for (const key of keys) {
            if (!changes[key]) continue;
            settings[key] = changes[key].newValue;
            changed = true;
        }
        if (changed) syncState();
    });
    chrome.storage.sync.get(keys, data => {
        if (chrome.runtime.lastError) settings.bypassEnabled = false;
        else settings = { ...data, ...settings };
        syncState();
    });
})();
