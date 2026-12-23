import type { ReactNode } from 'react';
import { Text } from 'app/components/text';

type MovementDetailRowProps = {
  label: string;
  children: ReactNode;
};

export const MovementDetailRow = ({
  label,
  children,
}: MovementDetailRowProps) => {
  return (
    <div className="flex justify-between gap-4">
      <Text className="text-muted-foreground">{label}:</Text>
      {children}
    </div>
  );
};
