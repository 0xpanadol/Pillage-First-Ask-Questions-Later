import { useTranslation } from 'react-i18next';
import { LuExternalLink } from 'react-icons/lu';
import { Link, type LinkProps } from 'react-router';

type WikiArticleLinkProps = Pick<LinkProps, 'to'>;

export const WikiArticleLink = ({ to }: WikiArticleLinkProps) => {
  const { t } = useTranslation();

  return (
    <Link
      className="inline-flex items-center gap-1 text-sm font-medium underline"
      target="_blank"
      to={to}
    >
      {t('Read more in the wiki')}
      <LuExternalLink
        aria-hidden="true"
        className="size-4"
      />
    </Link>
  );
};
