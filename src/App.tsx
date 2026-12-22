import {
  ArrowLeftRight,
  ArrowRight,
  Camera,
  Check,
  Copy,
  Loader2,
  Mic,
  MicOff,
  Moon,
  Settings,
  Sun,
  Trash2,
  Type,
  Upload,
  Volume2,
  Globe,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { AtmosphereScene } from './components/AtmosphereScene';
import { FlagIcon } from './components/LanguageFlags';
import { OpenLangLogo } from './components/OpenLangLogo';
import {
  clampToMaxWords,
  countWords,
  MAX_WORDS,
  SUPPORTED_LANGUAGES,
  translateViaApi,
  type LangCode,
} from './utils/translatorApi';

type TabId = 'text' | 'camera' | 'voice' | 'settings';
type ThemeMode = 'dark' | 'light';

interface ToastState {
  message: string;
  tone: 'info' | 'error';
  id: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly [index: number]: { readonly transcript: string };
}

interface SpeechRecognitionEventLike {
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  TextDetector?: new () => { detect: (source: ImageBitmap) => Promise<Array<{ rawValue: string }>> };
}

const STORAGE_THEME_KEY = 'offline-translator-theme';
const STORAGE_SPEED_KEY = 'offline-translator-speed';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('text');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY);
      return saved === 'light' || saved === 'dark' ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [speechSpeed, setSpeechSpeed] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_SPEED_KEY));
      return Number.isFinite(saved) && saved >= 0.5 && saved <= 1.5 ? saved : 1.0;
    } catch {
      return 1.0;
    }
  });

  const [sourceLang, setSourceLang] = useState<LangCode>('en');
  const [targetLang, setTargetLang] = useState<LangCode>('fr');
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [partialNotice, setPartialNotice] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationKey, setTranslationKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [speakingCard, setSpeakingCard] = useState<'input' | 'output' | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Camera state
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [ocrText, setOcrText] = useState('');
  const [ocrStatus, setOcrStatus] = useState<string>('');
  const [isScanning, setIsScanning] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Voice state
  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceSupported, setVoiceSupported] = useState(true);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const swapRotationRef = useRef(0);
  const [swapRotation, setSwapRotation] = useState(0);

  const showToast = useCallback((message: string, tone: 'info' | 'error' = 'info') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, tone, id: Date.now() });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  // Sync Tailwind dark class + localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore storage errors in private browsing
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#020407' : '#242F49');
    }
  }, [theme]);

  // Persist speech speed
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SPEED_KEY, String(speechSpeed));
    } catch {
      // Ignore storage errors
    }
  }, [speechSpeed]);

  // Check Web Speech API support once
  useEffect(() => {
    const w = window as SpeechRecognitionWindow;
    setVoiceSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Cleanup object URL on change/unmount
  useEffect(() => {
    return () => {
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  // Debounced word counter
  useEffect(() => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      setWordCount(countWords(inputText));
    }, 100);
  }, [inputText]);

  const handleInputChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const raw = e.target.value;
    const count = countWords(raw);
    if (count > MAX_WORDS) {
      const clamped = clampToMaxWords(raw, MAX_WORDS);
      setInputText(clamped);
      setWordCount(MAX_WORDS);
      showToast('Word limit reached (100 words max).', 'error');
      return;
    }
    setInputText(raw);
  };

  const runTranslation = useCallback(
    async (textToTranslate: string, src: LangCode, tgt: LangCode) => {
      const trimmed = textToTranslate.trim();
      if (!trimmed) {
        showToast('Please enter some text to translate.', 'error');
        return;
      }
      const words = countWords(trimmed);
      if (words > MAX_WORDS) {
        showToast(`Please keep text under ${MAX_WORDS} words.`, 'error');
        return;
      }

      setIsTranslating(true);
      setPartialNotice('');

      const result = await translateViaApi(trimmed, src, tgt);
      setIsTranslating(false);

      if ('error' in result) {
        showToast(result.error, 'error');
        return;
      }

      setOutputText(result.translation);
      setTranslationKey((k) => k + 1);
      setPartialNotice('');
    },
    [showToast]
  );

  const handleSwap = () => {
    swapRotationRef.current += 180;
    setSwapRotation(swapRotationRef.current);
    const nextSource = targetLang;
    const nextTarget = sourceLang;
    setSourceLang(nextSource);
    setTargetLang(nextTarget);

    if (outputText) {
      const clampedPrevOutput = clampToMaxWords(outputText, MAX_WORDS);
      const prevInput = inputText;
      setInputText(clampedPrevOutput);
      setWordCount(countWords(clampedPrevOutput));
      setOutputText(prevInput);
      setPartialNotice('');
      if (prevInput) {
        setTranslationKey((k) => k + 1);
      }
    }
  };

  const handleClear = () => {
    setInputText('');
    setOutputText('');
    setPartialNotice('');
    setWordCount(0);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeakingCard(null);
    }
  };

  const handleCopy = async () => {
    if (!outputText) {
      showToast('Nothing to copy yet.', 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      showToast('Copied!', 'info');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy method for restricted iframes
      const area = document.createElement('textarea');
      area.value = outputText;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        showToast('Copied!', 'info');
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        showToast('Could not copy text in this browser.', 'error');
      } finally {
        document.body.removeChild(area);
      }
    }
  };

  const handleSpeak = (text: string, lang: LangCode, which: 'input' | 'output') => {
    const clean = text.trim();
    if (!clean) {
      showToast('Nothing to read aloud.', 'error');
      return;
    }
    if (!('speechSynthesis' in window)) {
      showToast('Speech playback is not supported in this browser.', 'error');
      return;
    }

    if (speakingCard === which) {
      window.speechSynthesis.cancel();
      setSpeakingCard(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    const targetSpeechCode = SUPPORTED_LANGUAGES[lang].speechCode;
    utterance.lang = targetSpeechCode;
    utterance.rate = speechSpeed;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === targetSpeechCode.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(lang));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onend = () => setSpeakingCard(null);
    utterance.onerror = () => {
      setSpeakingCard(null);
      showToast('Could not play audio on this device.', 'error');
    };

    setSpeakingCard(which);
    window.speechSynthesis.speak(utterance);
  };

  // Camera OCR flow (browser TextDetector when available + editable review)
  const handleImageSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please choose a valid image file.', 'error');
      return;
    }

    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    const url = URL.createObjectURL(file);
    setImagePreviewUrl(url);
    setIsScanning(true);
    setOcrStatus('Scanning image...');

    try {
      const w = window as SpeechRecognitionWindow;
      if (w.TextDetector && typeof createImageBitmap === 'function') {
        const bitmap = await createImageBitmap(file);
        const detector = new w.TextDetector();
        const blocks = await detector.detect(bitmap);
        bitmap.close();
        const extracted = blocks
          .map((b) => b.rawValue.trim())
          .filter(Boolean)
          .join(' ');
        if (extracted) {
          const clamped = clampToMaxWords(extracted, MAX_WORDS);
          setOcrText(clamped);
          setOcrStatus('Text extracted! Review below and translate.');
          showToast('Text extracted from photo.', 'info');
        } else {
          setOcrStatus('No text detected automatically. Type or edit the text below.');
        }
      } else {
        setOcrStatus(
          'Browser text scan is unavailable here. Type the photo text below, or set OCR_SPACE_API_KEY on Render.'
        );
      }
    } catch {
      setOcrStatus(
        'Could not auto-scan in this browser. Type the photo text below, or use the Render /api/ocr endpoint.'
      );
    } finally {
      setIsScanning(false);
      // Reset input so re-selecting the same photo triggers change
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleTranslateFromCamera = () => {
    const cleaned = clampToMaxWords(ocrText.trim(), MAX_WORDS);
    if (!cleaned) {
      showToast('Enter or scan text from the image first.', 'error');
      return;
    }
    setInputText(cleaned);
    setWordCount(countWords(cleaned));
    setActiveTab('text');
    runTranslation(cleaned, sourceLang, targetLang);
  };

  // Voice Speech-to-Text flow
  const toggleListening = () => {
    const w = window as SpeechRecognitionWindow;
    const RecognitionCtor = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      showToast('Speech-to-text is not supported in this browser. Try Chrome or Edge.', 'error');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new RecognitionCtor();
    recognition.lang = SUPPORTED_LANGUAGES[sourceLang].speechCode;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognitionRef.current = recognition;

    let latestTranscript = '';

    recognition.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0].transcript;
      }
      latestTranscript = clampToMaxWords(combined.trim(), MAX_WORDS);
      setVoiceTranscript(latestTranscript);
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === 'not-allowed') {
        showToast('Microphone access was blocked. Please allow mic permission.', 'error');
      } else if (event.error === 'no-speech') {
        showToast('No speech heard. Please try again.', 'error');
      } else {
        showToast('Voice recognition stopped. Please try again.', 'error');
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      if (latestTranscript) {
        setInputText(latestTranscript);
        setWordCount(countWords(latestTranscript));
        setActiveTab('text');
        runTranslation(latestTranscript, sourceLang, targetLang);
      }
    };

    try {
      setVoiceTranscript('');
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      showToast('Could not start microphone. Please try again.', 'error');
    }
  };

  const navItems: Array<{ id: TabId; label: string; icon: typeof Type }> = [
    { id: 'text', label: 'Text', icon: Type },
    { id: 'camera', label: 'Camera', icon: Camera },
    { id: 'voice', label: 'Voice', icon: Mic },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const isNearLimit = wordCount >= 90;
  const isAtLimit = wordCount >= MAX_WORDS;

  return (
    <div className="app-shell relative flex min-h-dvh w-full flex-col overflow-x-hidden">
      {/* Full-screen serene night-sky / peach-sunrise landscape backdrop */}
      <AtmosphereScene theme={theme} />

      {/* Full-width top header: OpenLang top-left, Day/Night toggle top-right */}
      <header className="relative z-10 flex w-full items-center justify-between px-5 pt-5 sm:px-8 sm:pt-6">
        <div className="flex items-center gap-2.5 shrink-0">
          <OpenLangLogo />
          <span className="text-[20px] font-bold tracking-[0.01em] sm:text-[22px] whitespace-nowrap">
            OpenLang
          </span>
        </div>

        <div
          className="glass-card flex items-center rounded-full p-1 shrink-0"
          role="group"
          aria-label="Theme mode"
        >
          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-label="Switch to Day mode"
            aria-pressed={theme === 'light'}
            className="flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all whitespace-nowrap shrink-0"
            style={
              theme === 'light'
                ? {
                    background: 'linear-gradient(135deg, var(--peach) 0%, var(--red) 100%)',
                    color: '#FFFFFF',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            <Sun className="h-3.5 w-3.5" />
            <span>Day</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            aria-label="Switch to Night mode"
            aria-pressed={theme === 'dark'}
            className="flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all whitespace-nowrap shrink-0"
            style={
              theme === 'dark'
                ? {
                    background: 'linear-gradient(135deg, var(--peach) 0%, var(--red) 100%)',
                    color: '#FFFFFF',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            <Moon className="h-3.5 w-3.5" />
            <span>Night</span>
          </button>
        </div>
      </header>

      {/* Main full-screen scrollable content area */}
      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 pb-24 pt-5 sm:px-8 sm:pt-7">
        {/* Friendly centered welcome message */}
        <div className="mb-6 text-center">
          <h1 className="text-[24px] font-bold tracking-[0.01em] sm:text-[28px] [text-wrap:balance]">
            Language should never stop connection
          </h1>
          <p
            className="mx-auto mt-1.5 max-w-md text-[13px] font-medium leading-relaxed sm:text-[14px]"
            style={{ color: 'var(--text-secondary)' }}
          >
            Bringing people closer across English and French — fast, clear, and powered by live translation API.
          </p>
        </div>

        {/* Language selector row: [Flag English] [swap] [Flag French] */}
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="glass-card flex h-12 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-[20px] px-4">
            <FlagIcon code={sourceLang} className="h-6 w-6" />
            <span className="truncate text-sm font-semibold">
              {SUPPORTED_LANGUAGES[sourceLang].name}
            </span>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            aria-label="Swap languages"
            className="swap-btn flex h-12 w-12 shrink-0 items-center justify-center rounded-full"
            style={{ transform: `rotate(${swapRotation}deg)` }}
          >
            <ArrowLeftRight className="h-[18px] w-[18px]" />
          </button>

          <div className="glass-card flex h-12 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-[20px] px-4">
            <FlagIcon code={targetLang} className="h-6 w-6" />
            <span className="truncate text-sm font-semibold">
              {SUPPORTED_LANGUAGES[targetLang].name}
            </span>
          </div>
        </div>

          {/* Active Tab View */}
          <main className="flex flex-1 flex-col">
            {activeTab === 'text' && (
              <div className="tab-fade-in flex flex-1 flex-col gap-4">
                {/* Input Card */}
                <section className="glass-card flex flex-col rounded-[24px] p-5">
                  <label htmlFor="source-input" className="sr-only">
                    Text to translate from {SUPPORTED_LANGUAGES[sourceLang].name}
                  </label>
                  <textarea
                    id="source-input"
                    value={inputText}
                    onChange={handleInputChange}
                    placeholder="Have something to translate?"
                    rows={4}
                    className="calm-scroll w-full resize-none bg-transparent text-[15px] font-medium leading-relaxed placeholder:opacity-55 focus:outline-none"
                    style={{ color: 'var(--text-primary)' }}
                  />

                  <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
                    <span
                      className="text-xs font-semibold tabular-nums"
                      style={{
                        color: isAtLimit
                          ? 'var(--red)'
                          : isNearLimit
                            ? 'var(--peach)'
                            : 'var(--text-muted)',
                      }}
                    >
                      {wordCount}/{MAX_WORDS} words
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleClear}
                        disabled={!inputText && !outputText}
                        aria-label="Clear text"
                        className="btn-icon flex h-11 w-11 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-[18px] w-[18px]" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSpeak(inputText, sourceLang, 'input')}
                        disabled={!inputText.trim()}
                        aria-label="Read input aloud"
                        className="btn-icon flex h-11 w-11 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-40"
                        style={
                          speakingCard === 'input'
                            ? { background: 'var(--wine)', color: 'var(--peach)' }
                            : undefined
                        }
                      >
                        <Volume2 className="h-[18px] w-[18px]" />
                      </button>
                    </div>
                  </div>
                </section>

                {/* Center Translate Pill Button */}
                <div className="flex justify-center py-0.5">
                  <button
                    type="button"
                    onClick={() => runTranslation(inputText, sourceLang, targetLang)}
                    disabled={isTranslating}
                    className="btn-translate flex h-12 min-w-[196px] items-center justify-center gap-2.5 rounded-full px-7 text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-75"
                  >
                    {isTranslating ? (
                      <>
                        <Loader2 className="h-[18px] w-[18px] animate-spin" />
                        <span>Translating...</span>
                      </>
                    ) : (
                      <>
                        <span>Translate</span>
                        <ArrowRight className="h-[18px] w-[18px]" />
                      </>
                    )}
                  </button>
                </div>

                {/* Output Card */}
                <section className="glass-card flex flex-1 flex-col justify-between rounded-[24px] p-5 min-h-[160px]">
                  <div className="flex-1">
                    {outputText ? (
                      <p
                        key={translationKey}
                        className="translation-fade-in text-[16px] font-medium leading-relaxed"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {outputText}
                      </p>
                    ) : (
                      <p
                        className="text-[15px] font-normal leading-relaxed"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Your {SUPPORTED_LANGUAGES[targetLang].name} translation will appear here.
                      </p>
                    )}

                    {partialNotice && (
                      <p
                        className="mt-3 text-[11px] leading-snug"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {partialNotice}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-2 border-t border-white/10 pt-3">
                    <button
                      type="button"
                      onClick={handleCopy}
                      disabled={!outputText}
                      aria-label="Copy translation"
                      className="btn-icon flex h-11 w-11 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {copied ? (
                        <Check className="h-[18px] w-[18px]" style={{ color: 'var(--peach)' }} />
                      ) : (
                        <Copy className="h-[18px] w-[18px]" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSpeak(outputText, targetLang, 'output')}
                      disabled={!outputText}
                      aria-label="Read translation aloud"
                      className="btn-icon flex h-11 w-11 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-40"
                      style={
                        speakingCard === 'output'
                          ? { background: 'var(--wine)', color: 'var(--peach)' }
                          : undefined
                      }
                    >
                      <Volume2 className="h-[18px] w-[18px]" />
                    </button>
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'camera' && (
              <div className="tab-fade-in flex flex-1 flex-col gap-4">
                <section className="glass-card flex flex-col items-center gap-4 rounded-[24px] p-5 text-center">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleImageSelected}
                    className="sr-only"
                    id="camera-file-input"
                  />

                  {imagePreviewUrl ? (
                    <div className="w-full overflow-hidden rounded-[16px] border border-white/15">
                      <img
                        src={imagePreviewUrl}
                        alt="Uploaded photo for text extraction"
                        className="max-h-44 w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div
                      className="flex h-28 w-28 items-center justify-center rounded-full"
                      style={{ background: 'var(--control-bg)', color: 'var(--accent-icon)' }}
                    >
                      <Camera className="h-10 w-10" />
                    </div>
                  )}

                  <div>
                    <h2 className="text-base font-semibold">Scan printed text</h2>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      Take or upload a photo to extract {SUPPORTED_LANGUAGES[sourceLang].name} text
                      before translating.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isScanning}
                    className="btn-translate flex h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold disabled:opacity-70"
                  >
                    {isScanning ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Scanning...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" />
                        <span>{imagePreviewUrl ? 'Choose another photo' : 'Take or upload photo'}</span>
                      </>
                    )}
                  </button>

                  {ocrStatus && (
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {ocrStatus}
                    </p>
                  )}
                </section>

                <section className="glass-card flex flex-1 flex-col gap-3 rounded-[24px] p-5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="ocr-textarea" className="text-xs font-semibold">
                      Extracted text
                    </label>
                    <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {countWords(ocrText)}/{MAX_WORDS} words
                    </span>
                  </div>
                  <textarea
                    id="ocr-textarea"
                    value={ocrText}
                    onChange={(e) => setOcrText(clampToMaxWords(e.target.value, MAX_WORDS))}
                    placeholder="Extracted text appears here. You can also type text from your photo..."
                    rows={3}
                    className="calm-scroll w-full flex-1 resize-none bg-transparent text-sm leading-relaxed placeholder:opacity-55 focus:outline-none"
                    style={{ color: 'var(--text-primary)' }}
                  />
                  <button
                    type="button"
                    onClick={handleTranslateFromCamera}
                    className="btn-translate flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold"
                  >
                    <span>Translate extracted text</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </section>
              </div>
            )}

            {activeTab === 'voice' && (
              <div className="tab-fade-in flex flex-1 flex-col justify-between gap-4">
                <section className="glass-card flex flex-1 flex-col items-center justify-center gap-6 rounded-[26px] p-6 text-center">
                  <div>
                    <h2 className="text-lg font-semibold">
                      Speak in {SUPPORTED_LANGUAGES[sourceLang].name}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      {isListening
                        ? 'Listening now — tap again to stop and translate.'
                        : 'Tap the microphone, speak naturally, and it will translate automatically.'}
                    </p>
                  </div>

                  {/* Pulsing mic button */}
                  <div className="relative flex h-32 w-32 items-center justify-center">
                    {isListening && (
                      <>
                        <span
                          className="mic-pulse-ring absolute inset-0 rounded-full"
                          style={{ background: 'var(--peach)' }}
                        />
                        <span
                          className="mic-pulse-ring absolute inset-3 rounded-full"
                          style={{ background: 'var(--red)', animationDelay: '0.4s' }}
                        />
                      </>
                    )}
                    <button
                      type="button"
                      onClick={toggleListening}
                      aria-label={isListening ? 'Stop listening' : 'Start voice input'}
                      className="btn-translate relative z-10 flex h-24 w-24 items-center justify-center rounded-full"
                    >
                      {isListening ? <MicOff className="h-9 w-9" /> : <Mic className="h-9 w-9" />}
                    </button>
                  </div>

                  <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    {voiceSupported
                      ? `Locale: ${SUPPORTED_LANGUAGES[sourceLang].speechCode}`
                      : 'Speech-to-text is not supported in this browser.'}
                  </p>

                  {voiceTranscript && (
                    <div
                      className="w-full rounded-[16px] px-4 py-3 text-left text-sm"
                      style={{ background: 'var(--control-bg)', color: 'var(--text-primary)' }}
                    >
                      {voiceTranscript}
                    </div>
                  )}
                </section>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="tab-fade-in flex flex-1 flex-col gap-4">
                {/* Online API Mode Badge Card */}
                <section className="glass-card flex items-center justify-between rounded-[22px] px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-full"
                      style={{ background: 'var(--control-bg)', color: 'var(--accent-icon)' }}
                    >
                      <Globe className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold">Translation API</h2>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        Live MyMemory API
                      </p>
                    </div>
                  </div>
                  <span
                    className="rounded-full px-3 py-1 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                    style={{
                      background: 'linear-gradient(135deg, var(--peach) 0%, var(--red) 100%)',
                    }}
                  >
                    API mode: ON
                  </span>
                </section>

                {/* Theme Toggle Card */}
                <section className="glass-card rounded-[22px] p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold">Appearance</h2>
                      <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        Night sky or peach sunrise theme
                      </p>
                    </div>
                    <div
                      className="flex items-center rounded-full p-1"
                      style={{ background: 'var(--control-bg)' }}
                    >
                      <button
                        type="button"
                        onClick={() => setTheme('light')}
                        aria-label="Day theme"
                        className="flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                        style={
                          theme === 'light'
                            ? {
                                background: 'linear-gradient(135deg, var(--peach) 0%, var(--red) 100%)',
                                color: '#FFFFFF',
                              }
                            : { color: 'var(--text-secondary)' }
                        }
                      >
                        <Sun className="h-3.5 w-3.5" />
                        <span>Day</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheme('dark')}
                        aria-label="Night theme"
                        className="flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                        style={
                          theme === 'dark'
                            ? {
                                background: 'linear-gradient(135deg, var(--peach) 0%, var(--red) 100%)',
                                color: '#FFFFFF',
                              }
                            : { color: 'var(--text-secondary)' }
                        }
                      >
                        <Moon className="h-3.5 w-3.5" />
                        <span>Night</span>
                      </button>
                    </div>
                  </div>
                </section>

                {/* Speech Speed Card */}
                <section className="glass-card rounded-[22px] p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold">Speech speed</h2>
                      <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        Voice playback rate for both cards
                      </p>
                    </div>
                    <span
                      className="text-sm font-bold tabular-nums"
                      style={{ color: 'var(--accent-icon)' }}
                    >
                      {speechSpeed.toFixed(1)}×
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="1.5"
                    step="0.1"
                    value={speechSpeed}
                    aria-label="Speech speed"
                    onChange={(e) => setSpeechSpeed(Number(e.target.value))}
                    className="speed-slider"
                  />
                  <div
                    className="mt-2 flex justify-between text-[11px] tabular-nums"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <span>0.5× Slower</span>
                    <span>1.0× Normal</span>
                    <span>1.5× Faster</span>
                  </div>
                </section>

                {/* Supported Languages Card */}
                <section className="glass-card rounded-[22px] p-5">
                  <h2 className="mb-3 text-sm font-semibold">Supported languages</h2>
                  <div className="flex flex-col divide-y divide-white/10">
                    {(['en', 'fr'] as LangCode[]).map((code) => (
                      <div key={code} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                        <div className="flex items-center gap-3">
                          <FlagIcon code={code} className="h-7 w-7" />
                          <div>
                            <p className="text-sm font-semibold">{SUPPORTED_LANGUAGES[code].name}</p>
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                              {SUPPORTED_LANGUAGES[code].native} · {SUPPORTED_LANGUAGES[code].speechCode}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                          Ready
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <p
                  className="pt-2 text-center text-[10px] font-medium tracking-wide opacity-60"
                  style={{ color: 'var(--text-muted)' }}
                >
                  created by palpandi
                </p>
              </div>
            )}
          </main>
        </div>

      {/* Toast Notification */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="toast-in fixed bottom-24 left-1/2 z-50 w-max max-w-[340px] -translate-x-1/2 rounded-full px-5 py-2.5 text-center text-xs font-semibold text-white shadow-xl"
          style={{
            background:
              toast.tone === 'error'
                ? 'var(--red)'
                : 'linear-gradient(135deg, var(--navy-700) 0%, var(--wine) 100%)',
            border: '1px solid rgba(255, 165, 134, 0.35)',
          }}
        >
          {toast.message}
        </div>
      )}

      {/* Full-Width Fixed Bottom Tab Bar (4 tabs: Text, Camera, Voice, Settings) */}
      <nav
        aria-label="Primary navigation"
        className="bottom-nav fixed bottom-0 left-0 right-0 z-40 h-[74px] w-full"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="mx-auto grid h-full w-full max-w-2xl grid-cols-4 items-center px-3">
          {navItems.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl transition-transform active:scale-95"
                style={{
                  color: isActive ? 'var(--peach)' : 'var(--nav-inactive)',
                }}
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.4 : 1.9} />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap shrink-0">
                  {label}
                </span>
                <span
                  aria-hidden="true"
                  className="h-1 w-1 rounded-full transition-opacity"
                  style={{
                    background: 'var(--peach)',
                    opacity: isActive ? 1 : 0,
                  }}
                />
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
