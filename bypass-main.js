// ==================== CLEAN STEALTH BYPASS (MAIN WORLD) ====================
(function () {
    'use strict';

    let isEnabled = false;
    let fakeFullscreenActive = false;
    let activeFullscreenElement = null;

    window.addEventListener('message', (event) => {
        if (event.source === window && event.data && event.data.type === 'GEMINI_BYPASS_UPDATE') {
            isEnabled = event.data.enabled !== false;
            if (!isEnabled) {
                fakeFullscreenActive = false;
            }
        }
    });

    function patchProtoGetter(proto, prop, customGetter) {
        try {
            const desc = Object.getOwnPropertyDescriptor(proto, prop);
            if (!desc || !desc.get) return;

            const origGet = desc.get;
            const proxyGet = new Proxy(origGet, {
                apply(target, thisArg, args) {
                    if (!isEnabled) return Reflect.apply(target, thisArg, args);
                    return customGetter.call(thisArg, origGet);
                }
            });

            Object.defineProperty(proto, prop, {
                get: proxyGet,
                set: desc.set,
                enumerable: desc.enumerable,
                configurable: desc.configurable
            });
        } catch (e) { }
    }

    function patchMethod(obj, methodName, handler) {
        try {
            const orig = obj && obj[methodName];
            if (typeof orig !== 'function') return;

            obj[methodName] = new Proxy(orig, {
                apply(target, thisArg, args) {
                    if (!isEnabled) return Reflect.apply(target, thisArg, args);
                    return handler(target, thisArg, args);
                }
            });
        } catch (e) { }
    }

    // ==================== 1. FULLSCREEN И ГЕОМЕТРИЯ ОКНА (API + F11) ====================
    const origMatchMedia = typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : null;
    const origInnerWidthDesc = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    const origInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
    const origFullscreenElemDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'fullscreenElement')
        || Object.getOwnPropertyDescriptor(Document.prototype, 'webkitFullscreenElement');

    function isNativeFullscreenNow() {
        try {
            if (origFullscreenElemDesc && origFullscreenElemDesc.get && origFullscreenElemDesc.get.call(document)) {
                return true;
            }
        } catch (e) { }
        try {
            if (origMatchMedia && origMatchMedia('(display-mode: fullscreen)').matches) {
                return true;
            }
        } catch (e) { }
        try {
            const realW = origInnerWidthDesc && origInnerWidthDesc.get ? origInnerWidthDesc.get.call(window) : 0;
            const realH = origInnerHeightDesc && origInnerHeightDesc.get ? origInnerHeightDesc.get.call(window) : 0;
            if (screen.width > 0 && screen.height > 0 && realW >= screen.width - 2 && realH >= screen.height - 2) {
                return true;
            }
        } catch (e) { }
        return false;
    }

    function isFullscreenSpoofActive() {
        if (!isEnabled) return false;
        if (!fakeFullscreenActive && isNativeFullscreenNow()) {
            fakeFullscreenActive = true;
        }
        return fakeFullscreenActive;
    }

    function getEffectiveFullscreenElement(origGet) {
        if (isFullscreenSpoofActive()) {
            return (activeFullscreenElement && activeFullscreenElement.isConnected)
                ? activeFullscreenElement
                : document.documentElement;
        }
        return origGet.call(this);
    }

    [
        'fullscreenElement',
        'webkitFullscreenElement',
        'mozFullScreenElement',
        'msFullscreenElement',
        'webkitCurrentFullScreenElement'
    ].forEach(prop => patchProtoGetter(Document.prototype, prop, getEffectiveFullscreenElement));

    [
        'fullscreenEnabled',
        'webkitFullscreenEnabled',
        'mozFullScreenEnabled',
        'msFullscreenEnabled'
    ].forEach(prop => patchProtoGetter(Document.prototype, prop, () => true));

    [
        'fullscreen',
        'webkitIsFullScreen',
        'mozFullScreen'
    ].forEach(prop => patchProtoGetter(Document.prototype, prop, () => Boolean(isFullscreenSpoofActive())));

    function fakeRequestFullscreen(target, thisArg, args) {
        fakeFullscreenActive = true;
        activeFullscreenElement = thisArg || document.documentElement;
        try {
            const res = Reflect.apply(target, thisArg, args);
            if (res && typeof res.catch === 'function') {
                return res.catch(() => Promise.resolve());
            }
        } catch (e) { }
        return Promise.resolve();
    }

    patchMethod(Element.prototype, 'requestFullscreen', fakeRequestFullscreen);
    patchMethod(Element.prototype, 'webkitRequestFullscreen', fakeRequestFullscreen);
    patchMethod(Element.prototype, 'webkitRequestFullScreen', fakeRequestFullscreen);
    patchMethod(Element.prototype, 'mozRequestFullScreen', fakeRequestFullscreen);
    patchMethod(Element.prototype, 'msRequestFullscreen', fakeRequestFullscreen);

    patchMethod(Document.prototype, 'exitFullscreen', () => Promise.resolve());
    patchMethod(Document.prototype, 'webkitExitFullscreen', () => Promise.resolve());
    patchMethod(Document.prototype, 'webkitCancelFullScreen', () => Promise.resolve());
    patchMethod(Document.prototype, 'mozCancelFullScreen', () => Promise.resolve());
    patchMethod(Document.prototype, 'msExitFullscreen', () => Promise.resolve());

    patchProtoGetter(window, 'innerWidth', (origGet) => {
        if (isFullscreenSpoofActive()) return screen.width || origGet.call(window);
        return origGet.call(window);
    });

    patchProtoGetter(window, 'innerHeight', (origGet) => {
        if (isFullscreenSpoofActive()) return screen.height || origGet.call(window);
        return origGet.call(window);
    });

    patchProtoGetter(window, 'outerWidth', (origGet) => {
        if (isFullscreenSpoofActive()) return screen.width || origGet.call(window);
        return origGet.call(window);
    });

    patchProtoGetter(window, 'outerHeight', (origGet) => {
        if (isFullscreenSpoofActive()) return screen.height || origGet.call(window);
        return origGet.call(window);
    });

    ['screenX', 'screenLeft'].forEach(prop => {
        patchProtoGetter(window, prop, (origGet) => {
            if (isFullscreenSpoofActive()) return screen.availLeft || 0;
            return origGet.call(window);
        });
    });

    ['screenY', 'screenTop'].forEach(prop => {
        patchProtoGetter(window, prop, (origGet) => {
            if (isFullscreenSpoofActive()) return screen.availTop || 0;
            return origGet.call(window);
        });
    });

    patchProtoGetter(Element.prototype, 'clientWidth', function (origGet) {
        if (this === document.documentElement && isFullscreenSpoofActive()) {
            return screen.width || origGet.call(this);
        }
        return origGet.call(this);
    });

    patchProtoGetter(Element.prototype, 'clientHeight', function (origGet) {
        if (this === document.documentElement && isFullscreenSpoofActive()) {
            return screen.height || origGet.call(this);
        }
        return origGet.call(this);
    });

    const fullscreenAndResizeEvents = [
        'fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange',
        'fullscreenerror', 'webkitfullscreenerror', 'mozfullscreenerror', 'MSFullscreenError',
        'resize'
    ];

    fullscreenAndResizeEvents.forEach(evName => {
        const blocker = (e) => {
            if (!isEnabled) return;
            const spoofActive = isFullscreenSpoofActive();
            if (evName !== 'resize' && spoofActive && !activeFullscreenElement) {
                activeFullscreenElement = document.documentElement;
            }
            if (spoofActive || evName !== 'resize') {
                e.stopImmediatePropagation();
            }
        };
        window.addEventListener(evName, blocker, true);
        document.addEventListener(evName, blocker, true);
    });

    // ==================== 2. ВИДИМОСТЬ И ФОКУС ВКЛАДКИ ====================
    patchProtoGetter(Document.prototype, 'hidden', () => false);
    patchProtoGetter(Document.prototype, 'webkitHidden', () => false);
    patchProtoGetter(Document.prototype, 'visibilityState', () => 'visible');
    patchProtoGetter(Document.prototype, 'webkitVisibilityState', () => 'visible');

    patchMethod(Document.prototype, 'hasFocus', () => true);

    const proctorEvents = [
        'blur', 'focusout', 'focusin', 'focus',
        'visibilitychange', 'webkitvisibilitychange',
        'pagehide', 'pageshow', 'freeze', 'resume',
        'mouseleave', 'mouseout'
    ];

    proctorEvents.forEach(evName => {
        const handler = (e) => {
            if (!isEnabled) return;
            if (evName === 'mouseleave' || evName === 'mouseout') {
                if (e.target === document || e.target === window || !e.relatedTarget) {
                    e.stopImmediatePropagation();
                }
            } else if (evName === 'focus' || evName === 'focusin') {
                if (e.target === window || e.target === document) {
                    e.stopImmediatePropagation();
                }
            } else if (evName === 'blur' || evName === 'focusout') {
                if (e.target === window || e.target === document) {
                    e.stopImmediatePropagation();
                }
            } else if (evName === 'pagehide' || evName === 'freeze') {
                if (!e.persisted) {
                    e.stopImmediatePropagation();
                }
            } else {
                e.stopImmediatePropagation();
            }
        };
        window.addEventListener(evName, handler, true);
        document.addEventListener(evName, handler, true);
    });

    // ==================== 3. ЗАЩИТА ОТ КОНТРОЛЯ КЛАВИШ ====================
    ['keydown', 'keyup', 'keypress'].forEach(evName => {
        const keyGuard = (e) => {
            if (!isEnabled) return;

            const code = e.code || '';
            const key = (e.key || '').toLowerCase();

            const isEscape = key === 'escape' || code === 'Escape';
            const isF11 = key === 'f11' || code === 'F11' || e.keyCode === 122;
            const isSystemMod = e.altKey || e.metaKey ||
                key === 'alt' || key === 'tab' || key === 'meta' || key === 'os' || isEscape;

            const isBrowserNav = (e.ctrlKey || e.metaKey) && (
                code === 'Tab' ||
                code === 'KeyT' ||
                code === 'KeyW' ||
                code === 'KeyN' ||
                code === 'PageUp' ||
                code === 'PageDown' ||
                /^Digit[1-9]$/.test(code) ||
                ['t', 'е', 'w', 'ц', 'n', 'т'].includes(key)
            );

            const isInspectOrShot = e.key === 'F12' || e.key === 'PrintScreen' ||
                ((e.ctrlKey || e.metaKey) && e.shiftKey && ['KeyI', 'KeyJ', 'KeyC'].includes(code));

            if (isF11) {
                fakeFullscreenActive = true;
                e.stopImmediatePropagation();
                return;
            }

            if (isSystemMod || isBrowserNav || isInspectOrShot) {
                if (evName === 'keydown' && e.currentTarget === window && e.altKey && !e.repeat) {
                    if (code === 'KeyQ' || key === 'q' || key === 'й') {
                        window.postMessage({ type: 'GEMINI_CLOSE_POPUP' }, '*');
                    } else if (code === 'KeyA' || key === 'a' || key === 'ф') {
                        window.postMessage({ type: 'GEMINI_OPEN_ASSIST' }, '*');
                    }
                }
                e.stopImmediatePropagation();
            }
        };
        window.addEventListener(evName, keyGuard, true);
        document.addEventListener(evName, keyGuard, true);
    });

    // ==================== 4. ЗАЩИТА ОТ CAPTURE, ПЕЧАТИ И РАЗРЕШЕНИЙ ====================
    if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
        patchMethod(navigator.mediaDevices, 'getDisplayMedia', () => {
            const canvas = document.createElement('canvas');
            canvas.width = screen.width || 1920;
            canvas.height = screen.height || 1080;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            }
            return Promise.resolve(canvas.captureStream(5));
        });
    }

    if (window.MediaStreamTrack && MediaStreamTrack.prototype.getSettings) {
        patchMethod(MediaStreamTrack.prototype, 'getSettings', (target, thisArg, args) => {
            const settings = Reflect.apply(target, thisArg, args);
            if (settings && settings.displaySurface) {
                settings.displaySurface = 'monitor';
            }
            return settings;
        });
    }

    ['beforeprint', 'afterprint'].forEach(evName => {
        window.addEventListener(evName, (e) => {
            if (isEnabled) {
                e.stopImmediatePropagation();
            }
        }, true);
    });

    if (window.matchMedia) {
        patchMethod(window, 'matchMedia', (target, thisArg, args) => {
            const mediaQueryString = args[0];
            if (typeof mediaQueryString === 'string' && mediaQueryString.includes('print')) {
                return {
                    matches: false,
                    media: mediaQueryString,
                    onchange: null,
                    addListener: () => { },
                    removeListener: () => { },
                    addEventListener: () => { },
                    removeEventListener: () => { },
                    dispatchEvent: () => false
                };
            }
            const realMql = Reflect.apply(target, thisArg, args);
            if (typeof mediaQueryString === 'string' && /display-mode\s*:\s*fullscreen/i.test(mediaQueryString) && realMql) {
                return new Proxy(realMql, {
                    get(obj, prop) {
                        if (prop === 'matches') {
                            return isFullscreenSpoofActive() ? true : obj.matches;
                        }
                        if (prop === 'addEventListener') {
                            return (type, fn, opts) => {
                                if (type === 'change' && typeof fn === 'function') {
                                    return obj.addEventListener(type, (ev) => {
                                        if (!isFullscreenSpoofActive()) fn.call(obj, ev);
                                    }, opts);
                                }
                                return obj.addEventListener(type, fn, opts);
                            };
                        }
                        if (prop === 'addListener') {
                            return (fn) => {
                                if (typeof fn === 'function') {
                                    return obj.addListener((ev) => {
                                        if (!isFullscreenSpoofActive()) fn.call(obj, ev);
                                    });
                                }
                            };
                        }
                        const val = Reflect.get(obj, prop, obj);
                        return typeof val === 'function' ? val.bind(obj) : val;
                    },
                    set(obj, prop, value) {
                        if (prop === 'onchange' && typeof value === 'function') {
                            obj.onchange = (ev) => {
                                if (!isFullscreenSpoofActive()) value.call(obj, ev);
                            };
                            return true;
                        }
                        obj[prop] = value;
                        return true;
                    }
                });
            }
            return realMql;
        });
    }

    if (navigator.permissions && navigator.permissions.query) {
        patchMethod(navigator.permissions, 'query', (target, thisArg, args) => {
            const queryObj = args[0];
            if (queryObj && ['camera', 'microphone', 'notifications', 'display-capture'].includes(queryObj.name)) {
                return Promise.resolve({
                    state: 'granted',
                    name: queryObj.name,
                    onchange: null
                });
            }
            return Reflect.apply(target, thisArg, args);
        });
    }

    // ==================== 5. НЕЙТРАЛИЗАЦИЯ ФУНКЦИЙ БЛОКИРОВКИ ЭКЗАМЕНА ====================
    const blockNames = [
        'block', 'onBlock', 'stopTest', 'pauseExam', 'lockScreen',
        'examViolation', 'reportCheating', 'proctorWarning', 'onViolation'
    ];
    blockNames.forEach(name => {
        if (typeof window[name] === 'function') {
            patchMethod(window, name, () => false);
        }
    });
})();
