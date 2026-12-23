import { useTranslation } from 'react-i18next';
import { resourceSchema } from '@pillage-first/types/models/resource';
import { Icon } from 'app/components/icon';
import { TableHeaderCell } from 'app/components/ui/table';

export const ResourceHeaderCells = () => {
  const { t } = useTranslation();

  return resourceSchema.options.map((resource) => (
    <TableHeaderCell key={resource}>
      <span className="relative flex justify-center">
        <Icon
          type={resource}
          className="size-5"
          aria-hidden="true"
        />
        <span className="sr-only">
          {t(`RESOURCES.${resource.toUpperCase()}`)}
        </span>
      </span>
    </TableHeaderCell>
  ));
};
