import { Link } from "react-router-dom";
import { BadgeCheck, LifeBuoy, UsersRound } from "lucide-react";
import { useI18n } from "../i18n";
import { formatDate, WithData } from "../components/common";
import { FlagPH, FlagUS } from "../components/Brand";
import { Icon } from "../components/icons";
import { ChannelList } from "./Profiles";
import type { Resource } from "../types";

function ResourceCard({ r, index }: { r: Resource; index: number }) {
  const { t, locale } = useI18n();
  const group = r.kind !== "crisis_line";
  return (
    <article className="card resource-card" aria-labelledby={`r-${r.id}`} style={{ ["--i" as string]: Math.min(index, 12) }}>
      <div className="card-top">
        <span className={`avatar ${group ? "avatar-group" : "avatar-crisis"}`} aria-hidden="true">
          <Icon as={group ? UsersRound : LifeBuoy} size={22} />
        </span>
        <div className="card-heading">
          <h3 id={`r-${r.id}`} className="card-title">
            <Link to={`/r/${r.id}`}>{r.displayName}</Link>
          </h3>
          {r.verifiedAt && (
            <p className="card-kind verified-line">
              <Icon as={BadgeCheck} size={15} />
              {t("resources.verified", { date: formatDate(r.verifiedAt, locale) })}
            </p>
          )}
        </div>
      </div>
      {r.description && <p className="resource-desc">{r.description}</p>}
      <ChannelList channels={r.channels} />
    </article>
  );
}

export function Resources() {
  const { t } = useI18n();
  return (
    <div className="page resources">
      <header className="page-head">
        <h1>{t("resources.title")}</h1>
        <p className="lead">{t("resources.intro")}</p>
      </header>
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
              <section aria-labelledby="res-us" className="resource-section">
                <h2 id="res-us" className="section-title">
                  <FlagUS width={28} />
                  <span>{t("resources.us")}</span>
                </h2>
                <ul className="card-list">
                  {crisis("US").map((r, i) => (
                    <li key={r.id}>
                      <ResourceCard r={r} index={i} />
                    </li>
                  ))}
                </ul>
              </section>
              <section aria-labelledby="res-ph" className="resource-section">
                <h2 id="res-ph" className="section-title">
                  <FlagPH width={28} />
                  <span>{t("resources.ph")}</span>
                </h2>
                <ul className="card-list">
                  {[...crisis("PH"), ...other].map((r, i) => (
                    <li key={r.id}>
                      <ResourceCard r={r} index={i} />
                    </li>
                  ))}
                </ul>
              </section>
              {groups.length > 0 && (
                <section aria-labelledby="res-groups" className="resource-section">
                  <h2 id="res-groups" className="section-title">
                    <span className="title-icon">
                      <Icon as={UsersRound} size={18} />
                    </span>
                    <span>{t("resources.groups")}</span>
                  </h2>
                  <p className="help">{t("guide.supportGroupAbout")}</p>
                  <ul className="card-list">
                    {groups.map((r, i) => (
                      <li key={r.id}>
                        <ResourceCard r={r} index={i} />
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
