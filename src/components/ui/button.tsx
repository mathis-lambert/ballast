import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-[background,box-shadow,color] duration-100 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:ring-2 aria-invalid:ring-destructive/30 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[15px]",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-[0_1px_0_rgb(255_255_255/0.08)_inset] hover:bg-primary/90",
        secondary: "bg-secondary text-secondary-foreground shadow-control hover:bg-muted hover:shadow-control-hover",
        outline: "bg-transparent text-foreground shadow-control hover:bg-accent",
        ghost: "text-soft-foreground hover:bg-accent hover:text-accent-foreground",
        quiet: "font-normal text-muted-foreground hover:bg-accent hover:text-foreground",
        destructive: "bg-secondary text-destructive shadow-control hover:bg-bad-soft",
        link: "h-auto px-0 text-brand underline-offset-4 hover:underline",
      },
      size: {
        default: "h-8 px-3 text-control",
        sm: "h-7 px-2.5 text-small",
        xs: "h-6 gap-1 px-2 text-meta [&_svg:not([class*='size-'])]:size-3",
        /** Text-sized, for an action that reads as part of a line (copyable values). */
        // Reaches 0.375rem past its text on each side; CopyValue and PageHeader allow for it.
        inline: "h-auto -mx-1.5 gap-1.5 px-1.5 py-0.5 font-normal",
        icon: "size-8",
        "icon-sm": "size-7 [&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    compoundVariants: [
      // A link reads as text: no box, whatever the size.
      { variant: "link", className: "h-auto px-0 py-0" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  type,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      // Never submit a form by accident: submit buttons say so (see SubmitButton).
      type={asChild ? type : (type ?? "button")}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
