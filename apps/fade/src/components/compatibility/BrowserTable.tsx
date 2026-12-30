import type { Support } from "../../lib/compatibility/browsers";
import { useWords } from "../../i18n/messages";
import { Browsers, support } from "../../lib/compatibility/browsers";
import { Features } from "../../lib/compatibility/features";

/** Every feature in every browser. On a phone it scrolls by itself. */
export function BrowserTable() {
  const t = useWords();
  return (
    <div
      role="region"
      aria-label={t("compat.others")}
      className="border-border bg-body mt-2 overflow-x-auto border-b"
      // So that the arrow keys can scroll it.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
    >
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr>
            <th
              scope="col"
              className="bg-body sticky left-0 py-3 pr-2 pl-0 font-medium"
            >
              {t("compat.feature")}
            </th>
            {Browsers.map((browser) => (
              <th
                key={browser}
                scope="col"
                className="min-w-20 p-2 font-medium"
              >
                {t(`compat.on.${browser}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Features.map((feature) => (
            <tr key={feature} className="border-border border-t">
              <th
                scope="row"
                className="bg-body sticky left-0 max-w-36 min-w-30 py-3 pr-2 pl-0 font-normal"
              >
                {t(`compat.${feature}`)}
              </th>
              {Browsers.map((browser) => (
                <SupportCell
                  key={browser}
                  support={support[feature][browser]}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Tints = {
  yes: "bg-green-subtle text-green-vivid",
  some: "bg-yellow-subtle text-yellow-vivid",
  no: "bg-red-subtle text-red-vivid",
} as const;

function SupportCell({ support }: { support: Support }) {
  const t = useWords();
  return (
    <td className={`border-border border-l p-2 ${Tints[support.works]}`}>
      <span className="font-medium">{t(`compat.${support.works}`)}</span>
      {support.works !== "no" && (
        <span className="tabular-nums"> {support.since}+</span>
      )}
    </td>
  );
}
