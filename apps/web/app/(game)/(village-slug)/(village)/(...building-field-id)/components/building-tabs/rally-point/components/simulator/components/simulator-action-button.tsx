import type { ReactNode } from 'react';
import { Button } from 'app/components/ui/button';

type SimulatorActionButtonProps = {
  label: string;
  icon: ReactNode;
  onClick: () => void;
};

export const SimulatorActionButton = ({
  label,
  icon,
  onClick,
}: SimulatorActionButtonProps) => {
  return (
    <Button
      aria-label={label}
      className="text-foreground"
      data-tooltip-content={label}
      data-tooltip-id="general-tooltip"
      size="icon"
      variant="outline"
      onClick={onClick}
    >
      {icon}
    </Button>
  );
};
