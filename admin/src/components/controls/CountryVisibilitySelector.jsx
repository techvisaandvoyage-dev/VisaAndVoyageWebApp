import { useMemo, useState } from "react";
import { ChevronDown, Globe, MapPin, Search, Sparkles, X, Check } from "lucide-react";
import Button from "../ui/Button";
import { getCountryFlagUrl, getIsoAlpha2FromCountryName } from "../../utils/countrySearch";

export const normalizeCountryIds = (values) =>
  Array.isArray(values)
    ? Array.from(new Set(values.map((value) => String(value ?? "").trim()).filter(Boolean)))
    : [];

const POPULAR_ISO_CODES = new Set([
  "AE", "SG", "TH", "VN", "MY", "ID", "JP", "KR", "TR",
  "FR", "CH", "IT", "DE", "ES", "GB", "US", "CA", "AU", "SA", "QA",
]);

const SCHENGEN_ISO_CODES = new Set([
  "AT", "BE", "BG", "HR", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU",
  "IS", "IT", "LV", "LI", "LT", "LU", "MT", "NL", "NO", "PL", "PT", "RO",
  "SK", "SI", "ES", "SE", "CH",
]);

const GCC_ISO_CODES = new Set(["AE", "SA", "QA", "OM", "KW", "BH"]);

export const CountryFlag = ({ country, size = "sm", className = "" }) => {
  const [failed, setFailed] = useState(false);
  const flagUrl = country?.flagUrl || getCountryFlagUrl(country?.name);
  const dims = size === "md" ? "w-5 h-3.5" : "w-4 h-3";

  if (!flagUrl || failed) {
    return (
      <Globe
        size={size === "md" ? 14 : 12}
        className={`shrink-0 text-text-muted ${className}`}
      />
    );
  }

  return (
    <img
      src={flagUrl}
      alt={country?.name ? `${country.name} flag` : ""}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${dims} rounded-[2px] object-cover shrink-0 border border-black/15 dark:border-white/15 bg-surface-3 ${className}`}
    />
  );
};

export const buildCountryOptions = (activeCountries = []) =>
  (Array.isArray(activeCountries) ? activeCountries : [])
    .map((country) => {
      const name = String(country?.name || country?.slug || "").trim();
      const isoCode = getIsoAlpha2FromCountryName(name) || "";
      return {
        id: String(country?._id || country?.slug || country?.id || "").trim(),
        name,
        slug: String(country?.slug || country?.id || "").trim(),
        isoCode,
        flagUrl: isoCode ? `https://flagcdn.com/${isoCode.toLowerCase()}.svg` : "",
        continent: String(country?.continent || "").trim(),
        trending: Boolean(country?.trending),
      };
    })
    .filter((c) => c.id);

export const doesItemShowInCountry = (
  item,
  countryId,
  activeCountryIds = [],
  allKey = "showInAllActiveCountries",
  selectedKey = "selectedCountries"
) => {
  if (!countryId) return true;
  const normalizedSelected = normalizeCountryIds(item?.[selectedKey]);
  const hasExplicitSubset =
    normalizedSelected.length > 0 &&
    activeCountryIds.length > 0 &&
    normalizedSelected.length < activeCountryIds.length;
  const isAllMode = hasExplicitSubset ? false : item?.[allKey] !== false;
  if (isAllMode) return true;
  return normalizedSelected.includes(countryId);
};

export const buildCountryPresets = (countryList = []) => {
  const presets = [];
  const trendingIds = countryList.filter((c) => c.trending).map((c) => c.id);
  if (trendingIds.length > 0) {
    presets.push({ key: "trending", label: "Trending", ids: trendingIds });
  }

  const popularIds = countryList.filter((c) => POPULAR_ISO_CODES.has(c.isoCode)).map((c) => c.id);
  if (popularIds.length > 0) {
    presets.push({ key: "popular", label: "Popular Visas", ids: popularIds });
  }

  const schengenIds = countryList.filter((c) => SCHENGEN_ISO_CODES.has(c.isoCode)).map((c) => c.id);
  if (schengenIds.length > 0) {
    presets.push({ key: "schengen", label: "Schengen", ids: schengenIds });
  }

  const gccIds = countryList.filter((c) => GCC_ISO_CODES.has(c.isoCode)).map((c) => c.id);
  if (gccIds.length > 0) {
    presets.push({ key: "gcc", label: "GCC / Middle East", ids: gccIds });
  }

  const byContinent = new Map();
  countryList.forEach((c) => {
    const cont = c.continent;
    if (!cont || cont.toLowerCase() === "global") return;
    if (!byContinent.has(cont)) byContinent.set(cont, []);
    byContinent.get(cont).push(c.id);
  });

  Array.from(byContinent.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .forEach(([continent, ids]) => {
      presets.push({ key: `continent:${continent}`, label: continent, ids });
    });

  return presets;
};

/**
 * Reusable searchable country picker with real SVG Country Flags and Smart Quick-Select Presets.
 */
export const CountrySelectionPanel = ({
  countryList = [],
  selectedIds = [],
  onChangeSelectedIds,
  treatAllModeResetOnPreset = false,
  maxHeightClass = "max-h-56",
  extraFooter = null,
}) => {
  const [search, setSearch] = useState("");
  const [onlySelectedView, setOnlySelectedView] = useState(false);

  const activeCountryIds = useMemo(() => countryList.map((c) => c.id), [countryList]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const presets = useMemo(() => buildCountryPresets(countryList), [countryList]);

  const filteredCountries = useMemo(() => {
    const term = search.trim().toLowerCase();
    return countryList.filter((country) => {
      if (onlySelectedView && !selectedSet.has(country.id)) return false;
      if (!term) return true;
      return (
        country.name.toLowerCase().includes(term) ||
        country.slug.toLowerCase().includes(term) ||
        country.isoCode.toLowerCase().includes(term) ||
        country.continent.toLowerCase().includes(term)
      );
    });
  }, [countryList, onlySelectedView, search, selectedSet]);

  const toggleCountry = (id) => {
    if (selectedSet.has(id)) {
      onChangeSelectedIds(selectedIds.filter((v) => v !== id));
    } else {
      onChangeSelectedIds([...selectedIds, id]);
    }
  };

  const applyPreset = (presetIds) => {
    if (treatAllModeResetOnPreset) {
      onChangeSelectedIds([...presetIds]);
      return;
    }
    const allPresetActive = presetIds.length > 0 && presetIds.every((id) => selectedSet.has(id));
    if (allPresetActive) {
      const removeSet = new Set(presetIds);
      onChangeSelectedIds(selectedIds.filter((id) => !removeSet.has(id)));
    } else {
      onChangeSelectedIds(Array.from(new Set([...selectedIds, ...presetIds])));
    }
  };

  return (
    <div className="rounded-xl border border-border bg-surface p-3 space-y-3">
      {/* Smart Quick-Select Presets */}
      {presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pb-2.5 border-b border-border/70">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-text-muted mr-1">
            <Sparkles size={11} className="text-cyan" />
            Quick Pick:
          </span>
          {presets.map((preset) => {
            const fullySelected =
              !treatAllModeResetOnPreset &&
              preset.ids.length > 0 &&
              preset.ids.every((id) => selectedSet.has(id));
            const partialCount = !treatAllModeResetOnPreset
              ? preset.ids.filter((id) => selectedSet.has(id)).length
              : 0;

            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => applyPreset(preset.ids)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  fullySelected
                    ? "border-cyan bg-cyan/15 text-cyan font-semibold"
                    : partialCount > 0
                    ? "border-cyan/35 bg-cyan/5 text-text-primary hover:border-cyan/60"
                    : "border-border bg-surface-2 text-text-secondary hover:border-cyan/40 hover:text-text-primary"
                }`}
                title={
                  fullySelected
                    ? `Remove all ${preset.label} countries`
                    : `Select ${preset.label} (${preset.ids.length} countries)`
                }
              >
                {fullySelected ? <Check size={10} /> : null}
                <span>{preset.label}</span>
                <span className="text-[10px] opacity-70">({preset.ids.length})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Search + Bulk Selection Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[190px] flex-1">
          <Search
            size={13}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search country by name or code..."
            className="w-full rounded-xl border border-border bg-surface-2 pl-8 pr-8 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-cyan/20 focus:border-cyan/60"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOnlySelectedView((prev) => !prev)}
          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            onlySelectedView
              ? "border-cyan/50 bg-cyan/12 text-cyan"
              : "border-border bg-surface-2 text-text-secondary hover:text-text-primary"
          }`}
        >
          <span>Only Selected ({selectedIds.length})</span>
        </button>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => onChangeSelectedIds([...activeCountryIds])}
        >
          Select All
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onChangeSelectedIds([])}
        >
          Clear
        </Button>
      </div>

      {/* 3-Column SVG Flag + Country Grid */}
      <div className={`${maxHeightClass} overflow-y-auto pr-1`}>
        {filteredCountries.length === 0 ? (
          <p className="text-xs text-text-muted text-center py-6">
            {onlySelectedView
              ? "No countries selected yet. Click 'Only Selected' off to pick countries."
              : "No active countries match your search."}
          </p>
        ) : (
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCountries.map((country) => {
              const checked = selectedSet.has(country.id);
              return (
                <button
                  key={country.id}
                  type="button"
                  onClick={() => toggleCountry(country.id)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs text-left transition-colors cursor-pointer ${
                    checked
                      ? "border-cyan/50 bg-cyan/12 text-cyan font-semibold"
                      : "border-border bg-surface-2/50 text-text-primary hover:border-cyan/40 hover:bg-surface-2"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <CountryFlag country={country} size="sm" />
                    <span className="truncate">{country.name}</span>
                  </span>
                  <span
                    className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                      checked
                        ? "border-cyan bg-cyan text-white"
                        : "border-border bg-surface"
                    }`}
                  >
                    {checked && <Check size={11} />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {extraFooter}
    </div>
  );
};

const CountryVisibilitySelector = ({
  item,
  activeCountries = [],
  itemLabel = "this message",
  onChange,
  allKey = "showInAllActiveCountries",
  selectedKey = "selectedCountries",
  mode = "showing",
}) => {
  const [open, setOpen] = useState(false);

  const countryList = useMemo(() => buildCountryOptions(activeCountries), [activeCountries]);
  const activeCountryIds = useMemo(() => countryList.map((c) => c.id), [countryList]);

  const countryById = useMemo(() => {
    const map = {};
    countryList.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [countryList]);

  const normalizedSelected = normalizeCountryIds(item?.[selectedKey]);
  const hasExplicitSubset =
    normalizedSelected.length > 0 && normalizedSelected.length < activeCountryIds.length;
  const isAllMode = hasExplicitSubset ? false : item?.[allKey] !== false;
  const selected = isAllMode ? activeCountryIds : normalizedSelected;

  const setAllCountries = () => {
    setOpen(false);
    onChange({
      ...item,
      [allKey]: true,
      [selectedKey]: [...activeCountryIds],
    });
  };

  const setSpecificMode = () => {
    setOpen(true);
    if (isAllMode) {
      onChange({
        ...item,
        [allKey]: false,
        [selectedKey]: [],
      });
    }
  };

  const setSelection = (nextIds) => {
    const unique = Array.from(new Set(nextIds));
    onChange({
      ...item,
      [allKey]: unique.length === activeCountryIds.length && activeCountryIds.length > 0,
      [selectedKey]: unique,
    });
  };

  const removeCountryChip = (id) => {
    setSelection(selected.filter((v) => v !== id));
  };

  const actionText = mode === "applied" ? "Applied to" : "Shows on";
  const visibleChips = !isAllMode ? selected.slice(0, 6) : [];
  const hiddenChipCount = !isAllMode ? Math.max(0, selected.length - visibleChips.length) : 0;

  return (
    <div className="rounded-xl border border-border bg-surface-2/55 p-3.5 space-y-3">
      {/* Header Row with Instant Segmented Scope Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
              Where to show {itemLabel}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                isAllMode
                  ? "bg-emerald-500/12 text-emerald-500 border-emerald-500/25"
                  : selected.length === 0
                  ? "bg-amber-500/12 text-amber-400 border-amber-500/30"
                  : "bg-cyan/12 text-cyan border-cyan/25"
              }`}
            >
              {isAllMode
                ? `All ${activeCountryIds.length} active`
                : selected.length === 0
                ? "Pick countries"
                : `${selected.length} ${selected.length === 1 ? "country" : "countries"}`}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-text-muted">
            {isAllMode
              ? `${actionText} every active country card & destination page automatically.`
              : selected.length === 0
              ? "Select at least 1 country or region preset below where this message should appear."
              : `${actionText} only the ${selected.length} selected ${
                  selected.length === 1 ? "country" : "countries"
                } below.`}
          </p>
        </div>

        {/* 2-Way Scope Segmented Control */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div className="inline-flex rounded-xl border border-border bg-surface p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={setAllCountries}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                isAllMode
                  ? "bg-cyan text-white shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              <Globe size={12} />
              <span>All Countries</span>
            </button>
            <button
              type="button"
              onClick={setSpecificMode}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                !isAllMode
                  ? "bg-cyan text-white shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              <MapPin size={12} />
              <span>Specific Countries</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:border-cyan/50 hover:text-text-primary transition-colors cursor-pointer"
            title={open ? "Hide country list" : "Choose specific countries or regions"}
          >
            <span>{open ? "Hide list" : "Choose"}</span>
            <ChevronDown
              size={13}
              className={`transition-transform ${open ? "rotate-180 text-cyan" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Selected Country Pills Preview */}
      {!isAllMode && visibleChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {visibleChips.map((id) => {
            const c = countryById[id] || { name: id };
            const label = c.name || id;
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan/25 bg-cyan/10 pl-2 pr-1.5 py-1 text-[11px] font-medium text-cyan"
              >
                <CountryFlag country={c} size="sm" />
                <span className="truncate max-w-[140px]">{label}</span>
                <button
                  type="button"
                  onClick={() => removeCountryChip(id)}
                  className="rounded p-0.5 hover:bg-cyan/20 transition-colors cursor-pointer"
                  title={`Remove ${label}`}
                  aria-label={`Remove ${label}`}
                >
                  <X size={11} />
                </button>
              </span>
            );
          })}
          {hiddenChipCount > 0 && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex items-center rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-text-secondary hover:border-cyan/40 hover:text-cyan transition-colors cursor-pointer"
            >
              +{hiddenChipCount} more (view all)
            </button>
          )}
        </div>
      )}

      {/* Expandable Searchable Country & Preset Picker */}
      {open && (
        <CountrySelectionPanel
          countryList={countryList}
          selectedIds={selected}
          onChangeSelectedIds={setSelection}
          treatAllModeResetOnPreset={isAllMode}
        />
      )}
    </div>
  );
};

export default CountryVisibilitySelector;
