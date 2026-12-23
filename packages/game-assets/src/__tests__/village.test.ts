import { describe, expect, test } from 'vitest';
import { PLAYABLE_TRIBES } from '@pillage-first/types/models/tribe';
import { buildingFieldsFactory } from '../village';

describe(buildingFieldsFactory, () => {
  test.each(PLAYABLE_TRIBES)(
    'gives %s a single building that administrates large villages',
    (tribe) => {
      const administrationBuildings = buildingFieldsFactory(
        '4xl',
        tribe,
        '4446',
      ).filter(({ building_id }) => {
        return building_id === 'RESIDENCE' || building_id === 'COMMAND_CENTER';
      });

      expect(administrationBuildings).toStrictEqual([
        {
          field_id: 23,
          building_id: tribe === 'huns' ? 'COMMAND_CENTER' : 'RESIDENCE',
          level: 20,
        },
      ]);
    },
  );

  test.each(PLAYABLE_TRIBES)(
    'gives %s a single building that heals troops of large villages',
    (tribe) => {
      const healingBuildings = buildingFieldsFactory(
        '4xl',
        tribe,
        '4446',
      ).filter(({ building_id }) => {
        return building_id === 'HOSPITAL' || building_id === 'ASCLEPEION';
      });

      expect(healingBuildings).toStrictEqual([
        {
          field_id: 20,
          building_id: tribe === 'spartans' ? 'ASCLEPEION' : 'HOSPITAL',
          level: 12,
        },
      ]);
    },
  );
});
