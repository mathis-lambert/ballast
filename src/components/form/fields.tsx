"use client";

import { CircleHelp } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Hint } from "@/components/app/data/hint";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useFieldError } from "./action-form";

/**
 * Labelled form controls wired to ActionForm. A hint is help, not content: it sits behind a small
 * icon by the label (and is read to screen readers); the error the server returned for the
 * field's name shows in full under it. Built on the shadcn Field primitives.
 */

type Base = { name: string; label: ReactNode; hint?: ReactNode; className?: string };

function Messages({ error, hint }: { error?: string; hint?: ReactNode }) {
  if (error) return <FieldError>{error}</FieldError>;
  return hint ? <FieldDescription className="sr-only">{hint}</FieldDescription> : null;
}

/** The hint's icon, after a label. */
export function HintIcon({ hint }: { hint?: ReactNode }) {
  if (!hint) return null;
  return (
    <Hint hint={hint} focusable={false} className="flex">
      <CircleHelp className="size-3.5 text-faint" aria-hidden />
    </Hint>
  );
}

/** Label, control and hint/error for controls managed by client state (outside ActionForm field names). */
export function FormField({ label, hint, error, htmlFor, className, children }: { label: ReactNode; hint?: ReactNode; error?: string; htmlFor?: string; className?: string; children: ReactNode }) {
  return (
    <Field className={className} data-invalid={error ? true : undefined}>
      <div className="flex items-center gap-1.5">
        <FieldLabel htmlFor={htmlFor}>{label}</FieldLabel>
        <HintIcon hint={hint} />
      </div>
      {children}
      <Messages error={error} hint={hint} />
    </Field>
  );
}

/** FormField wired to the ActionForm error for `name`; renders the control with matching id and aria-invalid. */
function NamedField({ name, label, hint, className, children }: Base & { children: (control: { id: string; name: string; "aria-invalid"?: true }) => ReactNode }) {
  const error = useFieldError(name);
  return (
    <FormField label={label} hint={hint} error={error} htmlFor={`f-${name}`} className={className}>
      {children({ id: `f-${name}`, name, "aria-invalid": error ? true : undefined })}
    </FormField>
  );
}

export function TextField({ name, label, hint, className, ...props }: Base & Omit<ComponentProps<typeof Input>, "name">) {
  return (
    <NamedField name={name} label={label} hint={hint} className={className}>
      {(control) => <Input {...control} {...props} />}
    </NamedField>
  );
}

export function TextAreaField({ name, label, hint, className, ...props }: Base & Omit<ComponentProps<typeof Textarea>, "name">) {
  return (
    <NamedField name={name} label={label} hint={hint} className={className}>
      {(control) => <Textarea {...control} {...props} />}
    </NamedField>
  );
}

interface SelectOption {
  value: string;
  label: string;
  /** A mark before the label (a colour dot, an icon). */
  icon?: ReactNode;
}

/** A select from a list of options (shadcn Select). With `name`, it submits with its form. */
export function SelectInput({
  id,
  name,
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  disabled,
  invalid,
  className,
}: {
  id?: string;
  name?: string;
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
}) {
  return (
    <Select name={name} value={value} defaultValue={defaultValue} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger id={id} className={className ?? "w-full"} aria-invalid={invalid || undefined}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-72">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.icon}
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function SelectField({
  name,
  label,
  hint,
  className,
  ...props
}: Base & Omit<Parameters<typeof SelectInput>[0], "name" | "id" | "invalid" | "className">) {
  return (
    <NamedField name={name} label={label} hint={hint} className={className}>
      {(control) => <SelectInput id={control.id} name={name} invalid={control["aria-invalid"]} {...props} />}
    </NamedField>
  );
}

export function CheckboxField({
  name,
  label,
  hint,
  className,
  defaultChecked,
  checked,
  onCheckedChange,
}: Base & { defaultChecked?: boolean; checked?: boolean; onCheckedChange?: (checked: boolean) => void }) {
  return (
    <Field orientation="horizontal" className={className}>
      <Checkbox
        id={`f-${name}`}
        name={name}
        defaultChecked={defaultChecked}
        checked={checked}
        onCheckedChange={onCheckedChange ? (v) => onCheckedChange(v === true) : undefined}
        className="mt-px"
      />
      <FieldContent className="flex-row items-center gap-1.5">
        <FieldLabel htmlFor={`f-${name}`} className="text-control font-normal text-foreground">
          {label}
        </FieldLabel>
        <HintIcon hint={hint} />
        {hint && <FieldDescription className="sr-only">{hint}</FieldDescription>}
      </FieldContent>
    </Field>
  );
}
