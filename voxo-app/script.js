// VOXO Translator script
document.addEventListener('DOMContentLoaded', () => {
    // --- PWA Service Worker Registration ---
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('sw.js')
                .then(registration => {
                    console.log('Service Worker registered with scope:', registration.scope);
                })
                .catch(err => {
                    console.error('Service Worker registration failed:', err);
                });
        });
    }

    console.log("VOXO App script loaded.");

    const translateBtn = document.getElementById('translate-btn');
    const sourceText = document.getElementById('source-text');
    const targetText = document.getElementById('target-text');
    const sourceLang = document.getElementById('source-lang');
    const targetLang = document.getElementById('target-lang');
    const swapLangBtn = document.getElementById('swap-lang-btn');

    // --- Language Loading and Swapping ---
    async function populateLanguages() {
        try {
            const res = await fetch("https://libretranslate.de/languages");
            if (!res.ok) throw new Error("Failed to fetch languages");
            const languages = await res.json();

            sourceLang.innerHTML = '';
            targetLang.innerHTML = '';

            languages.forEach(lang => {
                const sourceOption = new Option(lang.name, lang.code);
                const targetOption = new Option(lang.name, lang.code);
                sourceLang.add(sourceOption);
                targetLang.add(targetOption);
            });

            // Set default languages
            sourceLang.value = 'en';
            targetLang.value = 'es';

        } catch (error) {
            console.error("Could not load languages:", error);
            sourceLang.innerHTML = '<option value="en">English</option>';
            targetLang.innerHTML = '<option value="es">Spanish</option>';
            alert("Could not load language list. Using defaults.");
        }
    }

    swapLangBtn.addEventListener('click', () => {
        const sourceValue = sourceLang.value;
        sourceLang.value = targetLang.value;
        targetLang.value = sourceValue;
    });

    // Load languages on startup
    populateLanguages();

    // --- Core Translation Logic ---
    async function translateText() {
        const text = sourceText.value.trim();
        const from = sourceLang.value;
        const to = targetLang.value;

        if (!text) {
            targetText.value = "";
            return;
        }

        targetText.value = "Translating...";

        try {
            const res = await fetch("https://libretranslate.de/translate", {
                method: "POST",
                body: JSON.stringify({
                    q: text,
                    source: from,
                    target: to,
                    format: "text"
                }),
                headers: { "Content-Type": "application/json" }
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => null);
                const errorMessage = errorData?.error || `Request failed with status ${res.status}`;
                throw new Error(`Translation service error: ${errorMessage}`);
            }

            const data = await res.json();

            if (data.translatedText) {
                targetText.value = data.translatedText;

                // Add to history
                const historyItem = {
                    id: Date.now(),
                    sourceText: text,
                    targetText: data.translatedText,
                    sourceLang: from,
                    targetLang: to
                };
                addHistoryItem(historyItem);

                // Check for interstitial ad
                translationCount++;
                if (translationCount >= INTERSTITIAL_TRIGGER_COUNT) {
                    showInterstitialAd();
                    translationCount = 0; // Reset counter
                }

            } else {
                throw new Error("Invalid response format from translation service.");
            }

        } catch (error) {
            console.error("Translation Error:", error);
            let userErrorMessage = "An unknown error occurred.";
            if (error.message.includes("Failed to fetch")) {
                userErrorMessage = "Network Error. Please check your internet connection.";
            } else if (error.message.includes("Translation service error")) {
                userErrorMessage = `Error: ${error.message.replace("Translation service error: ", "")}`;
            } else {
                 userErrorMessage = `Error: ${error.message}`;
            }
            targetText.value = userErrorMessage;
        }
    }

    translateBtn.addEventListener('click', translateText);

    // --- Text-to-Speech Logic ---
    const speakBtn = document.getElementById('speak-btn');

    function speakText() {
        const text = targetText.value.trim();
        const targetLanguage = targetLang.value;

        if (!text || !targetLanguage || !('speechSynthesis' in window)) {
            console.error("Speech Synthesis not supported or no text/language selected.");
            return;
        }

        speechSynthesis.cancel(); // Stop any previous speech

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = targetLanguage;

        // The voices list often loads asynchronously.
        let voices = speechSynthesis.getVoices();
        if (voices.length > 0) {
            let voice = voices.find(v => v.lang === targetLanguage || v.lang.startsWith(targetLanguage));
            utterance.voice = voice;
            speechSynthesis.speak(utterance);
        } else {
            speechSynthesis.onvoiceschanged = () => {
                voices = speechSynthesis.getVoices();
                let voice = voices.find(v => v.lang === targetLanguage || v.lang.startsWith(targetLanguage));
                utterance.voice = voice;
                speechSynthesis.speak(utterance);
                speechSynthesis.onvoiceschanged = null; // Clean up
            };
        }
    }

    if (speakBtn) speakBtn.addEventListener('click', speakText);


    // --- Copy and Share Logic ---
    const copyBtn = document.getElementById('copy-btn');
    const shareBtn = document.getElementById('share-btn');

    if (copyBtn) {
        copyBtn.addEventListener('click', () => {
            const textToCopy = targetText.value;
            if (textToCopy) {
                navigator.clipboard.writeText(textToCopy).then(() => {
                    copyBtn.querySelector('.material-icons').textContent = 'check';
                    setTimeout(() => {
                        copyBtn.querySelector('.material-icons').textContent = 'content_copy';
                    }, 2000);
                }).catch(err => {
                    console.error('Failed to copy text: ', err);
                    alert('Failed to copy text.');
                });
            }
        });
    }

    if (shareBtn) {
        if (!navigator.share) {
            shareBtn.style.display = 'none';
        } else {
            shareBtn.addEventListener('click', async () => {
                const textToShare = targetText.value;
                if (textToShare) {
                    try {
                        await navigator.share({
                            title: 'VOXO Translation',
                            text: textToShare,
                        });
                    } catch (err) {
                        console.error('Error sharing:', err);
                    }
                }
            });
        }
    }


    // --- Speech-to-Text Logic ---
    const voiceInputBtn = document.getElementById('voice-input-btn');
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition && voiceInputBtn) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        voiceInputBtn.addEventListener('click', () => {
            if (voiceInputBtn.classList.contains('recording')) {
                recognition.stop();
                return;
            }
            try {
                recognition.lang = sourceLang.value;
                recognition.start();
            } catch(e) {
                console.error("Could not start voice recognition:", e);
                alert("Could not start voice recognition. It might be already active or an error occurred.");
            }
        });

        recognition.onstart = () => {
            voiceInputBtn.classList.add('recording');
            voiceInputBtn.querySelector('.material-icons').textContent = 'mic_off';
        };

        recognition.onend = () => {
            voiceInputBtn.classList.remove('recording');
            voiceInputBtn.querySelector('.material-icons').textContent = 'mic';
        };

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            sourceText.value = transcript;
            // Trigger translation automatically after successful speech recognition
            translateText();
        };

        recognition.onerror = (event) => {
            console.error("Speech Recognition Error:", event.error);
            alert(`Speech Recognition Error: ${event.error}. Please ensure microphone access is allowed.`);
            if (voiceInputBtn.classList.contains('recording')) {
                voiceInputBtn.classList.remove('recording');
                voiceInputBtn.querySelector('.material-icons').textContent = 'mic';
            }
        };
    } else {
        if (voiceInputBtn) voiceInputBtn.style.display = 'none';
        console.warn("Speech Recognition API not supported in this browser.");
    }

    // --- History Logic ---
    const historyList = document.getElementById('history-list');
    let translationHistory = JSON.parse(localStorage.getItem('translationHistory')) || [];
    const nativeAdPlaceholder = historyList.querySelector('.ad-placeholder-native');

    function renderHistory() {
        const itemsToRemove = historyList.querySelectorAll('li:not(.ad-placeholder-native)');
        itemsToRemove.forEach(item => item.remove());

        // Reverse the array to show newest first, but append them
        // so they appear after the ad placeholder if it's at the top.
        translationHistory.slice().reverse().forEach(item => {
            const li = createHistoryElement(item);
            // insert after the ad placeholder
            historyList.insertBefore(li, nativeAdPlaceholder ? nativeAdPlaceholder.nextSibling : historyList.firstChild);
        });
    }

    function createHistoryElement(item) {
        const li = document.createElement('li');
        li.dataset.id = item.id;
        li.innerHTML = `
            <div class="history-text">
                <small>${item.sourceLang.toUpperCase()}</small>
                <p>${item.sourceText}</p>
            </div>
            <div class="history-translation">
                <small>${item.targetLang.toUpperCase()}</small>
                <p>${item.targetText}</p>
            </div>
            <div class="history-actions">
                <button class="icon-btn delete-history-btn"><i class="material-icons">delete_outline</i></button>
            </div>
        `;
        return li;
    }

    function addHistoryItem(item) {
        // Avoid adding duplicates
        if (translationHistory.some(h => h.sourceText === item.sourceText && h.targetText === item.targetText)) {
            return;
        }

        translationHistory.unshift(item); // Add to the beginning

        if (translationHistory.length > 50) { // Limit history size
            translationHistory.pop();
        }

        localStorage.setItem('translationHistory', JSON.stringify(translationHistory));
        renderHistory();
    }

    function deleteHistoryItem(id) {
        translationHistory = translationHistory.filter(item => item.id !== id);
        localStorage.setItem('translationHistory', JSON.stringify(translationHistory));
        renderHistory();
    }


    // Event delegation for delete buttons
    historyList.addEventListener('click', (e) => {
        const deleteBtn = e.target.closest('.delete-history-btn');
        if (deleteBtn) {
            const li = e.target.closest('li[data-id]');
            if (li) {
                const id = parseInt(li.dataset.id, 10);
                deleteHistoryItem(id);
            }
        }
    });

    // Initial render on load
    renderHistory();


    // --- Ad Logic ---
    // Interstitial Ad
    let translationCount = 0;
    const INTERSTITIAL_TRIGGER_COUNT = 5;
    const interstitialAd = document.getElementById('interstitial-ad');
    const closeInterstitialBtn = document.getElementById('close-interstitial-btn');

    function showInterstitialAd() {
        if (interstitialAd) interstitialAd.style.display = 'flex';
    }

    function hideInterstitialAd() {
        if (interstitialAd) interstitialAd.style.display = 'none';
    }

    if (closeInterstitialBtn) closeInterstitialBtn.addEventListener('click', hideInterstitialAd);

    // --- Rewarded Ad Simulation ---
    const unlockVoicesBtn = document.getElementById('unlock-voices-btn');
    let premiumVoicesUnlocked = localStorage.getItem('voxo-premium-unlocked') === 'true';

    // This function should be called from your ad network's "on reward" callback.
    function grantPremiumAccess() {
        premiumVoicesUnlocked = true;
        localStorage.setItem('voxo-premium-unlocked', 'true');
        alert("Reward granted! Premium features are now unlocked.");
        updateUnlockButton();
    }

    function updateUnlockButton() {
        if (!unlockVoicesBtn) return;
        if (premiumVoicesUnlocked) {
            unlockVoicesBtn.textContent = 'Premium Features Unlocked';
            unlockVoicesBtn.disabled = true;
        } else {
            unlockVoicesBtn.textContent = 'Unlock Premium via Ad';
            unlockVoicesBtn.disabled = false;
        }
    }

    if (unlockVoicesBtn) {
        unlockVoicesBtn.addEventListener('click', () => {
            // AD INTEGRATION:
            // 1. Replace this 'confirm' with your ad network's function to show a rewarded ad.
            // 2. In the ad network's callback for when the user successfully watches the ad,
            //    make sure you call the `grantPremiumAccess()` function defined above.

            if (confirm("Watch a short ad to unlock premium features?")) {
                unlockVoicesBtn.disabled = true;
                unlockVoicesBtn.textContent = 'Loading ad...';

                // --- This setTimeout is a SIMULATION of an ad. ---
                // --- REMOVE THIS and use your ad network's real callbacks. ---
                setTimeout(() => {
                    grantPremiumAccess();
                }, 2500);
            }
        });
    }

    // Initial state
    updateUnlockButton();


    // --- Settings Modal Logic ---
    const settingsBtn = document.getElementById('settings-btn');
    const settingsModal = document.getElementById('settings-modal');
    const closeSettingsBtn = document.getElementById('close-settings-btn');

    if (settingsBtn && settingsModal && closeSettingsBtn) {
        settingsBtn.addEventListener('click', () => {
            settingsModal.style.display = 'flex';
        });
        closeSettingsBtn.addEventListener('click', () => {
            settingsModal.style.display = 'none';
        });
        // Close modal if clicking outside the content
        settingsModal.addEventListener('click', (e) => {
            if (e.target === settingsModal) {
                settingsModal.style.display = 'none';
            }
        });
    }

    // --- Theme Switcher Logic ---
    const themeSwitcher = document.getElementById('theme-switcher');
    const body = document.body;
    // Use a specific key for this app to avoid conflicts
    const currentTheme = localStorage.getItem('voxo-theme');

    function applyTheme(theme) {
        if (theme === 'dark') {
            body.classList.add('dark-theme');
        } else {
            body.classList.remove('dark-theme');
        }
    }

    // Apply saved theme on load
    if (currentTheme) {
        applyTheme(currentTheme);
    }

    if (themeSwitcher) {
        themeSwitcher.addEventListener('click', () => {
            let newTheme = 'light';
            if (!body.classList.contains('dark-theme')) {
                newTheme = 'dark';
            }
            applyTheme(newTheme);
            localStorage.setItem('voxo-theme', newTheme);
        });
    }
});
