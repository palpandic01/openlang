/* OpenLang Translator frontend JavaScript (vanilla JS, connects to Flask API) */

const MAX_WORDS = 100;
const SPEECH_CODES = {
  en: "en-US",
  fr: "fr-FR",
};

const FLAG_SVGS = {
  en: `<svg viewBox="0 0 36 36" width="22" height="22">
    <rect width="36" height="36" fill="#242F49"/>
    <path d="M0 0 L36 36 M36 0 L0 36" stroke="#FFFFFF" stroke-width="6"/>
    <path d="M0 0 L36 36 M36 0 L0 36" stroke="#B51A2B" stroke-width="2.8"/>
    <path d="M18 0 V36 M0 18 H36" stroke="#FFFFFF" stroke-width="9.5"/>
    <path d="M18 0 V36 M0 18 H36" stroke="#B51A2B" stroke-width="5.4"/>
  </svg>`,
  fr: `<svg viewBox="0 0 36 36" width="22" height="22">
    <rect x="0" y="0" width="12" height="36" fill="#242F49"/>
    <rect x="12" y="0" width="12" height="36" fill="#FFFFFF"/>
    <rect x="24" y="0" width="12" height="36" fill="#B51A2B"/>
  </svg>`,
};

// App state
let sourceLang = "en";
let targetLang = "fr";
let speechSpeed = parseFloat(localStorage.getItem("translator_speed") || "1.0");
let currentTheme = localStorage.getItem("translator_theme") || "dark";
let toastTimer = null;
let counterTimer = null;
let recognition = null;
let isListening = false;
let swapDeg = 0;

// DOM references
const sourceFlag = document.getElementById("source-flag");
const targetFlag = document.getElementById("target-flag");
const sourceLabel = document.getElementById("source-label");
const targetLabel = document.getElementById("target-label");
const swapBtn = document.getElementById("swap-btn");

const inputText = document.getElementById("input-text");
const outputText = document.getElementById("output-text");
const wordCounter = document.getElementById("word-counter");
const clearBtn = document.getElementById("clear-btn");
const speakInputBtn = document.getElementById("speak-input-btn");
const speakOutputBtn = document.getElementById("speak-output-btn");
const copyBtn = document.getElementById("copy-btn");

const translateBtn = document.getElementById("translate-btn");
const translateSpinner = document.getElementById("translate-spinner");
const translateLabel = document.getElementById("translate-label");
const translateArrow = document.getElementById("translate-arrow");

const cameraInput = document.getElementById("camera-input");
const cameraTriggerBtn = document.getElementById("camera-trigger-btn");
const cameraPreview = document.getElementById("camera-preview");
const cameraPlaceholder = document.getElementById("camera-placeholder");
const ocrStatus = document.getElementById("ocr-status");
const ocrText = document.getElementById("ocr-text");
const ocrTranslateBtn = document.getElementById("ocr-translate-btn");

const voiceHeading = document.getElementById("voice-heading");
const voiceHint = document.getElementById("voice-hint");
const micBtn = document.getElementById("mic-btn");
const micWrap = micBtn.parentElement;
const voiceTranscript = document.getElementById("voice-transcript");

const themeDayBtn = document.getElementById("theme-day-btn");
const themeNightBtn = document.getElementById("theme-night-btn");
const headerDayBtn = document.getElementById("header-day-btn");
const headerNightBtn = document.getElementById("header-night-btn");
const speedSlider = document.getElementById("speed-slider");
const speedValue = document.getElementById("speed-value");
const apiProviderLabel = document.getElementById("api-provider-label");
const installedLanguagesList = document.getElementById("installed-languages");

const navBtns = document.querySelectorAll(".nav-btn");
const tabPanels = document.querySelectorAll(".tab-panel");
const toastEl = document.getElementById("toast");

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function showToast(message, isError = false) {
  if (toastTimer) clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.classList.remove("hidden", "error");
  if (isError) toastEl.classList.add("error");
  toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 3200);
}

function countWords(text) {
  const clean = text.trim();
  return clean ? clean.split(/\s+/).length : 0;
}

function clampToMaxWords(text) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= MAX_WORDS) return text;
  return words.slice(0, MAX_WORDS).join(" ");
}

function updateLanguageUI() {
  sourceFlag.innerHTML = FLAG_SVGS[sourceLang];
  targetFlag.innerHTML = FLAG_SVGS[targetLang];
  sourceLabel.textContent = sourceLang === "en" ? "English" : "French";
  targetLabel.textContent = targetLang === "en" ? "English" : "French";
  voiceHeading.textContent = `Speak in ${sourceLabel.textContent}`;
}

function updateWordCounterUI() {
  const count = countWords(inputText.value);
  wordCounter.textContent = `${count}/${MAX_WORDS} words`;
  wordCounter.classList.remove("warn", "error");
  if (count >= MAX_WORDS) wordCounter.classList.add("error");
  else if (count >= 90) wordCounter.classList.add("warn");
}

function setLoading(loading) {
  translateBtn.disabled = loading;
  translateSpinner.classList.toggle("hidden", !loading);
  translateArrow.classList.toggle("hidden", loading);
  translateLabel.textContent = loading ? "Translating..." : "Translate";
}

function applyTheme(theme) {
  currentTheme = theme === "light" ? "light" : "dark";
  document.documentElement.classList.toggle("dark", currentTheme === "dark");
  document.documentElement.classList.toggle("light", currentTheme === "light");
  themeDayBtn.classList.toggle("active", currentTheme === "light");
  themeNightBtn.classList.toggle("active", currentTheme === "dark");
  headerDayBtn?.classList.toggle("active", currentTheme === "light");
  headerNightBtn?.classList.toggle("active", currentTheme === "dark");
  localStorage.setItem("translator_theme", currentTheme);
}

function switchTab(tabId) {
  navBtns.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tabId));
  tabPanels.forEach((panel) => panel.classList.toggle("active", panel.id === `tab-${tabId}`));
}

// ---------------------------------------------------------------------------
// API calls
// ---------------------------------------------------------------------------
async function translateNow() {
  const text = inputText.value.trim();
  if (!text) {
    showToast("Please enter some text to translate.", true);
    return;
  }
  if (countWords(text) > MAX_WORDS) {
    showToast(`Maximum ${MAX_WORDS} words allowed.`, true);
    return;
  }

  setLoading(true);
  try {
    const response = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, source: sourceLang, target: targetLang }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || "Translation failed. Please try again.");
    }

    outputText.textContent = data.translation;
    outputText.classList.remove("output-placeholder", "fade-in");
    void outputText.offsetWidth; // trigger animation restart
    outputText.classList.add("fade-in");
  } catch (err) {
    if (err instanceof TypeError) {
      showToast("Server is waking up, please try again in a few seconds.", true);
    } else {
      showToast(err.message || "Could not translate right now.", true);
    }
  } finally {
    setLoading(false);
  }
}

async function loadInstalledLanguages() {
  try {
    const res = await fetch("/api/languages");
    const data = await res.json();
    if (!res.ok || !Array.isArray(data.languages)) throw new Error();
    if (apiProviderLabel && data.provider) {
      apiProviderLabel.textContent = `Live ${data.provider}`;
    }
    installedLanguagesList.innerHTML = data.languages
      .map(
        (lang) =>
          `<li><span>${lang.name} (${lang.native})</span><span>Ready</span></li>`
      )
      .join("");
  } catch {
    installedLanguagesList.innerHTML = `<li class="muted-text">Server is waking up, please try again in a few seconds.</li>`;
  }
}

// ---------------------------------------------------------------------------
// Text-to-speech
// ---------------------------------------------------------------------------
function speakText(text, langCode) {
  const clean = text.trim();
  if (!clean) {
    showToast("Nothing to read aloud.", true);
    return;
  }
  if (!("speechSynthesis" in window)) {
    showToast("Text-to-speech is not supported in this browser.", true);
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = SPEECH_CODES[langCode];
  utterance.rate = speechSpeed;
  window.speechSynthesis.speak(utterance);
}

// ---------------------------------------------------------------------------
// Event listeners
// ---------------------------------------------------------------------------
navBtns.forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

swapBtn.addEventListener("click", () => {
  swapDeg += 180;
  swapBtn.style.transform = `rotate(${swapDeg}deg)`;

  [sourceLang, targetLang] = [targetLang, sourceLang];
  updateLanguageUI();

  if (!outputText.classList.contains("output-placeholder")) {
    const prevInput = inputText.value;
    inputText.value = clampToMaxWords(outputText.textContent);
    outputText.textContent = prevInput || "Your translation will appear here.";
    outputText.classList.toggle("output-placeholder", !prevInput);
    updateWordCounterUI();
  }
});

// Debounced word counter with hard 100-word stop
inputText.addEventListener("input", () => {
  if (countWords(inputText.value) > MAX_WORDS) {
    inputText.value = clampToMaxWords(inputText.value);
    showToast("Word limit reached (100 words max).", true);
  }
  clearTimeout(counterTimer);
  counterTimer = setTimeout(updateWordCounterUI, 80);
});

clearBtn.addEventListener("click", () => {
  inputText.value = "";
  outputText.textContent = "Your translation will appear here.";
  outputText.classList.add("output-placeholder");
  updateWordCounterUI();
  window.speechSynthesis?.cancel();
});

translateBtn.addEventListener("click", translateNow);

copyBtn.addEventListener("click", async () => {
  if (outputText.classList.contains("output-placeholder")) {
    showToast("Nothing to copy yet.", true);
    return;
  }
  try {
    await navigator.clipboard.writeText(outputText.textContent);
    showToast("Copied!");
  } catch {
    showToast("Could not copy text.", true);
  }
});

speakInputBtn.addEventListener("click", () => speakText(inputText.value, sourceLang));
speakOutputBtn.addEventListener("click", () => {
  if (outputText.classList.contains("output-placeholder")) return;
  speakText(outputText.textContent, targetLang);
});

// Camera OCR
cameraTriggerBtn.addEventListener("click", () => cameraInput.click());

cameraInput.addEventListener("change", async () => {
  const file = cameraInput.files?.[0];
  if (!file) return;

  cameraPreview.src = URL.createObjectURL(file);
  cameraPreview.classList.remove("hidden");
  cameraPlaceholder.classList.add("hidden");
  ocrStatus.textContent = "Reading text from photo...";

  const formData = new FormData();
  formData.append("image", file);

  try {
    const res = await fetch("/api/ocr", { method: "POST", body: formData });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || "Could not read image.");
    }
    ocrText.value = data.text || "";
    ocrStatus.textContent = data.text
      ? data.truncated
        ? "Text extracted (trimmed to 100 words)."
        : "Text extracted! Review and tap Translate."
      : data.message || "No text found in image.";
  } catch (err) {
    if (err instanceof TypeError) {
      ocrStatus.textContent = "Server is waking up, please try again in a few seconds.";
      showToast("Server is waking up, please try again in a few seconds.", true);
    } else {
      ocrStatus.textContent = err.message;
      showToast(err.message, true);
    }
  }
});

ocrTranslateBtn.addEventListener("click", () => {
  const text = ocrText.value.trim();
  if (!text) {
    showToast("Scan or enter text first.", true);
    return;
  }
  inputText.value = clampToMaxWords(text);
  updateWordCounterUI();
  switchTab("text");
  translateNow();
});

// Voice Speech-to-Text
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!SpeechRecognition) {
  voiceHint.textContent = "Speech-to-text is not supported in this browser. Try Chrome or Edge.";
}

micBtn.addEventListener("click", () => {
  if (!SpeechRecognition) {
    showToast("Speech-to-text is not supported in this browser.", true);
    return;
  }

  if (isListening && recognition) {
    recognition.stop();
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = SPEECH_CODES[sourceLang];
  recognition.interimResults = true;
  recognition.continuous = false;

  let finalText = "";
  recognition.onresult = (event) => {
    let combined = "";
    for (let i = 0; i < event.results.length; i += 1) {
      combined += event.results[i][0].transcript;
    }
    finalText = clampToMaxWords(combined.trim());
    voiceTranscript.textContent = finalText;
    voiceTranscript.classList.remove("hidden");
  };

  recognition.onerror = () => {
    isListening = false;
    micWrap.classList.remove("listening");
    showToast("Voice input stopped. Please check mic permission.", true);
  };

  recognition.onend = () => {
    isListening = false;
    micWrap.classList.remove("listening");
    if (finalText) {
      inputText.value = finalText;
      updateWordCounterUI();
      switchTab("text");
      translateNow();
    }
  };

  isListening = true;
  micWrap.classList.add("listening");
  recognition.start();
});

// Settings & header theme toggle
themeDayBtn.addEventListener("click", () => applyTheme("light"));
themeNightBtn.addEventListener("click", () => applyTheme("dark"));
headerDayBtn?.addEventListener("click", () => applyTheme("light"));
headerNightBtn?.addEventListener("click", () => applyTheme("dark"));

speedSlider.value = String(speechSpeed);
speedValue.textContent = `${speechSpeed.toFixed(1)}×`;
speedSlider.addEventListener("input", () => {
  speechSpeed = parseFloat(speedSlider.value);
  speedValue.textContent = `${speechSpeed.toFixed(1)}×`;
  localStorage.setItem("translator_speed", String(speechSpeed));
});

// Init
applyTheme(currentTheme);
updateLanguageUI();
updateWordCounterUI();
loadInstalledLanguages();
