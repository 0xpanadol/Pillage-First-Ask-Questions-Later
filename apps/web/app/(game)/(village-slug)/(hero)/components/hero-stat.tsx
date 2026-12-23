import type { PropsWithChildren } from 'react';
import { Text } from 'app/components/text';

type HeroStatProps = PropsWithChildren<{
  label: string;
}>;

export const HeroStat = ({ label, children }: HeroStatProps) => {
  return (
    <div className="flex flex-col">
      <Text className="text-xs font-medium text-muted-foreground uppercase">
        {label}
      </Text>
      <Text className="font-medium">{children}</Text>
    </div>
  );
};
