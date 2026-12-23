import i18n from 'i18next';
import type { AvailableLocale } from 'app/localization/i18n';

const loadedLocales = new Set<AvailableLocale>();

// Names and descriptions of everything that exists in a game world. They are
// kept apart from the rest, so that public pages can load them on their own.
export const loadAssetTranslations = async (
  locale: AvailableLocale,
): Promise<void> => {
  if (loadedLocales.has(locale)) {
    return;
  }

  const { default: resources } = await import(
    `app/localization/locales/${locale}/assets.json`
  );

  i18n.addResourceBundle(locale, 'app', resources, true);
  loadedLocales.add(locale);
};
