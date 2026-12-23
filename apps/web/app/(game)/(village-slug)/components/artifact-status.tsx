import { useTranslation } from 'react-i18next';
import type { TreasuryArtifactDto } from '@pillage-first/types/dtos/artifact';
import { Countdown } from 'app/(game)/(village-slug)/components/countdown';
import { Badge } from 'app/components/ui/badge';

type ArtifactStatusProps = Pick<TreasuryArtifactDto, 'activatesAt'>;

export const ArtifactStatus = ({ activatesAt }: ArtifactStatusProps) => {
  const { t } = useTranslation();

  if (activatesAt === null) {
    return <Badge variant="successive">{t('Active')}</Badge>;
  }

  return (
    <Badge variant="secondary">
      {t('Active in')} <Countdown endsAt={activatesAt} />
    </Badge>
  );
};
