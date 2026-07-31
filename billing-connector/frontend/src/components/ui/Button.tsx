import * as React from "react"
import { cn } from "../../lib/utils"

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap rounded-full text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50 shadow-sm",
          {
            "bg-primary text-primary-foreground hover:bg-primary/90": variant === 'default',
            "bg-sand text-cocoa hover:bg-sand/80": variant === 'secondary',
            "border border-cocoa/20 bg-transparent hover:bg-sand text-cocoa": variant === 'outline',
            "hover:bg-sand text-cocoa shadow-none": variant === 'ghost',
            "bg-red-500 text-white hover:bg-red-600": variant === 'danger',
            
            "h-10 px-6 py-2": size === 'default',
            "h-8 rounded-full px-4 text-xs": size === 'sm',
            "h-12 rounded-full px-8 text-base": size === 'lg',
            "h-10 w-10": size === 'icon',
          },
          className
        )}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button }
