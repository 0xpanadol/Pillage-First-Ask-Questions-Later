import type { PropsWithChildren } from 'react';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { PageMetadata } from 'app/(public)/components/page-metadata';
import { Text } from 'app/components/text';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from 'app/components/ui/breadcrumb';

type WikiPageProps = PropsWithChildren<{
  title: string;
  description: string;
  parents?: { title: string; to: string }[];
}>;

export const WikiPage = ({
  title,
  description,
  parents = [],
  children,
}: WikiPageProps) => {
  const { t } = useTranslation('public');
  const { pathname } = useLocation();

  return (
    <>
      <PageMetadata
        title={t('{{title}} | Pillage First!', { title })}
        description={description}
        pathname={pathname.replace(/\/$/u, '')}
      />
      <div className="flex flex-col gap-4">
        <Breadcrumb>
          <BreadcrumbList>
            {[{ title: t('Home'), to: '/' }, ...parents].map((parent) => (
              <Fragment key={parent.to}>
                <BreadcrumbItem>
                  <BreadcrumbLink to={parent.to}>{parent.title}</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </Fragment>
            ))}
            <BreadcrumbItem>{title}</BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <article className="flex flex-col gap-4">
          <Text
            as="h1"
            className="text-3xl font-medium leading-tight lg:text-5xl"
          >
            {title}
          </Text>
          {children}
        </article>
      </div>
    </>
  );
};
