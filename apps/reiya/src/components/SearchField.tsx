import type { SyntheticEvent } from "react";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";
import { useWords } from "../i18n/messages";

/** Searches everything, and shows what the address already searches for. */
export function SearchField({ size = "md" }: { size?: "sm" | "md" }) {
  const t = useWords();
  const navigate = useNavigate();
  const searched = useRouterState({
    select: ({ location }) => {
      const { q } = location.search as { q?: string | number };
      return q === undefined ? "" : String(q);
    },
  });
  const [query, setQuery] = useState(searched);
  const [shown, setShown] = useState(searched);
  if (searched !== shown) {
    setShown(searched);
    setQuery(searched);
  }

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    void navigate({
      to: "/explore",
      search: trimmed.length > 0 ? { q: trimmed } : {},
    });
  };

  return (
    <form
      action="/explore"
      className="w-full"
      method="get"
      onSubmit={submit}
      role="search"
    >
      <TextInput
        htmlName="q"
        isLabelHidden
        label={t("search.label")}
        onChange={setQuery}
        placeholder={t("search.placeholder")}
        size={size}
        startIcon={<Search aria-hidden className="size-4" />}
        value={query}
        width="100%"
      />
    </form>
  );
}
