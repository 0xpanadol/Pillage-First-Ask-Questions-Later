import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getUnitsByTribeWithHero } from '@pillage-first/game-assets/utils/units';
import type { VillageOverviewDto } from '@pillage-first/types/dtos/village';
import type { UnitId } from '@pillage-first/types/models/unit';
import { VillageLink } from 'app/(game)/(village-slug)/(villages)/components/village-link';
import { useVillagesOverview } from 'app/(game)/(village-slug)/(villages)/hooks/use-villages-overview';
import {
  getTroopAmountAt,
  getTroopWheatConsumptionAt,
  type TroopLocation,
} from 'app/(game)/(village-slug)/(villages)/utils/village-troops';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { useTribe } from 'app/(game)/(village-slug)/hooks/use-tribe';
import {
  UnitTable,
  UnitTableRow,
  UnitTableUnitIcons,
  UnitTableWheatConsumption,
} from 'app/(game)/components/unit-table';
import { Text } from 'app/components/text';
import { ToggleGroup, ToggleGroupItem } from 'app/components/ui/toggle-group';

const sumTroops = (
  villages: VillageOverviewDto[],
  location: TroopLocation,
): Map<UnitId, number> => {
  const amounts = new Map<UnitId, number>();

  for (const { troops } of villages) {
    for (const troop of troops) {
      amounts.set(
        troop.unitId,
        (amounts.get(troop.unitId) ?? 0) + getTroopAmountAt(troop, location),
      );
    }
  }

  return amounts;
};

export const VillagesTroops = () => {
  const { t } = useTranslation();
  const tribe = useTribe();
  const { villages } = useVillagesOverview();
  const [location, setLocation] = useState<TroopLocation>('all');

  const locations: { value: TroopLocation; label: string }[] = [
    { value: 'all', label: t('All') },
    { value: 'home', label: t('At home') },
    { value: 'away', label: t('Away') },
  ];

  const getTroops = (villages: VillageOverviewDto[]) => {
    const amounts = sumTroops(villages, location);

    return getUnitsByTribeWithHero(tribe).map(({ id }) => ({
      unitId: id,
      amount: amounts.get(id) ?? 0,
    }));
  };

  const totalTroops = getTroops(villages);

  let totalWheatConsumption = 0;

  for (const { troopWheatConsumption } of villages) {
    totalWheatConsumption += getTroopWheatConsumptionAt(
      troopWheatConsumption,
      location,
    );
  }

  return (
    <Section>
      <SectionContent>
        <Text as="h2">{t('Troops')}</Text>
        <Text className="text-sm text-muted-foreground">
          {t(
            'Troops that belong to each village. Troops on the road, sent as reinforcements or held in traps are away.',
          )}
        </Text>
        <ToggleGroup
          variant="outline"
          size="sm"
          value={[location]}
          aria-label={t('Troops')}
          onValueChange={([value]) => {
            const selected = locations.find((option) => option.value === value);

            if (selected) {
              setLocation(selected.value);
            }
          }}
        >
          {locations.map(({ value, label }) => (
            <ToggleGroupItem
              key={value}
              value={value}
              className="flex-none! px-3!"
            >
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <UnitTable tribe={tribe}>
          <UnitTableUnitIcons />
          {villages.map((village) => (
            <UnitTableRow
              key={village.id}
              label={
                <VillageLink
                  village={village}
                  to="village/39?tab=stationed-troops"
                />
              }
              troops={getTroops([village])}
            />
          ))}
          {villages.length > 1 && (
            <UnitTableRow
              label={t('Total')}
              troops={totalTroops}
            />
          )}
          <UnitTableWheatConsumption wheatConsumption={totalWheatConsumption} />
        </UnitTable>
      </SectionContent>
    </Section>
  );
};
