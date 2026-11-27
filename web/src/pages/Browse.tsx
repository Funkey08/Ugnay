import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpDown, Compass, SearchX, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { useI18n } from "../i18n";
import { WithData } from "../components/common";
import { Filters } from "../components/Filters";
import { ResultCard } from "../components/ResultCard";
import { Icon } from "../components/icons";
import type { DirectoryData } from "../data/DataContext";
import { activeFilterCount, defaultFilters, filtersFromParams, filtersToParams, runSearch, type BrowseFilters, type SortKey } from "../lib/search";
import { buildLocationTree, selectionDepth } from "../lib/locations";
import { visitorZone } from "../lib/time";

const PAGE = 25;

function BrowseInner({ data }: { data: DirectoryData }) {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const f = useMemo(() => filtersFromParams(params), [params]);
  const [q, setQ] = useState(f.q);
  const [shown, setShown] = useState(PAGE);
  const [panelOpen, setPanelOpen] = useState(false);
  const zone = useMemo(visitorZone, []);
  const tree = useMemo(() => buildLocationTree(data.prepared.map((p) => p.locations)), [data]);

  const set = (patch: Partial<BrowseFilters>) => {
    const next = { ...f, ...patch };
    if (patch.loc && selectionDepth(patch.loc) === 0) next.alsoOnline = false;
    if (next.sort === "nearest" && selectionDepth(next.loc) === 0) next.sort = "best";
    setParams(filtersToParams(next), { replace: true });
    setShown(PAGE);
  };

  // Debounced text search. It re-runs whenever the filters change, so a pending update never
  // writes back stale filters (for example a location chosen while the timer was waiting).
  useEffect(() => {
    if (q === f.q) return;
    const h = setTimeout(() => set({ q }), 300);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, f]);

  const result = useMemo(() => runSearch(data.prepared, f, { index: data.index, visitorZone: zone }), [data, f, zone]);
  const count = result.results.length;
  const nFilters = activeFilterCount(f);
  const hasPrefs = f.prefer.concerns.length + f.prefer.populations.length + f.prefer.specialties.length > 0;
  // The results list remounts when the filters change, so the cards fade in again: a visible sign
  // that the list was updated.
  const listKey = params.toString();

  return (
    <div className="page browse">
      <header className="page-head">
        <h1>{t("browse.title")}</h1>
        <p className="lead">{t("browse.lead")}</p>
      </header>
      {f.fromGuide && (
        <p className="note note-guide">
          <Icon as={Compass} size={18} />
          <span>
            {t("browse.fromGuide")} <Link to="/guide">{t("browse.editAnswers")}</Link>
            {hasPrefs && <> {t("browse.preferNote")}</>}
          </span>
        </p>
      )}
      <form
        className="search-bar"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          set({ q });
        }}
      >
        <label htmlFor="q" className="sr-only">
          {t("browse.search.label")}
        </label>
        <div className="search-row">
          <span className="search-field">
            <Icon as={Search} size={20} className="search-icon" />
            <input id="q" type="search" value={q} placeholder={t("browse.search.placeholder")} onChange={(e) => setQ(e.target.value)} />
          </span>
          <button type="submit" className="btn btn-primary">
            {t("browse.search.button")}
          </button>
        </div>
      </form>
      <div className="browse-layout">
        <div className="filters-col">
          <button type="button" className="btn btn-secondary filters-toggle" aria-expanded={panelOpen} aria-controls="filter-panel" onClick={() => setPanelOpen(!panelOpen)}>
            <Icon as={SlidersHorizontal} size={18} />
            {nFilters ? t("browse.filters.count", { count: nFilters }) : t("browse.filters")}
          </button>
          <section id="filter-panel" className={`filter-panel ${panelOpen ? "open" : ""}`} aria-label={t("browse.filters")}>
            <Filters
              f={f}
              set={set}
              tree={tree}
              counts={f.langs.length ? { strong: result.strongCount, likely: result.likelyCount } : null}
              visitorZone={zone}
              onClear={() => {
                setQ("");
                setParams(filtersToParams(defaultFilters()), { replace: true });
              }}
            />
            <button type="button" className="btn btn-primary filters-done" onClick={() => setPanelOpen(false)}>
              {t("browse.filters.done")}
            </button>
          </section>
        </div>
        <section className="results-col" aria-labelledby="results-heading">
          <div className="results-head">
            <h2 id="results-heading" aria-live="polite">
              {count === 1 ? t("browse.results.one") : t("browse.results", { count })}
            </h2>
            <label className="sort">
              <Icon as={ArrowUpDown} size={16} />
              <span>{t("sort.label")}</span>
              <select value={f.sort} onChange={(e) => set({ sort: e.target.value as SortKey })}>
                <option value="best">{t("sort.best")}</option>
                <option value="nearest" disabled={!selectionDepth(f.loc)}>
                  {t("sort.nearest")}
                </option>
                <option value="cost">{t("sort.cost")}</option>
              </select>
            </label>
          </div>
          {f.langs.length > 0 && (
            <p className="lang-counts">{t("filter.language.counts", { strong: result.strongCount, likely: result.likelyCount })}</p>
          )}
          <p className="legend">
            <Icon as={Sparkles} size={15} />
            <span>{t("ev.legend")}</span>
          </p>
          {count === 0 ? (
            <div className="empty">
              <span className="empty-icon">
                <Icon as={SearchX} size={28} />
              </span>
              <h3>{t("browse.empty.title")}</h3>
              <p>{t("browse.noResults")}</p>
            </div>
          ) : (
            <ol className="results" key={listKey}>
              {result.results.slice(0, shown).map((p, i) => (
                <li key={p.key}>
                  <ResultCard p={p} visitorZone={zone} index={i % PAGE} />
                </li>
              ))}
            </ol>
          )}
          {count > shown && (
            <button type="button" className="btn btn-secondary show-more" onClick={() => setShown(shown + PAGE)}>
              {t("common.showMore")}
            </button>
          )}
        </section>
      </div>
    </div>
  );
}

export function Browse() {
  return <WithData>{(data) => <BrowseInner data={data} />}</WithData>;
}
