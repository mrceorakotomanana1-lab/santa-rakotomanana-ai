export interface LanguageConfig {
  code: string;
  name: string;
}

export const SUPPORTED_LANGUAGES: LanguageConfig[] = [
  { code: "en-US", name: "English" },
  { code: "fr-FR", name: "French" },
  { code: "mg-MG", name: "Malagasy" },
  { code: "es-ES", name: "Spanish" },
  { code: "pt-BR", name: "Portuguese" },
  { code: "de-DE", name: "German" },
  { code: "it-IT", name: "Italian" },
  { code: "nl-NL", name: "Dutch" },
  { code: "ar-XA", name: "Arabic" },
  { code: "sw-KE", name: "Swahili" },
  { code: "ja-JP", name: "Japanese" },
  { code: "ko-KR", name: "Korean" },
  { code: "zh-CN", name: "Chinese (Simplified)" },
  { code: "hi-IN", name: "Hindi" },
  { code: "ru-RU", name: "Russian" },
  { code: "tr-TR", name: "Turkish" },
  // You can expand this array to 50+ locales using the same { code, name } format
];

export function resolveLanguage(code?: string): LanguageConfig {
  return (
    SUPPORTED_LANGUAGES.find((l) => l.code === code) ?? {
      code: "en-US",
      name: "English",
    }
  );
}