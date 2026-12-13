const themeToggleBtn = document.getElementById('theme-toggle');
const assistantCheckbox = document.getElementById('assistant-active');
const bypassCheckbox = document.getElementById('bypass-active');
const opacitySlider = document.getElementById('opacity-slider');
const opacityVal = document.getElementById('opacity-val');
const providerModeSelect = document.getElementById('provider-mode');
const saveBtn = document.getElementById('save');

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

if (opacitySlider && opacityVal) {
    const handleOpacityChange = () => {
        const val = parseInt(opacitySlider.value, 10);
        opacityVal.innerText = `${val}%`;

    };
    opacitySlider.addEventListener('input', handleOpacityChange);
    opacitySlider.addEventListener('change', () => {
        chrome.storage.sync.set({ windowOpacity: Number(opacitySlider.value) }, storageFailed);
    });
}

function storageFailed() {
    const error = chrome.runtime.lastError;
    if (!error) return false;
    statusDiv.style.color = '#ef4444';
    statusDiv.innerText = 'Ошибка настроек: ' + error.message;
    return true;
}

saveBtn.disabled = true;
chrome.storage.sync.get(
    ['geminiApiKey', 'geminiApiKeys', 'groqApiKey', 'providerMode', 'theme', 'assistantEnabled', 'bypassEnabled', 'isEnabled', 'windowOpacity'],
    (data) => {
        if (storageFailed()) return;
        saveBtn.disabled = false;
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

        const savedOpacity = data.windowOpacity !== undefined ? data.windowOpacity : 1;
        if (opacitySlider && opacityVal) {
            opacitySlider.value = savedOpacity;
            opacityVal.innerText = `${opacitySlider.value}%`;
        }

        const isLight = data.theme === 'light';
        updateThemeUI(isLight);
    }
);

themeToggleBtn.addEventListener('click', () => {
    const isCurrentLight = document.documentElement.classList.contains('light');
    const newTheme = isCurrentLight ? 'dark' : 'light';
    chrome.storage.sync.set({ theme: newTheme }, () => {
        if (storageFailed()) return;
        updateThemeUI(newTheme === 'light');
    });
});

saveBtn.addEventListener('click', () => {
    const k1 = apiKeyInput1.value.trim();
    const k2 = apiKeyInput2.value.trim();
    const k3 = apiKeyInput3.value.trim();
    const groqKey = groqApiKeyInput.value.trim();
    const providerMode = providerModeSelect ? providerModeSelect.value : 'auto-hybrid';

    const assistantEnabled = assistantCheckbox.checked;
    const bypassEnabled = bypassCheckbox.checked;
    const windowOpacity = opacitySlider ? parseInt(opacitySlider.value, 10) : 1;

    const validGeminiKeys = [k1, k2, k3].filter((k, idx, arr) => k && arr.indexOf(k) === idx);

    if (assistantEnabled) {
        const missing = providerMode === 'groq-only' ? !groqKey :
            providerMode === 'gemini-only' ? !validGeminiKeys.length :
            !groqKey && !validGeminiKeys.length;
        if (missing) {
            statusDiv.style.color = '#ef4444';
            statusDiv.innerText = providerMode === 'groq-only' ? 'Укажите ключ Groq' :
                providerMode === 'gemini-only' ? 'Укажите ключ Gemini' : 'Укажите ключ Gemini или Groq';
            return;
        }
    }
    saveBtn.disabled = true;
    chrome.storage.sync.set({
        geminiApiKey: validGeminiKeys[0] || '',
        geminiApiKeys: validGeminiKeys,
        groqApiKey: groqKey,
        providerMode: providerMode,
        assistantEnabled: assistantEnabled,
        bypassEnabled: bypassEnabled,
        isEnabled: bypassEnabled,
        windowOpacity: windowOpacity
    }, () => {
        if (storageFailed()) {
            saveBtn.disabled = false;
            return;
        }
        statusDiv.style.color = '#34a853';
        statusDiv.innerText = 'Настройки сохранены!';
        setTimeout(() => {
            statusDiv.innerText = '';
            window.close();
        }, 700);
    });
});
