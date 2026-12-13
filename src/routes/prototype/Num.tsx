// PROTOTYPE (throwaway)
import { cn } from "@/lib/utils";

export const Num = ({
  children,
  className,
}: {
  children: string;
  className?: string;
}) => (
  <span className={cn("font-mono tabular-nums", className)}>{children}</span>
);
