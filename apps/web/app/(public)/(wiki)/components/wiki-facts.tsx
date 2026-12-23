import type { PropsWithChildren } from 'react';

type WikiFactProps = PropsWithChildren<{
  label: string;
}>;

export const WikiFact = ({ label, children }: WikiFactProps) => {
  return (
    <div className="flex flex-col gap-1 border-b border-border px-3 py-2 last:border-b-0 sm:flex-row sm:gap-4">
      <dt className="shrink-0 font-medium text-muted-foreground sm:w-48">
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
};

export const WikiFacts = ({ children }: PropsWithChildren) => {
  return (
    <dl className="rounded-md border border-border bg-card">{children}</dl>
  );
};
