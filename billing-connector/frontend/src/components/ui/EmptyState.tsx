import * as React from "react"


export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center">
      {icon && (
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-sand text-cocoa/50">
          {icon}
        </div>
      )}
      <h3 className="mb-2 text-xl font-serif font-semibold text-cocoa">{title}</h3>
      {description && <p className="mb-6 max-w-sm text-sm text-cocoa/70">{description}</p>}
      {action}
    </div>
  )
}
