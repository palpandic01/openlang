export type LangCode = 'en' | 'fr';

export const MAX_WORDS = 100;

export const SUPPORTED_LANGUAGES: Record<
  LangCode,
  { name: string; native: string; speechCode: string }
> = {
  en: { name: 'English', native: 'English', speechCode: 'en-US' },
  fr: { name: 'French', native: 'Français', speechCode: 'fr-FR' },
};

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function clampToMaxWords(text: string, maxWords = MAX_WORDS): string {
  const tokens = text.match(/\S+|\s+/g);
  if (!tokens) return text;
  let wordCount = 0;
  let result = '';
  for (const token of tokens) {
    if (/\S/.test(token)) {
      if (wordCount >= maxWords) break;
      wordCount += 1;
    }
    result += token;
  }
  return result.trimEnd();
}

export interface TranslationResult {
  translation: string;
  provider: string;
}

export interface TranslationError {
  error: string;
}

const MYMEMORY_ENDPOINT = 'https://api.mymemory.translated.net/get';

/**
 * Translates English <-> French via the live MyMemory Translation REST API
 * (matches translator-app/app.py on Render).
 */
export async function translateViaApi(
  text: string,
  source: LangCode,
  target: LangCode
): Promise<TranslationResult | TranslationError> {
  const cleaned = text.trim();
  if (!cleaned) {
    return { error: 'Please enter some text to translate.' };
  }
  if (!SUPPORTED_LANGUAGES[source] || !SUPPORTED_LANGUAGES[target]) {
    return { error: 'Only English and French are supported.' };
  }
  const words = countWords(cleaned);
  if (words > MAX_WORDS) {
    return { error: `Please keep your text under ${MAX_WORDS} words (currently ${words}).` };
  }
  if (source === target) {
    return { translation: cleaned, provider: 'MyMemory API' };
  }

  try {
    const url = new URL(MYMEMORY_ENDPOINT);
    url.searchParams.set('q', cleaned);
    url.searchParams.set('langpair', `${source}|${target}`);

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      if (response.status === 429) {
        return { error: 'Translation API daily limit reached. Please try again later.' };
      }
      return { error: 'Server is waking up, please try again in a few seconds.' };
    }

    const data = (await response.json()) as {
      responseStatus?: number;
      responseDetails?: string;
      responseData?: { translatedText?: string };
    };

    const status = Number(data.responseStatus ?? 200);
    if (status === 429) {
      return { error: 'Translation API daily limit reached. Please try again later.' };
    }
    if (status !== 200) {
      return { error: data.responseDetails || 'Translation API returned an error.' };
    }

    const translated = String(data.responseData?.translatedText ?? '').trim();
    if (!translated) {
      return { error: 'Empty response from translation API.' };
    }

    return { translation: translated, provider: 'MyMemory API' };
  } catch {
    return { error: 'Could not reach the translation API. Please check your connection.' };
  }
}
