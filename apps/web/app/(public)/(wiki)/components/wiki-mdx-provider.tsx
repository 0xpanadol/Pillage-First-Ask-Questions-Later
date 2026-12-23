import { MDXProvider } from '@mdx-js/react';
import type { ComponentProps, PropsWithChildren } from 'react';
import { WikiHeading } from 'app/(public)/(wiki)/components/wiki-heading';
import { WikiLink } from 'app/(public)/(wiki)/components/wiki-link';

const mdxComponents: ComponentProps<typeof MDXProvider>['components'] = {
  a: ({ href, ...props }) => (
    <WikiLink
      {...props}
      to={href}
    />
  ),
  h2: WikiHeading,
};

export const WikiMdxProvider = ({ children }: PropsWithChildren) => {
  return <MDXProvider components={mdxComponents}>{children}</MDXProvider>;
};
