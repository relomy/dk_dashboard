import * as React from "react";
import { cn } from "cn";
import { Dialog as SheetPrimitive } from "radix-ui";

/** A modal sheet that rises from the bottom: Radix Dialog traps focus, closes on Escape or a tap outside and returns focus. */
function Sheet(props: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger(
  props: React.ComponentProps<typeof SheetPrimitive.Trigger>,
) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content>) {
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Overlay
        data-slot="sheet-overlay"
        className="fixed inset-0 z-50 bg-black/60 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none!"
      />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        aria-describedby={undefined}
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-[22px] bg-popover pt-2 pb-[calc(1.125rem+env(safe-area-inset-bottom))] text-popover-foreground outline-none ease-[cubic-bezier(.2,.8,.2,1)] data-open:animate-in data-open:slide-in-from-bottom data-open:duration-400 data-closed:animate-out data-closed:slide-out-to-bottom motion-reduce:animate-none!",
          className,
        )}
        {...props}
      >
        <span
          aria-hidden="true"
          className="mx-auto block h-1 w-9 rounded-full bg-foreground/20"
        />
        {children}
        {/* A touch screen reader has no Escape and may not reach the backdrop. */}
        <SheetPrimitive.Close className="sr-only focus-visible:not-sr-only focus-visible:block focus-visible:w-full focus-visible:py-3 focus-visible:text-center">
          Close
        </SheetPrimitive.Close>
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  );
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={className}
      {...props}
    />
  );
}

export { Sheet, SheetContent, SheetTitle, SheetTrigger };
