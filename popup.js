const themeToggleBtn = document.getElementById('theme-toggle');
const assistantCheckbox = document.getElementById('assistant-active');
const bypassCheckbox = document.getElementById('bypass-active');
const unlockCopyCheckbox = document.getElementById('unlock-copy');
const opacitySlider = document.getElementById('opacity-slider');
const opacityVal = document.getElementById('opacity-val');
const providerModeSelect = document.getElementById('provider-mode');
const controls = document.querySelectorAll('input, select, button');

const groqApiKeyInput = document.getElementById('groqApiKey');
const apiKeyInput1 = document.getElementById('apiKey1');
const apiKeyInput2 = document.getElementById('apiKey2');
const apiKeyInput3 = document.getElementById('apiKey3');
const statusDiv = document.getElementById('status');

function updateThemeUI(isLight) {
    if (isLight) {
        document.documentElement.classList.add('light');
        themeToggleBtn.innerText = '☀️';
    } else {
        document.documentElement.classList.remove('light');
        themeToggleBtn.innerText = '🌙';
    }
}

function storageFailed() {
    const error = chrome.runtime.lastError;
    if (!error) return false;
    statusDiv.style.color = '#ef4444';
    statusDiv.innerText = 'Ошибка настроек: ' + error.message;
    return true;
}

controls.forEach(control => control.disabled = true);
chrome.storage.sync.get(
    ['geminiApiKey', 'geminiApiKeys', 'groqApiKey', 'providerMode', 'theme', 'assistantEnabled', 'bypassEnabled', 'isEnabled', 'windowOpacity', 'unlockCopy'],
    (data) => {
        if (storageFailed()) return;
        controls.forEach(control => control.disabled = false);
        const keys = Array.isArray(data.geminiApiKeys) ? data.geminiApiKeys : [];
        apiKeyInput1.value = keys[0] || data.geminiApiKey || '';
        apiKeyInput2.value = keys[1] || '';
        apiKeyInput3.value = keys[2] || '';
        groqApiKeyInput.value = data.groqApiKey || '';

        if (providerModeSelect) {
            providerModeSelect.value = data.providerMode || 'auto-hybrid';
        }

        assistantCheckbox.checked = data.assistantEnabled !== undefined ? data.assistantEnabled : (data.isEnabled !== false);
        bypassCheckbox.checked = data.bypassEnabled !== undefined ? data.bypassEnabled : (data.isEnabled !== false);
        unlockCopyCheckbox.checked = data.unlockCopy === true;

        const savedOpacity = data.windowOpacity !== undefined ? data.windowOpacity : 1;
        if (opacitySlider && opacityVal) {
            opacitySlider.value = savedOpacity;
            opacityVal.innerText = `${opacitySlider.value}%`;
        }

        const isLight = data.theme === 'light';
        updateThemeUI(isLight);
    }
);

const keyInputs = [apiKeyInput1, apiKeyInput2, apiKeyInput3];
let pending = {};
let timer;
let revision = 0;

function flush() {
    clearTimeout(timer);
    if (!Object.keys(pending).length) return;
    const changes = pending;
    pending = {};
    const version = revision;
    chrome.storage.sync.set(changes, () => {
        if (storageFailed() || version !== revision) return;
        const mode = providerModeSelect.value;
        const gemini = keyInputs.some(input => input.value.trim());
        const groq = groqApiKeyInput.value.trim();
        const warning = !assistantCheckbox.checked ? '' :
            mode === 'groq-only' && !groq ? 'Укажите ключ Groq' :
            mode === 'gemini-only' && !gemini ? 'Укажите ключ Gemini' :
            !gemini && !groq ? 'Укажите ключ Gemini или Groq' : '';
        statusDiv.style.color = warning ? '#d97706' : '#34a853';
        statusDiv.innerText = warning || 'Сохранено';
    });
}

function save(changes, delay = 0) {
    revision++;
    Object.assign(pending, changes);
    clearTimeout(timer);
    statusDiv.innerText = 'Сохранение…';
    if (delay) timer = setTimeout(flush, delay);
    else flush();
}

themeToggleBtn.addEventListener('click', () => {
    const light = !document.documentElement.classList.contains('light');
    updateThemeUI(light);
    save({ theme: light ? 'light' : 'dark' });
});
assistantCheckbox.addEventListener('change', () => save({ assistantEnabled: assistantCheckbox.checked }));
bypassCheckbox.addEventListener('change', () => save({
    bypassEnabled: bypassCheckbox.checked,
    isEnabled: bypassCheckbox.checked,
    assistantEnabled: assistantCheckbox.checked
}));
unlockCopyCheckbox.addEventListener('change', () => save({ unlockCopy: unlockCopyCheckbox.checked }));
providerModeSelect.addEventListener('change', () => save({ providerMode: providerModeSelect.value }));
opacitySlider.addEventListener('input', () => {
    opacityVal.innerText = opacitySlider.value + '%';
    save({ windowOpacity: Number(opacitySlider.value) }, 250);
});
opacitySlider.addEventListener('change', flush);

for (const input of keyInputs) {
    input.addEventListener('input', () => {
        const keys = [...new Set(keyInputs.map(field => field.value.trim()).filter(Boolean))];
        save({ geminiApiKey: keys[0] || '', geminiApiKeys: keys }, 400);
    });
}
groqApiKeyInput.addEventListener('input', () => save({ groqApiKey: groqApiKeyInput.value.trim() }, 400));
for (const input of [...keyInputs, groqApiKeyInput]) input.addEventListener('change', flush);
document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
});
window.addEventListener('pagehide', flush);
