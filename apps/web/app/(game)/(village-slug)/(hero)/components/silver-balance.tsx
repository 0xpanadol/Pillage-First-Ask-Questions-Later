import { useTranslation } from 'react-i18next';
import { AuctionPrice } from 'app/(game)/(village-slug)/(hero)/components/auction-price';

type SilverBalanceProps = {
  amount: number;
};

export const SilverBalance = ({ amount }: SilverBalanceProps) => {
  const { t } = useTranslation();

  return (
    <div
      className="flex items-center gap-2"
      aria-live="polite"
    >
      <span className="font-semibold">{t('Silver balance')}:</span>
      <AuctionPrice price={amount} />
    </div>
  );
};
