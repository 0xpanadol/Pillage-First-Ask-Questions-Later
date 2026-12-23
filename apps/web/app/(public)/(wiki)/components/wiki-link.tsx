import { clsx } from 'clsx';
import type { ComponentProps } from 'react';
import { Link } from 'react-router';

export const WikiLink = ({
  className,
  ...props
}: ComponentProps<typeof Link>) => {
  return (
    <Link
      className={clsx(
        'font-medium text-link underline underline-offset-4',
        className,
      )}
      {...props}
    />
  );
};
