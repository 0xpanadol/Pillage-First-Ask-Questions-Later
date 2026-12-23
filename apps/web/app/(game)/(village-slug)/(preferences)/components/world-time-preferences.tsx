import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TbBeach, TbPlayerTrackNext } from 'react-icons/tb';
import { SectionContent } from 'app/(game)/(village-slug)/components/building-layout';
import {
  usePauseWorld,
  useSkipTime,
} from 'app/(game)/(village-slug)/hooks/use-world-time';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { ConfirmationDialog } from 'app/components/ui/confirmation-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'app/components/ui/select';
import { Separator } from 'app/components/ui/separator';
import { Spinner } from 'app/components/ui/spinner';
import { useIntl } from 'app/hooks/use-intl';
import { formatDuration } from 'app/utils/time';

const HOUR_IN_MILLISECONDS = 60 * 60 * 1000;

const timeSkipDurations = [1, 3, 8, 12, 24].map((hours) => {
  return hours * HOUR_IN_MILLISECONDS;
});

const VacationMode = () => {
  const { t } = useTranslation();
  const { pauseWorld, isPausing } = usePauseWorld();

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Text className="flex flex-1 gap-1 flex-col">
        <span className="font-medium">{t('Vacation mode')}</span>
        <span>
          {t(
            'Pause the whole game world for as long as you like. Nobody can attack you and nothing gets lost. Everything continues right where you left it once you are back.',
          )}
        </span>
      </Text>
      <div className="flex justify-end items-center">
        <Button
          disabled={isPausing}
          onClick={() => {
            pauseWorld();
          }}
        >
          <TbBeach />
          {t('Pause game world')}
        </Button>
      </div>
    </div>
  );
};

const TimeSkip = () => {
  const { t } = useTranslation();
  const intl = useIntl();
  const { skipTime, isSkippingTime } = useSkipTime();
  const [duration, setDuration] = useState<number>(timeSkipDurations[0]);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);

  const formatSkip = (milliseconds: number) => {
    return formatDuration(milliseconds, intl, {
      omitZeroSeconds: true,
      spellOutDays: true,
    });
  };

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <div className="flex flex-1 gap-1 flex-col">
        <label
          htmlFor="time-skip-duration"
          className="font-medium"
        >
          {t('Skip time')}
        </label>
        <Text>
          {t(
            'Not in the mood to wait? Everything that would have happened by then happens right away, just as if the game had been closed in the meantime.',
          )}
        </Text>
      </div>
      <div className="flex gap-2 justify-end items-center">
        <Select
          value={duration}
          onValueChange={setDuration}
        >
          <SelectTrigger id="time-skip-duration">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {timeSkipDurations.map((timeSkipDuration) => (
              <SelectItem
                key={timeSkipDuration}
                value={timeSkipDuration}
              >
                {formatSkip(timeSkipDuration)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          disabled={isSkippingTime}
          onClick={() => {
            setIsConfirming(true);
          }}
        >
          {isSkippingTime ? <Spinner /> : <TbPlayerTrackNext />}
          {t('Skip')}
        </Button>
      </div>
      <ConfirmationDialog
        open={isConfirming}
        title={t('Skip {{duration}}?', { duration: formatSkip(duration) })}
        description={t(
          'There is no way back. Make sure your villages can take care of themselves in the meantime.',
        )}
        confirmLabel={t('Skip time')}
        confirmVariant="default"
        onConfirm={() => {
          skipTime(duration);
        }}
        onClose={() => {
          setIsConfirming(false);
        }}
      />
    </div>
  );
};

export const WorldTimePreferences = () => {
  const { t } = useTranslation();

  return (
    <SectionContent>
      <Text as="h2">{t('Time')}</Text>
      <VacationMode />
      <Separator orientation="horizontal" />
      <TimeSkip />
    </SectionContent>
  );
};
