import type { ResourceBundle } from '@pillage-first/types/models/resource';
import { Resources } from 'app/(game)/(village-slug)/components/resources';

type WikiResourcesProps = {
  resources: ResourceBundle;
};

export const WikiResources = ({ resources }: WikiResourcesProps) => {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <Resources resources={resources} />
    </span>
  );
};
