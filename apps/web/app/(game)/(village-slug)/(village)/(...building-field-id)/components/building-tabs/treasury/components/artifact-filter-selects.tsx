import { useTranslation } from 'react-i18next';
import { Text } from 'app/components/text';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'app/components/ui/select';
import type { ArtifactFilters } from '../utils/artifacts';

type ArtifactFilterSelectsProps = {
  filters: ArtifactFilters;
  onChange: (filters: ArtifactFilters) => void;
};

export const ArtifactFilterSelects = ({
  filters,
  onChange,
}: ArtifactFilterSelectsProps) => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap gap-4">
      <div className="flex min-w-48 flex-1 flex-col gap-2">
        <Text className="font-medium">{t('Effect')}</Text>
        <Select
          value={filters.purpose}
          onValueChange={(purpose) => onChange({ ...filters, purpose })}
        >
          <SelectTrigger
            className="w-full"
            aria-label={t('Filter artifacts by effect')}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">{t('Any effect')}</SelectItem>
            <SelectItem value="production">
              {t('Resource production')}
            </SelectItem>
            <SelectItem value="construction">{t('Construction')}</SelectItem>
            <SelectItem value="trade">{t('Trade')}</SelectItem>
            <SelectItem value="military">
              {t('Troop training and upgrades')}
            </SelectItem>
            <SelectItem value="travel">{t('Troop speed')}</SelectItem>
            <SelectItem value="protection">{t('Protection')}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="flex min-w-48 flex-1 flex-col gap-2">
        <Text className="font-medium">{t('Rarity')}</Text>
        <Select
          value={filters.rarity}
          onValueChange={(rarity) => onChange({ ...filters, rarity })}
        >
          <SelectTrigger
            className="w-full"
            aria-label={t('Filter artifacts by rarity')}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">{t('Any rarity')}</SelectItem>
            <SelectItem value="common">{t('common')}</SelectItem>
            <SelectItem value="uncommon">{t('uncommon')}</SelectItem>
            <SelectItem value="rare">{t('rare')}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};
