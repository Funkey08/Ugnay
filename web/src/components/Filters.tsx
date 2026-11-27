import { useId, useState, type ReactNode } from "react";
import { Check, ChevronDown, Moon, RotateCcw, Sun } from "lucide-react";
import { useI18n, type Key } from "../i18n";
import type { BrowseFilters, CostFilter, Mode } from "../lib/search";
import { sortedChildren, type LocationNode } from "../lib/locations";
import { codes, FILTER_LANGUAGES, label } from "../vocab";
import { FORMAT_ICONS, GROUP_ICONS, Icon, POPULATION_ICONS, PROFESSION_ICONS, SERVICE_ICONS, type LucideIcon } from "./icons";
import { MonitorSmartphone, UsersRound } from "lucide-react";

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

/** A collapsible filter group. The summary shows an icon, the title and how many options are on. */
function Group({ id, title, active = 0, defaultOpen, children }: { id: keyof typeof GROUP_ICONS; title: string; active?: number; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen || active > 0);
  return (
    <details className="filter-group" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary>
        <span className="group-icon">
          <Icon as={GROUP_ICONS[id]} size={17} />
        </span>
        <span className="group-title">{title}</span>
        {active > 0 && <span className="group-count">{active}</span>}
        <Icon as={ChevronDown} size={18} className="group-chevron" />
      </summary>
      <fieldset className="group-body">
        <legend className="sr-only">{title}</legend>
        {children}
      </fieldset>
    </details>
  );
}

function Check_({ checked, onChange, icon, children }: { checked: boolean; onChange: () => void; icon?: LucideIcon; children: ReactNode }) {
  return (
    <label className={`check ${checked ? "on" : ""}`}>
      <input type="checkbox" checked={checked} onChange={onChange} />
      {icon && <Icon as={icon} size={16} className="check-icon" />}
      <span>{children}</span>
    </label>
  );
}

function Radio({ name, checked, onChange, icon, children }: { name: string; checked: boolean; onChange: () => void; icon?: LucideIcon; children: ReactNode }) {
  return (
    <label className={`check ${checked ? "on" : ""}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      {icon && <Icon as={icon} size={16} className="check-icon" />}
      <span>{children}</span>
    </label>
  );
}

const MODE_ICONS: Record<string, LucideIcon | undefined> = { online: MonitorSmartphone, in_person: UsersRound };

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
  const locActive = [f.loc.country, f.loc.region, f.loc.province, f.loc.city].filter(Boolean).length + (f.onlineOnly ? 1 : 0);
  return (
    <div className="filters">
      <Group id="language" title={t("filter.language")} active={f.langs.length} defaultOpen>
        <div className="chip-toggle-list">
          {FILTER_LANGUAGES.map((l) => {
            const on = f.langs.includes(l.code);
            return (
              <button key={l.code} type="button" className="chip-toggle" aria-pressed={on} onClick={() => set({ langs: toggle(f.langs, l.code) })}>
                <Icon as={Check} size={14} className="chip-check" />
                {lang === "tl" ? l.tl : l.en}
              </button>
            );
          })}
        </div>
        <Check_ checked={f.includeLikely} onChange={() => set({ includeLikely: !f.includeLikely })}>
          {t("filter.language.likely")}
        </Check_>
        <p className="help">{t("filter.language.likelyHelp")}</p>
        {counts && (
          <p className="lang-counts" aria-live="polite">
            {t("filter.language.counts", { strong: counts.strong, likely: counts.likely })}
          </p>
        )}
      </Group>

      <Group id="type" title={t("filter.type")} active={f.types.length} defaultOpen>
        <Check_ checked={f.licensedOnly} onChange={() => set({ licensedOnly: !f.licensedOnly })}>
          <strong>{t("filter.licensedOnly")}</strong>
        </Check_>
        <div className="check-grid">
          {professions.map((code) => (
            <Check_ key={code} icon={PROFESSION_ICONS[code]} checked={f.types.includes(code)} onChange={() => set({ types: toggle(f.types, code) })}>
              {label("professions", code, lang)}
            </Check_>
          ))}
          <Check_ icon={GROUP_ICONS.services} checked={f.types.includes("org")} onChange={() => set({ types: toggle(f.types, "org") })}>
            {t("filter.type.org")}
          </Check_>
          <Check_ icon={UsersRound} checked={f.types.includes("support_group")} onChange={() => set({ types: toggle(f.types, "support_group") })}>
            {t("filter.type.support_group")}
          </Check_>
        </div>
      </Group>

      <Group id="location" title={t("filter.location")} active={locActive} defaultOpen>
        <label className="select-label" htmlFor={ids.country}>
          {t("filter.country")}
        </label>
        <select id={ids.country} value={f.loc.country ?? ""} onChange={(e) => set({ loc: { country: e.target.value || undefined } })}>
          <option value="">{t("filter.any")}</option>
          {sortedChildren(tree).map(opt)}
        </select>
        {countryNode && (
          <div className="reveal">
            <label className="select-label" htmlFor={ids.region}>
              {t("filter.region")}
            </label>
            <select id={ids.region} value={f.loc.region ?? ""} onChange={(e) => set({ loc: { country: f.loc.country, region: e.target.value || undefined } })}>
              <option value="">{t("filter.any")}</option>
              {sortedChildren(countryNode).map(opt)}
            </select>
          </div>
        )}
        {regionNode && regionNode.children.size > 0 && (
          <div className="reveal">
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
          </div>
        )}
        {provinceNode && provinceNode.children.size > 0 && (
          <div className="reveal">
            <label className="select-label" htmlFor={ids.city}>
              {t("filter.city")}
            </label>
            <select id={ids.city} value={f.loc.city ?? ""} onChange={(e) => set({ loc: { ...f.loc, city: e.target.value || undefined } })}>
              <option value="">{t("filter.any")}</option>
              {sortedChildren(provinceNode).map(opt)}
            </select>
          </div>
        )}
        {f.loc.country && (
          <Check_ checked={f.alsoOnline} onChange={() => set({ alsoOnline: !f.alsoOnline })}>
            {t("filter.alsoOnline")}
          </Check_>
        )}
        <Check_ icon={MonitorSmartphone} checked={f.onlineOnly} onChange={() => set({ onlineOnly: !f.onlineOnly })}>
          {t("filter.onlineOnly")}
        </Check_>
      </Group>

      <Group id="mode" title={t("filter.mode")} active={f.mode ? 1 : 0} defaultOpen>
        <div className="segmented-list">
          {(["", "online", "in_person"] as Mode[]).map((m) => (
            <Radio key={m || "any"} name={ids.mode} icon={MODE_ICONS[m]} checked={f.mode === m} onChange={() => set({ mode: m })}>
              {t(`filter.mode.${m || "any"}` as Key)}
            </Radio>
          ))}
        </div>
      </Group>

      <Group id="cost" title={t("filter.cost")} active={f.cost ? 1 : 0}>
        {(["", "free", "low"] as CostFilter[]).map((c) => (
          <Radio key={c || "any"} name={ids.cost} checked={f.cost === c} onChange={() => set({ cost: c })}>
            {t(`filter.cost.${c || "any"}` as Key)}
          </Radio>
        ))}
        <p className="help">{t("filter.cost.help")}</p>
      </Group>

      <Group id="format" title={t("filter.format")} active={f.formats.length}>
        {codes("formats").map((code) => (
          <Check_ key={code} icon={FORMAT_ICONS[code]} checked={f.formats.includes(code)} onChange={() => set({ formats: toggle(f.formats, code) })}>
            {label("formats", code, lang)}
          </Check_>
        ))}
      </Group>

      <Group id="time" title={t("filter.time")} active={(f.evening ? 1 : 0) + (f.weekend ? 1 : 0)}>
        <Check_ icon={Moon} checked={f.evening} onChange={() => set({ evening: !f.evening })}>
          {t("filter.evening")}
        </Check_>
        <p className="help">{t("filter.eveningHelp", { zone: visitorZone })}</p>
        <Check_ icon={Sun} checked={f.weekend} onChange={() => set({ weekend: !f.weekend })}>
          {t("filter.weekend")}
        </Check_>
      </Group>

      <Group id="concerns" title={t("filter.concerns")} active={f.concerns.length}>
        {codes("concerns")
          .filter((c) => c !== "talk")
          .map((code) => (
            <Check_ key={code} checked={f.concerns.includes(code)} onChange={() => set({ concerns: toggle(f.concerns, code) })}>
              {label("concerns", code, lang)}
            </Check_>
          ))}
      </Group>

      <Group id="populations" title={t("filter.populations")} active={f.populations.length}>
        {codes("populations").map((code) => (
          <Check_ key={code} icon={POPULATION_ICONS[code]} checked={f.populations.includes(code)} onChange={() => set({ populations: toggle(f.populations, code) })}>
            {label("populations", code, lang)}
          </Check_>
        ))}
      </Group>

      <Group id="access" title={t("filter.access")} active={f.access.length}>
        {(["sign", "text", "deaf", "visual"] as const).map((a) => (
          <Check_ key={a} checked={f.access.includes(a)} onChange={() => set({ access: toggle(f.access, a) })}>
            {t(`access.${a}` as Key)}
          </Check_>
        ))}
      </Group>

      <Group id="services" title={t("filter.services")} active={f.services.length}>
        {codes("services").map((code) => (
          <Check_ key={code} icon={SERVICE_ICONS[code]} checked={f.services.includes(code)} onChange={() => set({ services: toggle(f.services, code) })}>
            {label("services", code, lang)}
          </Check_>
        ))}
      </Group>

      <button type="button" className="btn btn-ghost clear-btn" onClick={onClear}>
        <Icon as={RotateCcw} size={16} />
        {t("browse.filters.clear")}
      </button>
    </div>
  );
}
