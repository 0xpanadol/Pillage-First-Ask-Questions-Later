import { clsx } from 'clsx';
import type { PropsWithChildren } from 'react';
import { FaDiscord, FaUsers } from 'react-icons/fa6';
import { useDiscordMembers } from 'app/(public)/hooks/use-discord-members';
import { buttonVariants } from 'app/components/ui/cvas/button-cva';

type DiscordButtonProps = {
  showMemberCount?: boolean;
};

export const DiscordButton = ({
  showMemberCount = true,
  children,
}: PropsWithChildren<DiscordButtonProps>) => {
  const { data: discordData } = useDiscordMembers();

  return (
    <a
      rel="noopener noreferrer"
      target="_blank"
      href="https://discord.gg/Ep7NKVXUZA"
      className={clsx(buttonVariants({ variant: 'discord' }), 'w-fit')}
    >
      <FaDiscord className="size-6" />
      <span className="inline-flex items-center gap-2">
        <span>{children ?? 'Join the community'}</span>
        {showMemberCount && discordData?.memberCount !== undefined && (
          <span className="inline-flex items-center gap-1 ml-1 text-xs">
            <FaUsers className="size-4" />
            {discordData.memberCount}
          </span>
        )}
      </span>
    </a>
  );
};
