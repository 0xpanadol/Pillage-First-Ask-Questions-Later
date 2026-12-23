import { useTranslation } from 'react-i18next';
import { WorldTimePreferences } from 'app/(game)/(village-slug)/(preferences)/components/world-time-preferences';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { Countdown } from 'app/(game)/(village-slug)/components/countdown';
import { useCountdown } from 'app/(game)/(village-slug)/hooks/use-countdown';
import { useGameplaySettings } from 'app/(game)/(village-slug)/hooks/use-gameplay-settings';
import { Text } from 'app/components/text';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'app/components/ui/select';
import { Separator } from 'app/components/ui/separator';
import { Switch } from 'app/components/ui/switch';
import { useNpcAggressionOptions } from 'app/hooks/use-npc-aggression-options';

type BeginnersProtectionStatusProps = {
  protectionEndsAt: number;
};

const BeginnersProtectionStatus = ({
  protectionEndsAt,
}: BeginnersProtectionStatusProps) => {
  const { t } = useTranslation();
  const currentTime = useCountdown();

  if (currentTime >= protectionEndsAt) {
    return <Text className="font-medium">{t('Expired')}</Text>;
  }

  return (
    <Countdown
      className="font-medium whitespace-nowrap"
      endsAt={protectionEndsAt}
    />
  );
};

export const GameplayPreferences = () => {
  const { t } = useTranslation();
  const {
    gameplaySettings: {
      npcAggression,
      areAttacksWhileAwayEnabled,
      protectionEndsAt,
    },
    updateGameplaySettings,
  } = useGameplaySettings();
  const npcAggressionOptions = useNpcAggressionOptions();

  return (
    <Section>
      <SectionContent>
        <Text as="h2">{t('Other players')}</Text>
        <div className="flex gap-2">
          <div className="flex flex-4 gap-1 flex-col">
            <label
              htmlFor="npc-aggression"
              className="font-medium"
            >
              {t('Aggression')}
            </label>
            <Text>
              {t(
                'Choose how likely it is for other players to attack you. Troops that are already on their way will not turn back.',
              )}
            </Text>
          </div>
          <div className="flex flex-1 justify-end items-center">
            <Select
              value={npcAggression}
              onValueChange={(value) => {
                updateGameplaySettings({ npcAggression: value });
              }}
            >
              <SelectTrigger id="npc-aggression">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {npcAggressionOptions.map(({ value, label }) => (
                  <SelectItem
                    key={value}
                    value={value}
                  >
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <ul className="flex flex-col gap-1 list-disc pl-5 text-sm text-muted-foreground">
          {npcAggressionOptions.map(({ value, label, description }) => (
            <li key={value}>
              <span className="font-medium">{label}</span>: {description}
            </li>
          ))}
        </ul>
        <Separator orientation="horizontal" />
        <div className="flex gap-2">
          <Text className="flex flex-4 gap-1 flex-col">
            <span className="font-medium">
              {t("Attacks while you're away")}
            </span>
            <span>
              {t(
                'Other players also attack while the game is closed. Turn this off and they stay at home until you are back. Troops that would arrive before that turn around.',
              )}
            </span>
          </Text>
          <div className="flex flex-1 justify-end items-center">
            <Switch
              aria-label={t("Attacks while you're away")}
              checked={areAttacksWhileAwayEnabled}
              onCheckedChange={(checked) => {
                updateGameplaySettings({ areAttacksWhileAwayEnabled: checked });
              }}
            />
          </div>
        </div>
        <Separator orientation="horizontal" />
        <div className="flex gap-2">
          <Text className="flex flex-4 gap-1 flex-col">
            <span className="font-medium">{t("Beginner's protection")}</span>
            <span>
              {t(
                'Nobody attacks you during the first days of a game world. Attacking others does not end your protection.',
              )}
            </span>
          </Text>
          <div className="flex flex-1 justify-end items-center">
            <BeginnersProtectionStatus protectionEndsAt={protectionEndsAt} />
          </div>
        </div>
      </SectionContent>
      <WorldTimePreferences />
    </Section>
  );
};
