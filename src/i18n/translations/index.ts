import { Language } from '../languages';
import { en } from './en';
import { hi } from './hi';

export const translations = {
  en,
  hi,
};

export type TranslationKey = typeof en;

export function getTranslation(lang: Language): TranslationKey {
  return translations[lang] || translations.en;
}


