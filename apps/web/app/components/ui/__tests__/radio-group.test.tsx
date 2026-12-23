// @vitest-environment happy-dom

import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { RadioGroup, RadioGroupOption } from 'app/components/ui/radio-group';

describe('RadioGroupOption', () => {
  afterEach(cleanup);

  test('names the radio button after its label', () => {
    const { getByRole } = render(
      <RadioGroup defaultValue="attack">
        <RadioGroupOption value="attack">Attack</RadioGroupOption>
        <RadioGroupOption value="raid">Raid</RadioGroupOption>
      </RadioGroup>,
    );

    expect(
      getByRole('radio', { name: 'Attack' }).getAttribute('aria-checked'),
    ).toBe('true');
    expect(
      getByRole('radio', { name: 'Raid' }).getAttribute('aria-checked'),
    ).toBe('false');
  });

  test('selects the option when its label is clicked', () => {
    const onValueChange = vi.fn();
    const { getByText } = render(
      <RadioGroup
        defaultValue="attack"
        onValueChange={onValueChange}
      >
        <RadioGroupOption value="attack">Attack</RadioGroupOption>
        <RadioGroupOption value="raid">Raid</RadioGroupOption>
      </RadioGroup>,
    );

    fireEvent.click(getByText('Raid'));

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.calls[0][0]).toBe('raid');
  });
});
