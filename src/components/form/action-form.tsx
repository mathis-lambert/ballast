"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useId, useState, useTransition, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { useConfirm, type ConfirmOptions } from "@/components/app/actions/confirm";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/server/actions";

const NO_ERRORS: Record<string, string> = {};
const FieldErrors = createContext(NO_ERRORS);
/** The nearest ActionForm, for submit buttons rendered outside its DOM (an ActionBar). */
const FormState = createContext<{ id: string; pending: boolean } | null>(null);

/**
 * Runs server actions the same way everywhere: a toast on success, the caller's follow-up, fresh
 * server data; a lasting toast on failure. Returns `run`, which resolves to the result.
 */
function useRunAction<T>({ success, onSuccess }: { success?: string; onSuccess?: (data: T) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<ActionResult<T>>, after?: (result: ActionResult<T>) => void) =>
    start(async () => {
      const result = await action();
      after?.(result);
      if (result.ok) {
        if (success) toast.success(success);
        onSuccess?.((result as { data: T }).data);
        router.refresh();
      } else toast.error(result.error, { duration: 7000 });
    });
  return { pending, run };
}

/** Field error for `name`, from the nearest ActionForm. */
export function useFieldError(name: string): string | undefined {
  return useContext(FieldErrors)[name];
}

/**
 * A form that posts FormData to a server action returning ActionResult, shows field errors and
 * a toast, then refreshes server data. Works without client state for simple forms.
 */
export function ActionForm<T>({
  action,
  children,
  success,
  onSuccess,
  className,
  resetOnSuccess,
}: {
  action: (form: FormData) => Promise<ActionResult<T>>;
  children: ReactNode;
  success?: string;
  onSuccess?: (data: T) => void;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const { pending, run } = useRunAction({ success, onSuccess });
  const [failure, setFailure] = useState<{ error: string; fields: Record<string, string> } | null>(null);
  const id = useId();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    run(
      () => action(data),
      (result) => {
        setFailure(result.ok ? null : { error: result.error, fields: result.fields ?? {} });
        if (result.ok && resetOnSuccess) form.reset();
      },
    );
  }
  const errors = failure?.fields ?? NO_ERRORS;

  return (
    <FieldErrors.Provider value={errors}>
      <FormState.Provider value={{ id, pending }}>
        <form id={id} onSubmit={onSubmit} className={className} aria-busy={pending} data-pending={pending || undefined}>
          {failure && Object.keys(failure.fields).length > 0 && (
            <Alert variant="bad" className="mb-4">
              {failure.error}
            </Alert>
          )}
          <fieldset disabled={pending} className="contents">
            {children}
          </fieldset>
        </form>
      </FormState.Provider>
    </FieldErrors.Provider>
  );
}

/**
 * The submit button of an ActionForm; disabled while the action runs. It names its form, so it also
 * works from an ActionBar, which renders outside the form element.
 */
export function SubmitButton({ children, className, disabled, ...props }: Omit<ComponentProps<typeof Button>, "type">) {
  const form = useContext(FormState);
  return (
    <Button type="submit" form={form?.id} disabled={disabled || form?.pending} className={className} {...props}>
      {children}
    </Button>
  );
}

/** Runs a server action from a button, with an optional confirmation. */
export function ActionButton<T>({
  action,
  children,
  confirm,
  success,
  onSuccess,
  variant = "secondary",
  size = "default",
  className,
  label,
}: {
  action: () => Promise<ActionResult<T>>;
  /** For an icon-only button: its name, said to screen readers. */
  label?: string;
  children: ReactNode;
  confirm?: string | ConfirmOptions;
  success?: string;
  onSuccess?: (data: T) => void;
  variant?: ComponentProps<typeof Button>["variant"];
  size?: ComponentProps<typeof Button>["size"];
  className?: string;
}) {
  const { pending, run } = useRunAction({ success, onSuccess });
  const ask = useConfirm();
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      aria-label={label}
      disabled={pending}
      onClick={async () => {
        if (confirm && !(await ask(typeof confirm === "string" ? { title: confirm } : confirm))) return;
        run(action);
      }}
    >
      {children}
    </Button>
  );
}
