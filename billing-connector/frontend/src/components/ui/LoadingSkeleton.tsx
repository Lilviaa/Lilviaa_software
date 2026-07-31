import * as React from "react"
import { cn } from "../../lib/utils"

export function LoadingSkeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-2xl bg-sand/60", className)}
      {...props}
    />
  )
}
