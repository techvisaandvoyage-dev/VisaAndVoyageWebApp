import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronsUpDown,
  Copy,
  Eye,
  EyeOff,
  Globe,
  MapPin,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import CountryVisibilitySelector, {
  CountryFlag,
  CountrySelectionPanel,
  buildCountryOptions,
  doesItemShowInCountry,
  normalizeCountryIds,
} from "./CountryVisibilitySelector";

const remapIndexSetOnSwap = (set, a, b) => {
  const next = new Set(set);
  const hasA = next.has(a);
  const hasB = next.has(b);
  if (hasA) next.add(b);
  else next.delete(b);
  if (hasB) next.add(a);
  else next.delete(a);
  return next;
};

const remapIndexSetOnInsert = (set, insertedIdx, autoExpand = false) => {
  const next = new Set();
  set.forEach((i) => {
    next.add(i >= insertedIdx ? i + 1 : i);
  });
  if (autoExpand) next.add(insertedIdx);
  return next;
};

const remapIndexSetOnRemove = (set, removedSet) => {
  const next = new Set();
  const sortedRemoved = Array.from(removedSet).sort((a, b) => a - b);
  set.forEach((i) => {
    if (removedSet.has(i)) return;
    const shift = sortedRemoved.filter((r) => r < i).length;
    next.add(i - shift);
  });
  return next;
};

const getCountryScopeSummary = (item, activeCountryIds) => {
  const normalizedSelected = normalizeCountryIds(item?.selectedCountries);
  const hasExplicitSubset =
    normalizedSelected.length > 0 &&
    activeCountryIds.length > 0 &&
    normalizedSelected.length < activeCountryIds.length;
  const isAllMode = hasExplicitSubset ? false : item?.showInAllActiveCountries !== false;
  if (isAllMode) {
    return {
      isAllMode: true,
      count: activeCountryIds.length,
      label: `All ${activeCountryIds.length}`,
      tone: "bg-emerald-500/12 text-emerald-500 border-emerald-500/25",
    };
  }
  if (normalizedSelected.length === 0) {
    return {
      isAllMode: false,
      count: 0,
      label: "0 countries",
      tone: "bg-amber-500/12 text-amber-400 border-amber-500/30",
    };
  }
  return {
    isAllMode: false,
    count: normalizedSelected.length,
    label: `${normalizedSelected.length} ${normalizedSelected.length === 1 ? "country" : "countries"}`,
    tone: "bg-cyan/12 text-cyan border-cyan/25",
  };
};

/**
 * Industry-grade reusable editor for repeatable Destination Page sections.
 * Combines:
 * - Option 1: Country Simulator ('Preview as Country') + Live Website Preview split pane
 * - Option 2: CountryVisibilitySelector with flags & region presets
 * - Option 3: Collapsible compact cards, Up/Down reorder, Duplicate, and Bulk Country Assignment
 */
const DestinationSectionEditor = ({
  icon: HeaderIcon,
  title,
  subtitle,
  visibilityToggle = null,
  saving = false,
  onSave,
  onAutoSave = null,
  saveLabel = "Save This Section",
  renderHeaderFields = null,
  items = [],
  onChangeItems,
  activeCountries = [],
  createEmptyItem,
  addLabel = "Add Item",
  listTitle = "Items",
  itemBadgeLabel = "Item",
  itemTargetLabel = "this item",
  getItemTitle,
  getItemSubtitle,
  renderItemFields,
  renderPreview,
}) => {
  const countryList = useMemo(() => buildCountryOptions(activeCountries), [activeCountries]);
  const activeCountryIds = useMemo(() => countryList.map((c) => c.id), [countryList]);

  // Option 1: Country simulator + split live preview
  const [previewCountryId, setPreviewCountryId] = useState("");
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");
  const [showLivePreview, setShowLivePreview] = useState(true);
  const dropdownRef = useRef(null);

  // Option 3: Collapsible cards + multi-select bulk assignment
  const [expandedIndices, setExpandedIndices] = useState(() => new Set([0]));
  const [selectedIndices, setSelectedIndices] = useState(() => new Set());
  const [bulkPickerOpen, setBulkPickerOpen] = useState(false);
  const [bulkCountryDraft, setBulkCountryDraft] = useState([]);

  useEffect(() => {
    if (!countryDropdownOpen) return;
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setCountryDropdownOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setCountryDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [countryDropdownOpen]);

  const previewCountry = useMemo(
    () => countryList.find((c) => c.id === previewCountryId) || null,
    [countryList, previewCountryId]
  );

  const filteredDropdownCountries = useMemo(() => {
    const term = countrySearch.trim().toLowerCase();
    if (!term) return countryList;
    return countryList.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        c.slug.toLowerCase().includes(term) ||
        c.continent.toLowerCase().includes(term)
    );
  }, [countryList, countrySearch]);

  const visibleItemsForPreview = useMemo(() => {
    if (!previewCountry) return items;
    return items.filter((item) =>
      doesItemShowInCountry(item, previewCountry.id, activeCountryIds)
    );
  }, [items, previewCountry, activeCountryIds]);

  const allExpanded = items.length > 0 && items.every((_, idx) => expandedIndices.has(idx));
  const allSelected = items.length > 0 && items.every((_, idx) => selectedIndices.has(idx));

  const patchItem = (idx, updater) => {
    const next = [...items];
    const current = next[idx];
    next[idx] = typeof updater === "function" ? updater(current) : { ...current, ...updater };
    onChangeItems(next);
  };

  const toggleExpand = (idx) => {
    setExpandedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedIndices(new Set());
    } else {
      setExpandedIndices(new Set(items.map((_, idx) => idx)));
    }
  };

  const toggleSelect = (idx) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIndices(new Set());
      setBulkPickerOpen(false);
    } else {
      setSelectedIndices(new Set(items.map((_, idx) => idx)));
    }
  };

  const handleAddItem = () => {
    const newItem = createEmptyItem();
    const newIdx = items.length;
    onChangeItems([...items, newItem]);
    setExpandedIndices((prev) => new Set(prev).add(newIdx));
  };

  const handleMoveItem = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    onChangeItems(next);
    setExpandedIndices((prev) => remapIndexSetOnSwap(prev, idx, target));
    setSelectedIndices((prev) => remapIndexSetOnSwap(prev, idx, target));
  };

  const handleDuplicateItem = (idx) => {
    const source = items[idx];
    const clone = {
      ...source,
      selectedCountries: Array.isArray(source?.selectedCountries) ? [...source.selectedCountries] : [],
    };
    const next = [...items.slice(0, idx + 1), clone, ...items.slice(idx + 1)];
    onChangeItems(next);
    setExpandedIndices((prev) => remapIndexSetOnInsert(prev, idx + 1, true));
    setSelectedIndices((prev) => remapIndexSetOnInsert(prev, idx + 1, false));
  };

  const handleRemoveItem = (idx) => {
    const removeSet = new Set([idx]);
    onChangeItems(items.filter((_, i) => i !== idx));
    setExpandedIndices((prev) => remapIndexSetOnRemove(prev, removeSet));
    setSelectedIndices((prev) => remapIndexSetOnRemove(prev, removeSet));
  };

  const handleEnableInPreviewCountry = (idx) => {
    if (!previewCountry) return;
    const next = items.map((curr, i) => {
      if (i !== idx) return curr;
      const currentSelected = normalizeCountryIds(curr?.selectedCountries);
      const nextSelected = Array.from(new Set([...currentSelected, previewCountry.id]));
      const isNowAll =
        activeCountryIds.length > 0 && nextSelected.length >= activeCountryIds.length;
      return {
        ...curr,
        showInAllActiveCountries: isNowAll,
        selectedCountries: nextSelected,
      };
    });
    onChangeItems(next);
    onAutoSave?.(next);
  };

  // Bulk Actions
  const handleBulkSetAllCountries = () => {
    const next = items.map((item, idx) =>
      selectedIndices.has(idx)
        ? {
            ...item,
            showInAllActiveCountries: true,
            selectedCountries: [...activeCountryIds],
          }
        : item
    );
    onChangeItems(next);
    setSelectedIndices(new Set());
    setBulkPickerOpen(false);
    onAutoSave?.(next);
  };

  const handleOpenBulkPicker = () => {
    setBulkCountryDraft([]);
    setBulkPickerOpen((prev) => !prev);
  };

  const handleApplyBulkSpecificCountries = () => {
    const unique = Array.from(new Set(bulkCountryDraft));
    const isAll = activeCountryIds.length > 0 && unique.length === activeCountryIds.length;
    const next = items.map((item, idx) =>
      selectedIndices.has(idx)
        ? {
            ...item,
            showInAllActiveCountries: isAll,
            selectedCountries: [...unique],
          }
        : item
    );
    onChangeItems(next);
    setSelectedIndices(new Set());
    setBulkPickerOpen(false);
    onAutoSave?.(next);
  };

  const handleBulkDelete = () => {
    const removeSet = new Set(selectedIndices);
    const next = items.filter((_, idx) => !removeSet.has(idx));
    onChangeItems(next);
    setExpandedIndices((prev) => remapIndexSetOnRemove(prev, removeSet));
    setSelectedIndices(new Set());
    setBulkPickerOpen(false);
    onAutoSave?.(next);
  };

  return (
    <Card className="w-full min-w-0">
      {/* Unified Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-5 border-b border-border">
        <div className="flex items-start gap-3 min-w-0">
          {HeaderIcon && (
            <div className="w-10 h-10 rounded-xl border border-border bg-surface-2 text-cyan grid place-items-center shrink-0">
              <HeaderIcon size={18} />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-bold text-text-primary">{title}</h2>
              {visibilityToggle}
            </div>
            {subtitle && (
              <p className="text-xs text-text-muted mt-1 leading-relaxed">{subtitle}</p>
            )}
          </div>
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          className="shrink-0"
          leftIcon={<Save size={14} />}
          loading={saving}
          onClick={onSave}
        >
          {saveLabel}
        </Button>
      </div>

      {/* Country Simulator & Live Preview Toolbar (Option 1) */}
      <div className="mb-5 rounded-2xl border border-border bg-surface-2/60 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
            <MapPin size={14} className="text-cyan" />
            <span>Preview as Country:</span>
          </span>

          {/* Searchable Country Simulator Picker */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setCountryDropdownOpen((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                previewCountry
                  ? "border-cyan/50 bg-cyan/12 text-cyan"
                  : "border-border bg-surface text-text-primary hover:border-cyan/40"
              }`}
            >
              {previewCountry ? (
                <>
                  <CountryFlag country={previewCountry} size="sm" />
                  <span>{previewCountry.name}</span>
                </>
              ) : (
                <>
                  <Globe size={13} className="text-text-muted" />
                  <span>All Countries (Master View)</span>
                </>
              )}
              <ChevronDown
                size={13}
                className={`transition-transform ${countryDropdownOpen ? "rotate-180" : ""}`}
              />
            </button>

            {countryDropdownOpen && (
              <div className="absolute left-0 top-full mt-2 z-50 w-72 rounded-2xl border border-border bg-surface shadow-2xl p-2.5 space-y-2">
                <div className="relative">
                  <Search
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted"
                  />
                  <input
                    type="text"
                    value={countrySearch}
                    onChange={(e) => setCountrySearch(e.target.value)}
                    placeholder="Search country..."
                    autoFocus
                    className="w-full rounded-xl border border-border bg-surface-2 pl-8 pr-7 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-cyan/20 focus:border-cyan/60"
                  />
                  {countrySearch && (
                    <button
                      type="button"
                      onClick={() => setCountrySearch("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                <div className="max-h-60 overflow-y-auto space-y-1 pr-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewCountryId("");
                      setCountryDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs text-left transition-colors cursor-pointer ${
                      !previewCountryId
                        ? "bg-cyan/15 text-cyan font-semibold"
                        : "text-text-primary hover:bg-surface-2"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Globe size={13} />
                      <span>All Countries (Master View)</span>
                    </span>
                    {!previewCountryId && <Check size={12} />}
                  </button>

                  {filteredDropdownCountries.map((c) => {
                    const active = c.id === previewCountryId;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setPreviewCountryId(c.id);
                          setCountryDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                          active
                            ? "bg-cyan/15 text-cyan font-semibold"
                            : "text-text-primary hover:bg-surface-2"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <CountryFlag country={c} size="sm" />
                          <span className="truncate">{c.name}</span>
                        </span>
                        {active && <Check size={12} className="shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {previewCountry && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500">
                Showing {visibleItemsForPreview.length} of {items.length} for {previewCountry.name}
              </span>
              <button
                type="button"
                onClick={() => setPreviewCountryId("")}
                className="text-[11px] font-medium text-text-muted hover:text-text-primary underline cursor-pointer"
              >
                Reset
              </button>
            </div>
          )}
        </div>

        {renderPreview && (
          <button
            type="button"
            onClick={() => setShowLivePreview((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer self-start lg:self-auto ${
              showLivePreview
                ? "border-cyan/50 bg-cyan/12 text-cyan"
                : "border-border bg-surface text-text-secondary hover:text-text-primary"
            }`}
          >
            {showLivePreview ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>{showLivePreview ? "Live Website Preview: On" : "Show Live Preview"}</span>
          </button>
        )}
      </div>

      {/* Main Split Layout: Editor Left + Sticky Live Website Preview Right */}
      <div
        className={`grid grid-cols-1 gap-6 items-start ${
          showLivePreview && renderPreview ? "xl:grid-cols-12" : ""
        }`}
      >
        <div
          className={`min-w-0 space-y-5 ${
            showLivePreview && renderPreview ? "xl:col-span-7" : ""
          }`}
        >
          {/* Section Header Fields */}
          {renderHeaderFields && renderHeaderFields()}

          {/* Repeatable List Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3 flex-wrap">
              {items.length > 0 && (
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-border accent-cyan cursor-pointer"
                  />
                  <span className="text-xs font-medium text-text-secondary">
                    {selectedIndices.size > 0 ? `${selectedIndices.size} selected` : "Select all"}
                  </span>
                </label>
              )}
              <div className="flex items-center gap-2">
                <div className="h-4 w-1 rounded-full bg-cyan" />
                <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                  {listTitle} ({items.length})
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {items.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  leftIcon={<ChevronsUpDown size={13} />}
                  onClick={toggleExpandAll}
                >
                  {allExpanded ? "Collapse All" : "Expand All"}
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<Plus size={14} />}
                onClick={handleAddItem}
              >
                {addLabel}
              </Button>
            </div>
          </div>

          {/* Contextual Bulk Action Bar (Option 3) */}
          {selectedIndices.size > 0 && (
            <div className="rounded-2xl border border-cyan/40 bg-cyan/[0.07] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-xs font-bold text-cyan">
                  {selectedIndices.size} {selectedIndices.size === 1 ? "item" : "items"} selected
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<Globe size={13} />}
                    onClick={handleBulkSetAllCountries}
                  >
                    Set All Countries
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    leftIcon={<MapPin size={13} />}
                    onClick={handleOpenBulkPicker}
                  >
                    {bulkPickerOpen ? "Hide Country Picker" : "Assign Specific Countries"}
                  </Button>
                  <button
                    type="button"
                    onClick={handleBulkDelete}
                    className="inline-flex items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/20 transition-colors cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Delete</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIndices(new Set());
                      setBulkPickerOpen(false);
                    }}
                    className="text-xs font-medium text-text-muted hover:text-text-primary px-1.5 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>

              {bulkPickerOpen && (
                <CountrySelectionPanel
                  countryList={countryList}
                  selectedIds={bulkCountryDraft}
                  onChangeSelectedIds={setBulkCountryDraft}
                  maxHeightClass="max-h-48"
                  extraFooter={
                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/70">
                      <span className="text-[11px] text-text-muted">
                        Will update{" "}
                        <strong className="text-text-primary">{selectedIndices.size}</strong>{" "}
                        selected {selectedIndices.size === 1 ? "item" : "items"} to{" "}
                        <strong className="text-cyan">{bulkCountryDraft.length}</strong>{" "}
                        {bulkCountryDraft.length === 1 ? "country" : "countries"}.
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setBulkPickerOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          loading={saving}
                          disabled={bulkCountryDraft.length === 0 || saving}
                          onClick={handleApplyBulkSpecificCountries}
                        >
                          Apply &amp; Save ({selectedIndices.size})
                        </Button>
                      </div>
                    </div>
                  }
                />
              )}
            </div>
          )}

          {/* Collapsible Item Cards */}
          <div className="space-y-3 w-full max-w-none">
            {items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-surface-2/30 py-8 text-center space-y-2">
                <p className="text-xs text-text-muted">No items added yet.</p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<Plus size={14} />}
                  onClick={handleAddItem}
                >
                  {addLabel}
                </Button>
              </div>
            ) : (
              items.map((item, idx) => {
                const isExpanded = expandedIndices.has(idx);
                const isSelected = selectedIndices.has(idx);
                const scope = getCountryScopeSummary(item, activeCountryIds);
                const showsInSimulated = previewCountry
                  ? doesItemShowInCountry(item, previewCountry.id, activeCountryIds)
                  : true;
                const summaryTitle = String(getItemTitle?.(item) ?? "").trim();
                const summarySub = String(getItemSubtitle?.(item) ?? "").trim();

                return (
                  <div
                    key={`${itemBadgeLabel}-${idx}`}
                    className={`rounded-2xl border transition-colors ${
                      isSelected
                        ? "border-cyan/60 bg-cyan/[0.04]"
                        : previewCountry && !showsInSimulated
                        ? "border-border/60 bg-surface-2/20 opacity-65 hover:opacity-95"
                        : "border-border bg-surface-2/35"
                    }`}
                  >
                    {/* Compact 1-Line Summary Header Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(idx)}
                          aria-label={`Select ${itemBadgeLabel} ${idx + 1}`}
                          className="h-4 w-4 rounded border-border accent-cyan cursor-pointer shrink-0"
                        />

                        <button
                          type="button"
                          onClick={() => toggleExpand(idx)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group"
                        >
                          <span className="inline-flex h-5 px-2 items-center justify-center rounded-md bg-cyan/15 text-cyan text-[11px] font-bold shrink-0">
                            {itemBadgeLabel} {idx + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-xs font-semibold truncate group-hover:text-cyan transition-colors ${
                                summaryTitle ? "text-text-primary" : "text-text-muted italic"
                              }`}
                            >
                              {summaryTitle || `Untitled ${itemBadgeLabel.toLowerCase()}`}
                            </p>
                            {!isExpanded && summarySub && (
                              <p className="text-[11px] text-text-muted truncate">{summarySub}</p>
                            )}
                          </div>
                        </button>
                      </div>

                      {/* Badges + Reorder / Duplicate / Remove / Expand */}
                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                        {previewCountry && (
                          showsInSimulated ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                              <Check size={10} />
                              <span>Visible in {previewCountry.name}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleEnableInPreviewCountry(idx)}
                              className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold text-amber-400 hover:bg-emerald-500/15 hover:text-emerald-400 hover:border-emerald-500/35 transition-colors cursor-pointer"
                              title={`Click to show this ${itemBadgeLabel.toLowerCase()} in ${previewCountry.name}`}
                            >
                              <Plus size={10} />
                              <span>Show in {previewCountry.name}</span>
                            </button>
                          )
                        )}

                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${scope.tone}`}
                          title="Countries where this item is visible"
                        >
                          {scope.isAllMode ? <Globe size={10} /> : <MapPin size={10} />}
                          <span>{scope.label}</span>
                        </span>

                        <div className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveItem(idx, -1)}
                            className={`p-1 rounded transition-colors ${
                              idx === 0
                                ? "opacity-30 cursor-not-allowed text-text-muted"
                                : "text-text-secondary hover:text-cyan hover:bg-cyan/10 cursor-pointer"
                            }`}
                            title="Move Up"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === items.length - 1}
                            onClick={() => handleMoveItem(idx, 1)}
                            className={`p-1 rounded transition-colors ${
                              idx === items.length - 1
                                ? "opacity-30 cursor-not-allowed text-text-muted"
                                : "text-text-secondary hover:text-cyan hover:bg-cyan/10 cursor-pointer"
                            }`}
                            title="Move Down"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateItem(idx)}
                            className="p-1 rounded text-text-secondary hover:text-cyan hover:bg-cyan/10 transition-colors cursor-pointer"
                            title="Duplicate Item"
                          >
                            <Copy size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="p-1 rounded text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                            title="Remove Item"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleExpand(idx)}
                          className="p-1.5 rounded-lg border border-border bg-surface text-text-secondary hover:text-cyan hover:border-cyan/40 transition-colors cursor-pointer"
                          title={isExpanded ? "Collapse" : "Expand to edit"}
                        >
                          <ChevronDown
                            size={13}
                            className={`transition-transform ${isExpanded ? "rotate-180 text-cyan" : ""}`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Expanded Form + Country Visibility Picker */}
                    {isExpanded && (
                      <div className="px-4 pb-4 pt-3 border-t border-border/60 space-y-3.5">
                        {renderItemFields(item, idx, (updater) => patchItem(idx, updater))}
                        <CountryVisibilitySelector
                          item={item}
                          activeCountries={activeCountries}
                          itemLabel={itemTargetLabel}
                          onChange={(nextItem) => patchItem(idx, () => nextItem)}
                        />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Sticky Live Website Preview Column (Option 1) */}
        {showLivePreview && renderPreview && (
          <div className="xl:col-span-5 xl:sticky xl:top-4 rounded-2xl border border-border bg-surface-2/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
              <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2 min-w-0">
                <Eye size={15} className="text-cyan shrink-0" />
                <span className="truncate">Live Website Preview</span>
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted shrink-0">
                {previewCountry ? (
                  <>
                    <CountryFlag country={previewCountry} size="sm" />
                    <span className="text-cyan font-semibold">{previewCountry.name}</span>
                  </>
                ) : (
                  <span>All Countries</span>
                )}
              </span>
            </div>

            {renderPreview({ previewCountry, visibleItems: visibleItemsForPreview })}
          </div>
        )}
      </div>
    </Card>
  );
};

export default DestinationSectionEditor;
