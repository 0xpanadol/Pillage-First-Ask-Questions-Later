// @vitest-environment happy-dom

import { cleanup, render, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';

afterEach(() => {
  cleanup();
});

describe(WikiTable, () => {
  test('is described by its caption and names rows by their first column', () => {
    const { getByRole } = render(
      <WikiTable
        caption="Costs of every level"
        columns={[
          { id: 'level', header: 'Level', renderCell: ({ level }) => level },
          { id: 'cost', header: 'Cost', renderCell: ({ cost }) => cost },
        ]}
        rows={[
          { level: 1, cost: 100 },
          { level: 2, cost: 250 },
        ]}
        getRowId={({ level }) => level}
      />,
    );

    const table = getByRole('table', { name: 'Costs of every level' });
    const columnHeaders = within(table).getAllByRole('columnheader');
    const rowHeaders = within(table).getAllByRole('rowheader');
    const cells = within(table).getAllByRole('cell');

    expect(columnHeaders.map(({ textContent }) => textContent)).toStrictEqual([
      'Level',
      'Cost',
    ]);
    expect(rowHeaders.map(({ textContent }) => textContent)).toStrictEqual([
      '1',
      '2',
    ]);
    expect(cells.map(({ textContent }) => textContent)).toStrictEqual([
      '100',
      '250',
    ]);
  });
});
