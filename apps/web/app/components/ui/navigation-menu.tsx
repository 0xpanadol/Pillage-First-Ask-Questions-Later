import { NavigationMenu as NavigationMenuPrimitive } from '@base-ui/react/navigation-menu';
import { clsx } from 'clsx';
import type { ComponentProps } from 'react';
import { FaChevronDown } from 'react-icons/fa';

export const NavigationMenu = ({
  children,
  ...props
}: ComponentProps<typeof NavigationMenuPrimitive.Root>) => {
  return (
    <NavigationMenuPrimitive.Root
      data-slot="navigation-menu"
      {...props}
    >
      {children}
      <NavigationMenuPrimitive.Portal>
        <NavigationMenuPrimitive.Positioner
          align="start"
          className="z-50 h-(--positioner-height) w-(--positioner-width) max-w-(--available-width) transition-[top,left] data-instant:transition-none motion-reduce:transition-none"
        >
          <NavigationMenuPrimitive.Popup
            data-slot="navigation-menu-popup"
            className="h-(--popup-height) w-(--popup-width) origin-(--transform-origin) rounded-lg border border-border bg-popover text-popover-foreground shadow-xl outline-hidden transition-[opacity,scale,width,height] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none"
          >
            <NavigationMenuPrimitive.Viewport className="relative size-full overflow-hidden rounded-lg" />
          </NavigationMenuPrimitive.Popup>
        </NavigationMenuPrimitive.Positioner>
      </NavigationMenuPrimitive.Portal>
    </NavigationMenuPrimitive.Root>
  );
};

export const NavigationMenuList = (
  props: ComponentProps<typeof NavigationMenuPrimitive.List>,
) => (
  <NavigationMenuPrimitive.List
    data-slot="navigation-menu-list"
    {...props}
  />
);

export const NavigationMenuItem = (
  props: ComponentProps<typeof NavigationMenuPrimitive.Item>,
) => (
  <NavigationMenuPrimitive.Item
    data-slot="navigation-menu-item"
    {...props}
  />
);

export const NavigationMenuTrigger = ({
  className,
  children,
  ...props
}: ComponentProps<typeof NavigationMenuPrimitive.Trigger>) => (
  <NavigationMenuPrimitive.Trigger
    data-slot="navigation-menu-trigger"
    className={clsx('flex items-center gap-1', className)}
    {...props}
  >
    {children}
    <NavigationMenuPrimitive.Icon className="mt-1 transition-transform data-popup-open:rotate-180 motion-reduce:transition-none">
      <FaChevronDown className="size-3" />
    </NavigationMenuPrimitive.Icon>
  </NavigationMenuPrimitive.Trigger>
);

export const NavigationMenuContent = ({
  className,
  ...props
}: ComponentProps<typeof NavigationMenuPrimitive.Content>) => (
  <NavigationMenuPrimitive.Content
    data-slot="navigation-menu-content"
    className={clsx(
      'transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none',
      className,
    )}
    {...props}
  />
);

export const NavigationMenuLink = (
  props: ComponentProps<typeof NavigationMenuPrimitive.Link>,
) => (
  <NavigationMenuPrimitive.Link
    data-slot="navigation-menu-link"
    {...props}
  />
);
