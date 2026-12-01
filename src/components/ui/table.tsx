import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * `density="compact"` tightens rows; `inset` sets the horizontal padding of the first and last
 * columns ("none" aligns the table with surrounding text, "box" with a boxClass surface).
 */
function Table({
  className,
  density = "default",
  inset = "default",
  ...props
}: React.ComponentProps<"table"> & { density?: "default" | "compact"; inset?: "default" | "none" | "box" }) {
  return (
    <div
      data-slot="table-container"
      className="focus-inset relative w-full overflow-x-auto"
    >
      <table
        data-slot="table"
        data-density={density}
        data-inset={inset}
        className={cn(
          "group/table w-full caption-bottom text-control",
          "data-[density=compact]:[&_td]:py-1.5 data-[density=compact]:[&_th]:h-8",
          "data-[inset=none]:[&_td:first-child]:pl-0 data-[inset=none]:[&_th:first-child]:pl-0 data-[inset=none]:[&_td:last-child]:pr-0 data-[inset=none]:[&_th:last-child]:pr-0",
          "data-[inset=box]:[&_td:first-child]:pl-5 data-[inset=box]:[&_th:first-child]:pl-5 data-[inset=box]:[&_td:last-child]:pr-5 data-[inset=box]:[&_th:last-child]:pr-5",
          className
        )}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b ", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b transition-colors has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-9 px-2 text-left align-middle text-meta font-medium whitespace-nowrap text-muted-foreground [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "px-2 py-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className
      )}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
}
