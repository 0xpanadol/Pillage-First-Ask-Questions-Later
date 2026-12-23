import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { heroItemRewardsByQuestGroup } from '@pillage-first/game-assets/quest-rewards';
import { getItemByName } from '@pillage-first/game-assets/utils/items';
import { formatNumber } from '@pillage-first/utils/format';
import { WikiItemLabel } from 'app/(public)/(wiki)/components/wiki-item-label';
import { WikiSelect } from 'app/(public)/(wiki)/components/wiki-select';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';

// t('Complete adventures')
// t('Defeat units')
// t('Capture animals of a kind')
// t('Capture animals of different kinds')
// t('Gather resources')
// t('Hold celebrations')
// t("Upgrade the Hero's Mansion")
const questGroupNames = new Map([
  ['adventureCount', 'Complete adventures'],
  ['killCount', 'Defeat units'],
  ['captureAnimalCountById', 'Capture animals of a kind'],
  ['captureAnimalKindCount', 'Capture animals of different kinds'],
  ['gatheredResourceCount', 'Gather resources'],
  ['celebrationCount', 'Hold celebrations'],
  ['oneOf-HEROS_MANSION', "Upgrade the Hero's Mansion"],
]);

const questGroups = [...heroItemRewardsByQuestGroup.keys()];

export const QuestItemRewardsTable = () => {
  const { t } = useTranslation('public');
  const [questGroup, setQuestGroup] = useState<string>(questGroups[0]);

  return (
    <>
      <WikiSelect
        label={t('Quests')}
        value={questGroup}
        options={questGroups.map((questGroup) => ({
          value: questGroup,
          label: t(questGroupNames.get(questGroup)!),
        }))}
        onValueChange={setQuestGroup}
      />
      <WikiTable
        caption={t('Items that quests reward')}
        columns={[
          {
            id: 'goal',
            header: t('Goal'),
            renderCell: ([goal]) => formatNumber(goal),
          },
          {
            id: 'reward',
            header: t('Reward'),
            renderCell: ([, [itemName, amount]]) => (
              <>
                {formatNumber(amount)} ×{' '}
                <WikiItemLabel item={getItemByName(itemName)} />
              </>
            ),
          },
        ]}
        rows={[...heroItemRewardsByQuestGroup.get(questGroup)!]}
        getRowId={([goal]) => goal}
      />
    </>
  );
};
