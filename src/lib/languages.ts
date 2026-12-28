export interface Language {
  code: string;
  label: string;
  native: string;
  script: string;
  speech: string;
}

export const LANGUAGES: Language[] = [
  { code: "en", label: "English", native: "English", script: "A", speech: "en-IN" },
  { code: "hi", label: "Hindi", native: "हिन्दी", script: "अ", speech: "hi-IN" },
  { code: "ta", label: "Tamil", native: "தமிழ்", script: "அ", speech: "ta-IN" },
  { code: "te", label: "Telugu", native: "తెలుగు", script: "అ", speech: "te-IN" },
  { code: "kn", label: "Kannada", native: "ಕನ್ನಡ", script: "ಅ", speech: "kn-IN" },
  { code: "ml", label: "Malayalam", native: "മലയാളം", script: "അ", speech: "ml-IN" },
  { code: "mr", label: "Marathi", native: "मराठी", script: "म", speech: "mr-IN" },
  { code: "bn", label: "Bengali", native: "বাংলা", script: "অ", speech: "bn-IN" },
  { code: "gu", label: "Gujarati", native: "ગુજરાતી", script: "અ", speech: "gu-IN" },
  { code: "pa", label: "Punjabi", native: "ਪੰਜਾਬੀ", script: "ਅ", speech: "pa-IN" },
  { code: "or", label: "Odia", native: "ଓଡ଼ିଆ", script: "ଓ", speech: "or-IN" },
];

export const DEFAULT_LANGUAGE = "en";

export function getLanguage(code: string): Language {
  return LANGUAGES.find((l) => l.code === code) ?? (LANGUAGES[0] as Language);
}
