// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { CoordinateInput } from 'app/(game)/(village-slug)/components/coordinate-input';

type ControlledCoordinateInputProps = {
  initialValue: number | undefined;
  onValueChange: (value: number | undefined) => void;
};

const ControlledCoordinateInput = ({
  initialValue,
  onValueChange,
}: ControlledCoordinateInputProps) => {
  const [value, setValue] = useState(initialValue);

  return (
    <CoordinateInput
      aria-label="x"
      limit={50}
      value={value}
      onValueChange={(nextValue) => {
        onValueChange(nextValue);
        setValue(nextValue);
      }}
    />
  );
};

const renderCoordinateInput = (initialValue?: number) => {
  const onValueChange = vi.fn();

  render(
    <ControlledCoordinateInput
      initialValue={initialValue}
      onValueChange={onValueChange}
    />,
  );

  return {
    onValueChange,
    input: screen.getByRole<HTMLInputElement>('spinbutton', { name: 'x' }),
    changeSignButton: screen.getByRole<HTMLButtonElement>('button', {
      name: 'Change sign',
    }),
  };
};

describe('CoordinateInput', () => {
  afterEach(cleanup);

  test('should report typed coordinates', () => {
    const { input, onValueChange } = renderCoordinateInput();

    fireEvent.change(input, { target: { value: '-12' } });

    expect(onValueChange).toHaveBeenLastCalledWith(-12);
    expect(input.value).toBe('-12');
  });

  test.each([
    ['51', 50],
    ['-1000', -50],
  ])('should keep %s within the map', (typedValue, expectedValue) => {
    const { input, onValueChange } = renderCoordinateInput();

    fireEvent.change(input, { target: { value: typedValue } });

    expect(onValueChange).toHaveBeenLastCalledWith(expectedValue);
    expect(input.value).toBe(expectedValue.toString());
  });

  test.each(['', '1.5'])(
    'should not report "%s" as a coordinate',
    (typedValue) => {
      const { input, onValueChange } = renderCoordinateInput(7);

      fireEvent.change(input, { target: { value: typedValue } });

      expect(onValueChange).toHaveBeenLastCalledWith(undefined);
    },
  );

  test('should change the sign back and forth', () => {
    const { changeSignButton, input, onValueChange } =
      renderCoordinateInput(25);

    fireEvent.click(changeSignButton);
    expect(onValueChange).toHaveBeenLastCalledWith(-25);
    expect(input.value).toBe('-25');

    fireEvent.click(changeSignButton);
    expect(onValueChange).toHaveBeenLastCalledWith(25);
  });

  test.each([undefined, 0])('should not change the sign of %s', (value) => {
    const { changeSignButton } = renderCoordinateInput(value);

    expect(changeSignButton.disabled).toBe(true);
  });

  test('should keep the keyboard open when changing the sign', () => {
    const { changeSignButton } = renderCoordinateInput(25);

    // Returns false when the default action, moving the focus, is prevented
    expect(fireEvent.mouseDown(changeSignButton)).toBe(false);
  });
});
