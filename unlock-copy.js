// ==================== РАЗРЕШЕНИЕ КОПИРОВАНИЯ (по тумблеру в popup) ====================
// Включается/выключается настройкой unlockCopy в chrome.storage.sync.
// Выключение не возвращает удалённые inline-обработчики (onclick и т.п.): после выключения обновите страницу.

(() => {
    'use strict';

    const styleId = '__unlock_copy_style__';
    const events = ['copy', 'cut', 'paste', 'selectstart', 'contextmenu', 'mousedown', 'dragstart'];
    const attrs = ['oncopy', 'oncut', 'onpaste', 'onselectstart', 'onselect', 'oncontextmenu', 'onmousedown', 'ondragstart'];
    let observer = null;

    const stop = e => e.stopImmediatePropagation();
    const keyStop = e => {
        const k = e.key?.toLowerCase();
        if ((e.ctrlKey || e.metaKey) && ['c', 'a', 'x', 'u', 's'].includes(k)) e.stopImmediatePropagation();
    };

    const clean = el => {
        if (!(el instanceof Element)) return;
        attrs.forEach(a => el.removeAttribute(a));
        if (el instanceof HTMLElement) {
            el.style.userSelect = 'text';
            el.style.webkitUserSelect = 'text';
        }
    };
    const scan = root => {
        clean(root);
        root.querySelectorAll?.('*').forEach(clean);
    };

    function enable() {
        if (document.getElementById(styleId)) return;
        const s = document.createElement('style');
        s.id = styleId;
        s.textContent = '*,*::before,*::after{user-select:text!important;-webkit-user-select:text!important;-webkit-touch-callout:default!important}';
        (document.head || document.documentElement).appendChild(s);

        events.forEach(t => window.addEventListener(t, stop, true));
        window.addEventListener('keydown', keyStop, true);

        const start = () => {
            scan(document);
            observer = new MutationObserver(ms =>
                ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && scan(n))));
            observer.observe(document.documentElement, { childList: true, subtree: true });
        };
        document.body ? start() : document.addEventListener('DOMContentLoaded', start, { once: true });
    }

    function disable() {
        document.getElementById(styleId)?.remove();
        events.forEach(t => window.removeEventListener(t, stop, true));
        window.removeEventListener('keydown', keyStop, true);
        observer?.disconnect();
        observer = null;
    }

    chrome.storage.sync.get({ unlockCopy: false }, r => r.unlockCopy && enable());
    chrome.storage.onChanged.addListener((c, area) => {
        if (area !== 'sync' || !c.unlockCopy) return;
        c.unlockCopy.newValue ? enable() : disable();
    });
})();
