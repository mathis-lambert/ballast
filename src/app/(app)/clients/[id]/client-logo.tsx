"use client";

import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { toast } from "sonner";
import { ClientAvatar } from "@/components/app/identity/client-avatar";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { removeClientLogoAction, uploadClientLogoAction } from "../actions";

/** The client's logo: the website's icon by default, an uploaded image instead. */
export function ClientLogo({ client }: { client: { id: string; name: string; logo: string | null; source: "upload" | "website" | null; website: string | null } }) {
  const { t } = useI18n();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const site = client.website ? new URL(client.website).hostname.replace(/^www\./, "") : null;

  const run = (action: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    start(async () => {
      const result = await action();
      if (!result.ok) return void toast.error(result.error);
      toast.success(success);
      router.refresh();
    });

  return (
    <div className="flex flex-wrap items-center gap-4">
      <ClientAvatar name={client.name} logo={client.logo} size="lg" />
      <div className="min-w-0 flex-1">
        <p className="text-meta text-muted-foreground">
          {client.source === "upload"
            ? t("clients-logo-uploaded")
            : client.source === "website"
              ? t("clients-logo-from-site", { site: site ?? "" })
              : site
                ? t("clients-logo-site-none", { site })
                : t("clients-logo-none")}
        </p>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          const form = new FormData();
          form.set("logo", file);
          run(() => uploadClientLogoAction(client.id, form), t("clients-logo-updated"));
        }}
      />
      <div className="flex gap-1">
        {client.source === "upload" && (
          <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => removeClientLogoAction(client.id), t("clients-logo-removed"))}>
            {t("clients-logo-remove")}
          </Button>
        )}
        <Button variant="secondary" size="sm" disabled={pending} onClick={() => input.current?.click()}>
          {client.source === "upload" ? t("clients-logo-replace") : t("clients-logo-upload")}
        </Button>
      </div>
    </div>
  );
}
