"use client";

import { Children, type ReactNode, useDeferredValue, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { useI18n } from "@/i18n/client";

/**
 * A list that stays short: shows the first `initial` items, then reveals as many more at a time.
 * With `searchKeys` (one string per item) and more items than `searchFrom`, a filter field appears.
 * Items are rendered on the server; this only decides which ones are visible.
 * `noun` is the items' word, already translated, as [one, other] (chosen with the language's plural rules).
 */
export function Expandable({
  children,
  initial = 5,
  searchKeys,
  searchFrom = 8,
  noun,
  className,
  listClassName,
  emptyText,
  plain,
}: {
  children: ReactNode;
  initial?: number;
  searchKeys?: string[];
  searchFrom?: number;
  noun?: [string, string];
  className?: string;
  listClassName?: string;
  emptyText?: string;
  /** For groups without a box around them (e.g. months): a <div> of sections, controls as buttons under it. */
  plain?: boolean;
}) {
  const { t, intl } = useI18n();
  const Tag = plain ? "div" : "ul";
  const items = Children.toArray(children);
  const [shown, setShown] = useState(initial);
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query.trim().toLowerCase());
  const searchable = Boolean(searchKeys) && items.length > searchFrom;
  const matches = q && searchKeys ? items.filter((_, i) => searchKeys[i]?.toLowerCase().includes(q)) : items;
  const visible = matches.slice(0, shown);
  const hidden = matches.length - visible.length;
  const next = Math.min(initial, hidden);
  const words = noun ?? [t("noun-item-one"), t("noun-item-other")];
  const plural = useMemo(() => new Intl.PluralRules(intl), [intl]);
  const word = (n: number) => (plural.select(n) === "one" ? words[0] : words[1]);
  const showFooter = hidden > 0 || (shown > initial && matches.length > initial);
  const more = () => setShown((s) => s + next);
  const less = () => setShown(initial);

  return (
    <div className={className}>
      {searchable && (
        <InputGroup className="h-10 rounded-none border-b bg-transparent shadow-none has-[[data-slot=input-group-control]:focus-visible]:ring-0">
          <InputGroupAddon className="pl-4">
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("expandable-filter", { count: items.length, noun: word(items.length) })}
            aria-label={t("action-filter")}
          />
          {q && (
            <InputGroupAddon align="inline-end" className="pr-4">
              <InputGroupText className="num text-meta">{matches.length}</InputGroupText>
            </InputGroupAddon>
          )}
        </InputGroup>
      )}
      {visible.length === 0 ? <p className="px-4 py-6 text-center text-control text-muted-foreground">{emptyText ?? t("filter-no-match")}</p> : <Tag className={listClassName}>{visible}</Tag>}
      {showFooter && (
        // Boxed lists end with a bar across the box; plain groups get buttons under them.
        <div className={plain ? "mt-5 flex justify-center gap-2" : "flex border-t text-small [&>button]:h-10 [&>button]:rounded-none"}>
          <Button variant={plain ? (hidden > 0 ? "secondary" : "ghost") : "quiet"} size={plain ? "sm" : "default"} className={plain ? undefined : "flex-1"} onClick={hidden > 0 ? more : less}>
            {hidden > 0 ? (
              <>
                <ChevronDown className="size-3.5" /> {plain ? t("expandable-show-more", { count: next, noun: word(next) }) : t("action-show-more", { count: next })} <span className="text-faint">· {t("action-hidden", { count: hidden })}</span>
              </>
            ) : (
              <>
                <ChevronUp className="size-3.5" /> {t("action-show-less")}
              </>
            )}
          </Button>
          {hidden > next && (
            <Button variant={plain ? "ghost" : "quiet"} size={plain ? "sm" : "default"} className={plain ? undefined : "border-l px-4"} onClick={() => setShown(items.length)}>
              {t("action-show-all")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
