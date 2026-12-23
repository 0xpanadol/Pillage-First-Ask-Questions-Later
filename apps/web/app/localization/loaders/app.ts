import i18n from 'i18next';
import type { AvailableLocale } from 'app/localization/i18n';
import { loadAssetTranslations } from 'app/localization/loaders/assets';

const loadedLocales = new Set<AvailableLocale>();

export const loadAppTranslations = async (
  locale: AvailableLocale,
): Promise<void> => {
  if (loadedLocales.has(locale)) {
    return;
  }

  const [{ default: resources }] = await Promise.all([
    import(`app/localization/locales/${locale}/extracted/app.json`),
    loadAssetTranslations(locale),
  ]);

  i18n.addResourceBundle(locale, 'app', resources, true);
  loadedLocales.add(locale);
};
