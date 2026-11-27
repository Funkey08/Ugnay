import { useId, type ReactNode } from "react";
import { useI18n, type Key } from "../i18n";
import type { BrowseFilters, CostFilter, Mode } from "../lib/search";
import { sortedChildren, type LocationNode } from "../lib/locations";
import { codes, FILTER_LANGUAGES, label } from "../vocab";

interface Props {
  f: BrowseFilters;
  set: (patch: Partial<BrowseFilters>) => void;
  tree: LocationNode;
  counts: { strong: number; likely: number } | null;
  visitorZone: string;
  onClear: () => void;
}

function toggle(list: string[], v: string): string[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="filter-group">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span>{children}</span>
    </label>
  );
}

function Radio({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className="check">
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span>{children}</span>
    </label>
  );
}

export function Filters({ f, set, tree, counts, visitorZone, onClear }: Props) {
  const { t, lang } = useI18n();
  const ids = { mode: useId(), cost: useId(), country: useId(), region: useId(), province: useId(), city: useId() };
  const countryNode = f.loc.country ? tree.children.get(f.loc.country) : undefined;
  const regionNode = f.loc.region ? countryNode?.children.get(f.loc.region) : undefined;
  const provinceNode = f.loc.province ? regionNode?.children.get(f.loc.province) : undefined;
  const professions = codes("professions");
  const opt = (n: LocationNode) => (
    <option key={n.key} value={n.key}>
      {n.name} ({n.count})
    </option>
  );
  return (
    <div className="filters">
      <Group title={t("filter.language")}>
        <div className="chip-toggle-list">
          {FILTER_LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              className="chip-toggle"
              aria-pressed={f.langs.includes(l.code)}
              onClick={() => set({ langs: toggle(f.langs, l.code) })}
            >
              {lang === "tl" ? l.tl : l.en}
            </button>
          ))}
        </div>
        <Check checked={f.includeLikely} onChange={() => set({ includeLikely: !f.includeLikely })}>
          {t("filter.language.likely")}
        </Check>
        <p className="help">{t("filter.language.likelyHelp")}</p>
        {counts && (
          <p className="lang-counts" aria-live="polite">
            {t("filter.language.counts", { strong: counts.strong, likely: counts.likely })}
          </p>
        )}
      </Group>

      <Group title={t("filter.type")}>
        <Check checked={f.licensedOnly} onChange={() => set({ licensedOnly: !f.licensedOnly })}>
          <strong>{t("filter.licensedOnly")}</strong>
        </Check>
        {professions.map((code) => (
          <Check key={code} checked={f.types.includes(code)} onChange={() => set({ types: toggle(f.types, code) })}>
            {label("professions", code, lang)}
          </Check>
        ))}
        <Check checked={f.types.includes("org")} onChange={() => set({ types: toggle(f.types, "org") })}>
          {t("filter.type.org")}
        </Check>
        <Check checked={f.types.includes("support_group")} onChange={() => set({ types: toggle(f.types, "support_group") })}>
          {t("filter.type.support_group")}
        </Check>
      </Group>

      <Group title={t("filter.location")}>
        <label className="select-label" htmlFor={ids.country}>
          {t("filter.country")}
        </label>
        <select id={ids.country} value={f.loc.country ?? ""} onChange={(e) => set({ loc: { country: e.target.value || undefined } })}>
          <option value="">{t("filter.any")}</option>
          {sortedChildren(tree).map(opt)}
        </select>
        {countryNode && (
          <>
            <label className="select-label" htmlFor={ids.region}>
              {t("filter.region")}
            </label>
            <select id={ids.region} value={f.loc.region ?? ""} onChange={(e) => set({ loc: { country: f.loc.country, region: e.target.value || undefined } })}>
              <option value="">{t("filter.any")}</option>
              {sortedChildren(countryNode).map(opt)}
            </select>
          </>
        )}
        {regionNode && regionNode.children.size > 0 && (
          <>
            <label className="select-label" htmlFor={ids.province}>
              {t("filter.province")}
            </label>
            <select
              id={ids.province}
              value={f.loc.province ?? ""}
              onChange={(e) => set({ loc: { country: f.loc.country, region: f.loc.region, province: e.target.value || undefined } })}
            >
              <option value="">{t("filter.any")}</option>
              {sortedChildren(regionNode).filter((n) => !n.key.startsWith("__")).map(opt)}
            </select>
          </>
        )}
        {provinceNode && provinceNode.children.size > 0 && (
          <>
            <label className="select-label" htmlFor={ids.city}>
              {t("filter.city")}
            </label>
            <select id={ids.city} value={f.loc.city ?? ""} onChange={(e) => set({ loc: { ...f.loc, city: e.target.value || undefined } })}>
              <option value="">{t("filter.any")}</option>
              {sortedChildren(provinceNode).map(opt)}
            </select>
          </>
        )}
        {f.loc.country && (
          <Check checked={f.alsoOnline} onChange={() => set({ alsoOnline: !f.alsoOnline })}>
            {t("filter.alsoOnline")}
          </Check>
        )}
        <Check checked={f.onlineOnly} onChange={() => set({ onlineOnly: !f.onlineOnly })}>
          {t("filter.onlineOnly")}
        </Check>
      </Group>

      <Group title={t("filter.mode")}>
        {(["", "online", "in_person"] as Mode[]).map((m) => (
          <Radio key={m || "any"} name={ids.mode} checked={f.mode === m} onChange={() => set({ mode: m })}>
            {t(`filter.mode.${m || "any"}` as Key)}
          </Radio>
        ))}
      </Group>

      <Group title={t("filter.format")}>
        {codes("formats").map((code) => (
          <Check key={code} checked={f.formats.includes(code)} onChange={() => set({ formats: toggle(f.formats, code) })}>
            {label("formats", code, lang)}
          </Check>
        ))}
      </Group>

      <Group title={t("filter.cost")}>
        {(["", "free", "low"] as CostFilter[]).map((c) => (
          <Radio key={c || "any"} name={ids.cost} checked={f.cost === c} onChange={() => set({ cost: c })}>
            {t(`filter.cost.${c || "any"}` as Key)}
          </Radio>
        ))}
        <p className="help">{t("filter.cost.help")}</p>
      </Group>

      <Group title={t("filter.time")}>
        <Check checked={f.evening} onChange={() => set({ evening: !f.evening })}>
          {t("filter.evening")}
        </Check>
        <p className="help">{t("filter.eveningHelp", { zone: visitorZone })}</p>
        <Check checked={f.weekend} onChange={() => set({ weekend: !f.weekend })}>
          {t("filter.weekend")}
        </Check>
      </Group>

      <Group title={t("filter.concerns")}>
        {codes("concerns")
          .filter((c) => c !== "talk")
          .map((code) => (
            <Check key={code} checked={f.concerns.includes(code)} onChange={() => set({ concerns: toggle(f.concerns, code) })}>
              {label("concerns", code, lang)}
            </Check>
          ))}
      </Group>

      <Group title={t("filter.populations")}>
        {codes("populations").map((code) => (
          <Check key={code} checked={f.populations.includes(code)} onChange={() => set({ populations: toggle(f.populations, code) })}>
            {label("populations", code, lang)}
          </Check>
        ))}
      </Group>

      <Group title={t("filter.access")}>
        {(["sign", "text", "deaf", "visual"] as const).map((a) => (
          <Check key={a} checked={f.access.includes(a)} onChange={() => set({ access: toggle(f.access, a) })}>
            {t(`access.${a}` as Key)}
          </Check>
        ))}
      </Group>

      <Group title={t("filter.services")}>
        {codes("services").map((code) => (
          <Check key={code} checked={f.services.includes(code)} onChange={() => set({ services: toggle(f.services, code) })}>
            {label("services", code, lang)}
          </Check>
        ))}
      </Group>

      <button type="button" className="btn btn-secondary" onClick={onClear}>
        {t("browse.filters.clear")}
      </button>
    </div>
  );
}
