// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CombatInput } from '@pillage-first/types/models/combat';
import {
  ApiContext,
  type ApiContextReturn,
} from 'app/(game)/providers/api-context';
import { CombatSimulatorProvider } from '../../providers/combat-simulator-provider';
import { CombatSimulatorAttacker } from '../combat-simulator-attacker';
import { CombatSimulatorDefender } from '../combat-simulator-defender';
import { CombatSimulatorReport } from '../combat-simulator-report';

vi.mock('app/(game)/(village-slug)/hooks/use-tribe', () => ({
  useTribe: () => 'gauls',
}));

vi.mock('../combat-simulator-load-troops-button', () => ({
  CombatSimulatorLoadTroopsButton: () => null,
}));

vi.mock('app/(game)/(village-slug)/components/report', () => ({
  Report: () => <article>report</article>,
  ReportHeader: () => null,
  BattleReportTables: () => null,
}));

const query = vi.fn(async (_path: string, _options: { body: CombatInput }) => ({
  data: {},
}));

const getLastRequest = () => query.mock.lastCall![1].body;

const advanceTime = async (duration: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(duration);
  });
};

const click = async (element: HTMLElement) => {
  fireEvent.click(element);
  await advanceTime(0);
};

const renderSimulator = async () => {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ApiContext
          value={{ apiClient: { query } } as unknown as ApiContextReturn}
        >
          <CombatSimulatorProvider>
            <CombatSimulatorAttacker />
            <CombatSimulatorDefender />
            <CombatSimulatorReport />
          </CombatSimulatorProvider>
        </ApiContext>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  await advanceTime(0);

  const attacker = screen.getByRole('region', { name: 'You (Attacker)' });

  return {
    attacker,
    defender: screen.getByRole('region', { name: 'Defender' }),
    phalanxAmount: within(attacker).getAllByRole<HTMLInputElement>(
      'spinbutton',
      { name: '{{unitName}} amount' },
    )[0],
  };
};

beforeEach(() => {
  vi.useFakeTimers();
  Element.prototype.scrollIntoView = vi.fn<Element['scrollIntoView']>();
});

afterEach(() => {
  cleanup();
  query.mockClear();
  vi.useRealTimers();
});

describe('troops', () => {
  test('all units of a tribe can be filled in, but only player brings a hero', async () => {
    const { attacker, defender } = await renderSimulator();

    for (const participant of [attacker, defender]) {
      expect(
        within(participant).getAllByRole('spinbutton', {
          name: '{{unitName}} amount',
        }),
      ).toHaveLength(10);
    }

    expect(within(attacker).getAllByRole('checkbox')).toHaveLength(1);
    expect(within(defender).queryAllByRole('checkbox')).toHaveLength(0);
  });

  test('an emptied input stays empty until it loses focus', async () => {
    const { phalanxAmount } = await renderSimulator();

    fireEvent.focus(phalanxAmount);
    fireEvent.change(phalanxAmount, { target: { value: '25' } });
    fireEvent.change(phalanxAmount, { target: { value: '' } });
    expect(phalanxAmount.value).toBe('');

    fireEvent.blur(phalanxAmount);
    expect(phalanxAmount.value).toBe('0');
  });

  test('impossible amounts are corrected', async () => {
    const { phalanxAmount } = await renderSimulator();

    fireEvent.change(phalanxAmount, { target: { value: '-5' } });
    expect(phalanxAmount.value).toBe('0');

    fireEvent.change(phalanxAmount, { target: { value: '99999999999' } });
    expect(phalanxAmount.value).toBe('9999999');
  });
});

describe('hero', () => {
  test('stats are only shown and sent if the hero takes part', async () => {
    const { attacker } = await renderSimulator();

    expect(within(attacker).queryByText('Strength points')).toBeNull();

    await click(screen.getByRole('button', { name: 'Simulate' }));
    expect(getLastRequest().attacker.heroStats).toBeNull();

    await click(
      within(attacker).getByRole('checkbox', { name: 'Include hero' }),
    );
    fireEvent.change(
      within(attacker).getByRole('spinbutton', { name: 'Strength points' }),
      { target: { value: '10' } },
    );
    await click(screen.getByRole('button', { name: 'Simulate' }));
    expect(getLastRequest().attacker.heroStats).toMatchObject({
      health: 100,
      attackPower: 880,
    });
  });

  test('changes sides together with player', async () => {
    const { attacker } = await renderSimulator();

    await click(
      within(attacker).getByRole('checkbox', { name: 'Include hero' }),
    );
    await click(screen.getByRole('button', { name: 'Swap roles' }));

    const defender = screen.getByRole('region', { name: 'You (Defender)' });

    expect(
      within(defender).getByRole('spinbutton', {
        name: 'Troop defence bonus points',
      }),
    ).toBeDefined();
    expect(within(attacker).queryAllByRole('checkbox')).toHaveLength(0);
  });
});

describe('automatic simulation', () => {
  test('nothing is simulated before player asks for it', async () => {
    const { phalanxAmount } = await renderSimulator();

    fireEvent.change(phalanxAmount, { target: { value: '25' } });
    await advanceTime(5000);

    expect(query).not.toHaveBeenCalled();
  });

  test('waits until player stops typing, and does not move the page', async () => {
    const { phalanxAmount } = await renderSimulator();

    await click(
      screen.getByRole('checkbox', { name: 'Simulate after every change' }),
    );
    await advanceTime(1000);
    expect(query).toHaveBeenCalledTimes(1);

    fireEvent.change(phalanxAmount, { target: { value: '2' } });
    await advanceTime(200);
    fireEvent.change(phalanxAmount, { target: { value: '25' } });
    await advanceTime(200);
    expect(query).toHaveBeenCalledTimes(1);

    await advanceTime(1000);
    expect(query).toHaveBeenCalledTimes(2);
    expect(getLastRequest().attacker.troops[0].amount).toBe(25);
    expect(screen.getByRole('article')).toBeDefined();
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });

  test('scrolls to the report when player starts the simulation', async () => {
    await renderSimulator();

    await click(screen.getByRole('button', { name: 'Simulate' }));

    expect(screen.getByRole('article')).toBeDefined();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
  });
});
