import { useTranslation } from 'react-i18next';
import { useMarketplaceMerchants } from './use-marketplace-merchants';

// Explains why the current village can't send any resources at the moment.
export const useSendResourcesObstacle = (): string | null => {
  const { t } = useTranslation();
  const { marketplaceLevel, availableMerchantAmount } =
    useMarketplaceMerchants();

  if (marketplaceLevel <= 0) {
    return t(
      'You need a Marketplace of level 1 or higher before you can send resources',
    );
  }

  if (availableMerchantAmount <= 0) {
    return t('You need at least 1 free merchant before you can send resources');
  }

  return null;
};
