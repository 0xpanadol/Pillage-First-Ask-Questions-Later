// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { villageMock } from '@pillage-first/mocks/village';
import { OriginFields } from 'app/(game)/(village-slug)/components/origin-fields';
import { useOriginSearchParams } from 'app/(game)/(village-slug)/hooks/routes/use-origin-search-params';
import { Form } from 'app/components/ui/form';

vi.mock('app/(game)/(village-slug)/hooks/use-server', () => ({
  useServer: () => ({ mapSize: 100 }),
}));

vi.mock(
  'app/(game)/(village-slug)/hooks/current-village/use-current-village',
  () => ({
    useCurrentVillage: () => ({
      currentVillage: { ...villageMock, coordinates: { x: 3, y: -4 } },
    }),
  }),
);

const OriginForm = () => {
  const origin = useOriginSearchParams();
  const form = useForm({ defaultValues: { origin } });
  const { search } = useLocation();

  return (
    <Form {...form}>
      <OriginFields />
      <output>{`${search} ${origin.x}|${origin.y}`}</output>
    </Form>
  );
};

const renderOriginForm = (url: string) => {
  render(
    <MemoryRouter initialEntries={[url]}>
      <OriginForm />
    </MemoryRouter>,
  );

  return {
    x: screen.getByLabelText<HTMLInputElement>('Start position (x)'),
    y: screen.getByLabelText<HTMLInputElement>('Start position (y)'),
    output: screen.getByRole('status'),
  };
};

describe('OriginFields', () => {
  afterEach(cleanup);

  test('should start from the current village', () => {
    const { x, y } = renderOriginForm('/');

    expect(x.value).toBe('3');
    expect(y.value).toBe('-4');
  });

  test('should start from the coordinates in the URL', () => {
    const { x, y } = renderOriginForm('/?x=-10&y=20');

    expect(x.value).toBe('-10');
    expect(y.value).toBe('20');
  });

  test('should keep the URL in sync', () => {
    const { x, output } = renderOriginForm('/?x=1&y=2');

    fireEvent.change(x, { target: { value: '-15' } });

    expect(output.textContent).toBe('?x=-15&y=2 -15|2');
  });

  test('should stay empty after being cleared', () => {
    const { x, output } = renderOriginForm('/?x=1&y=2');

    fireEvent.change(x, { target: { value: '' } });

    expect(x.value).toBe('');
    expect(output.textContent).toBe('?x=&y=2 3|2');
  });
});
