import { Link } from "react-router-dom";
import { useI18n } from "../i18n";
import { formatDate, WithData } from "../components/common";
import { ChannelList } from "./Profiles";
import type { Resource } from "../types";

function ResourceCard({ r }: { r: Resource }) {
  const { t, locale } = useI18n();
  return (
    <article className="card resource-card" aria-labelledby={`r-${r.id}`}>
      <h3 id={`r-${r.id}`} className="card-title">
        <Link to={`/r/${r.id}`}>{r.displayName}</Link>
      </h3>
      {r.description && <p>{r.description}</p>}
      <ChannelList channels={r.channels} />
      {r.verifiedAt && <p className="help">{t("resources.verified", { date: formatDate(r.verifiedAt, locale) })}</p>}
    </article>
  );
}

export function Resources() {
  const { t } = useI18n();
  return (
    <div className="page resources">
      <h1>{t("resources.title")}</h1>
      <p className="lead">{t("resources.intro")}</p>
      <WithData>
        {(data) => {
          const byName = (a: Resource, b: Resource) => a.sortName.localeCompare(b.sortName);
          // 988 first, then 911, then other team-verified lines, then everything else.
          const priority = (r: Resource) =>
            r.channels.some((c) => c.value === "988") ? 0 : r.channels.some((c) => c.value === "911") ? 1 : r.verifiedAt ? 2 : 3;
          const crisis = (country: string) =>
            data.resources
              .filter((r) => r.kind === "crisis_line" && (r.country ?? "") === country)
              .sort((a, b) => priority(a) - priority(b) || byName(a, b));
          const groups = data.resources.filter((r) => r.kind !== "crisis_line").sort(byName);
          const other = data.resources.filter((r) => r.kind === "crisis_line" && !["US", "PH"].includes(r.country ?? "")).sort(byName);
          return (
            <>
              <section aria-labelledby="res-us">
                <h2 id="res-us">{t("resources.us")}</h2>
                <ul className="card-list">
                  {crisis("US").map((r) => (
                    <li key={r.id}>
                      <ResourceCard r={r} />
                    </li>
                  ))}
                </ul>
              </section>
              <section aria-labelledby="res-ph">
                <h2 id="res-ph">{t("resources.ph")}</h2>
                <ul className="card-list">
                  {[...crisis("PH"), ...other].map((r) => (
                    <li key={r.id}>
                      <ResourceCard r={r} />
                    </li>
                  ))}
                </ul>
              </section>
              {groups.length > 0 && (
                <section aria-labelledby="res-groups">
                  <h2 id="res-groups">{t("resources.groups")}</h2>
                  <p className="help">{t("guide.supportGroupAbout")}</p>
                  <ul className="card-list">
                    {groups.map((r) => (
                      <li key={r.id}>
                        <ResourceCard r={r} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          );
        }}
      </WithData>
    </div>
  );
}
