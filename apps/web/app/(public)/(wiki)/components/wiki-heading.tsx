import { kebabCase } from 'moderndash';
import { CopySectionLinkButton } from 'app/(public)/components/copy-section-link-button';
import { Text } from 'app/components/text';

type WikiHeadingProps = {
  children: string;
};

export const WikiHeading = ({ children }: WikiHeadingProps) => {
  const id = kebabCase(children);

  return (
    <div className="mt-4 flex items-center border-b border-border pb-2">
      <Text
        as="h2"
        id={id}
        className="scroll-mt-4 !text-2xl"
      >
        {children}
      </Text>
      <CopySectionLinkButton
        sectionId={id}
        sectionType="section"
      />
    </div>
  );
};
