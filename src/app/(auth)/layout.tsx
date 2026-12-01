import { Mark } from "@/components/app/identity/mark";
import { frameClass } from "@/components/app/layout/styles";
import { BRAND } from "@/core/brand";

/** Sign-in, setup and OAuth consent: one card, the same surface as the app's page card. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="grid min-h-dvh place-items-center p-(--shell-gap) sm:p-6">
      <div className={`${frameClass} w-full max-w-[400px] px-6 pt-7 pb-8 sm:px-9 sm:pt-9 sm:pb-10`}>
        <Mark className="mb-10 size-7" />
        <span className="sr-only">{BRAND.name}</span>
        {children}
      </div>
    </main>
  );
}
