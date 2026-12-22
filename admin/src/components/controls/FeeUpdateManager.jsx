import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  ChevronDown,
  Edit3,
  RefreshCw,
  Check,
  X,
  Search,
  IndianRupee,
  Loader2,
} from "lucide-react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import { api, useAuthStore } from "../../store/authStore";
import { useUIStore } from "../../store/uiStore";
import { hasAdminPermission } from "../../utils/adminPermissions";
import SectionAuditStrip from "../admin/SectionAuditStrip";

const FALLBACK_CURRENCIES = [
  "AED", "AFN", "ALL", "AMD", "ANG", "AOA", "ARS", "AUD", "AWG", "AZN", "BAM", "BBD", "BDT", "BGN", "BHD", "BIF",
  "BMD", "BND", "BOB", "BRL", "BSD", "BTN", "BWP", "BYN", "BZD", "CAD", "CDF", "CHF", "CLP", "CNY", "COP", "CRC",
  "CUP", "CVE", "CZK", "DJF", "DKK", "DOP", "DZD", "EGP", "ERN", "ETB", "EUR", "FJD", "FKP", "FOK", "GBP", "GEL",
  "GGP", "GHS", "GIP", "GMD", "GNF", "GTQ", "GYD", "HKD", "HNL", "HRK", "HTG", "HUF", "IDR", "ILS", "IMP", "INR",
  "IQD", "IRR", "ISK", "JEP", "JMD", "JOD", "JPY", "KES", "KGS", "KHR", "KID", "KMF", "KRW", "KWD", "KYD", "KZT",
  "LAK", "LBP", "LKR", "LRD", "LSL", "LYD", "MAD", "MDL", "MGA", "MKD", "MMK", "MNT", "MOP", "MRU", "MUR", "MVR",
  "MWK", "MXN", "MYR", "MZN", "NAD", "NGN", "NIO", "NOK", "NPR", "NZD", "OMR", "PAB", "PEN", "PGK", "PHP", "PKR",
  "PLN", "PYG", "QAR", "RON", "RSD", "RUB", "RWF", "SAR", "SBD", "SCR", "SDG", "SEK", "SGD", "SHP", "SLE", "SLL",
  "SOS", "SRD", "SSP", "STN", "SYP", "SZL", "THB", "TJS", "TMT", "TND", "TOP", "TRY", "TTD", "TVD", "TWD", "TZS",
  "UAH", "UGX", "USD", "UYU", "UZS", "VES", "VND", "VUV", "WST", "XAF", "XCD", "XDR", "XOF", "XPF", "YER", "ZAR",
  "ZMW", "ZWL"
];

const INITIAL_BATCH_SIZE = 20;

const formatInr = (value) => {
  const amount = Number(value);
  return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString("en-IN")}`;
};

const formatFx = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "0";
  return amount.toFixed(4).replace(/\.?0+$/, "");
};

const getCurrencyLabel = (code) => {
  try {
    const name = new Intl.DisplayNames(["en"], { type: "currency" }).of(code);
    return `${code} — ${name}`;
  } catch {
    return code;
  }
};

const toDraft = (row) => ({
  countryId: row.countryId,
  currency: row.currency || "INR",
  amount: String(row.amount ?? ""),
  forexFeePercent: String(row.forexFeePercent ?? ""),
  exchangeRate: Number(row.exchangeRate || 1),
  finalGovernmentFeeInINR: Number(row.finalGovernmentFeeInINR || 0),
  serviceFeeBeforeGST: String(row.serviceFeeBeforeGST ?? ""),
  serviceFeeAfterGST: Number(row.serviceFeeAfterGST || 0),
  totalFeeInINR: Number(row.totalFeeInINR || 0),
});

const useFloatingPopover = (open, setOpen, triggerRef, minWidth = 260, maxHeight = 280) => {
  const [style, setStyle] = useState(null);

  const compute = useCallback(() => {
    if (!triggerRef.current) return null;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, minWidth), window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const dropUp = spaceBelow < maxHeight && spaceAbove > spaceBelow;

    return dropUp
      ? {
          position: "fixed",
          left,
          bottom: window.innerHeight - rect.top + 6,
          width,
          zIndex: 60,
        }
      : {
          position: "fixed",
          left,
          top: rect.bottom + 6,
          width,
          zIndex: 60,
        };
  }, [triggerRef, minWidth, maxHeight]);

  useEffect(() => {
    if (!open) {
      setStyle(null);
      return;
    }
    setStyle(compute());
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onMove = () => setStyle(compute());
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, setOpen, compute]);

  return style;
};

const CurrencyDropdown = ({
  value = "",
  currencies = [],
  onChange,
  placeholder = "Select currency",
  allowEmpty = false,
  emptyLabel = "Keep unchanged",
  buttonClassName = "",
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const triggerRef = useRef(null);
  const menuStyle = useFloatingPopover(open, setOpen, triggerRef, 270, 290);

  const filteredCurrencies = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return currencies;
    return currencies.filter((c) => getCurrencyLabel(c).toLowerCase().includes(q));
  }, [currencies, query]);

  return (
    <div ref={triggerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setQuery("");
          setOpen((prev) => !prev);
        }}
        className={`w-full inline-flex items-center justify-between gap-2 rounded-xl border bg-surface px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
          open
            ? "border-cyan ring-2 ring-cyan/20 text-text-primary"
            : "border-border hover:border-cyan/60 text-text-primary"
        } ${buttonClassName}`}
      >
        <span className={`truncate ${!value ? "text-text-muted font-medium" : ""}`}>
          {value || placeholder}
        </span>
        <ChevronDown
          size={13}
          className={`shrink-0 text-text-muted transition-transform ${
            open ? "rotate-180 text-cyan" : ""
          }`}
        />
      </button>

      {open && menuStyle && (
        <>
          <div className="fixed inset-0 z-50" onClick={() => setOpen(false)} />
          <div
            style={menuStyle}
            role="listbox"
            className="rounded-2xl border border-border bg-surface shadow-2xl p-2"
          >
            <div className="relative mb-2">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                type="text"
                autoFocus
                placeholder="Search currency (USD, EUR, INR...)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-2 pl-8 pr-7 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-cyan/60"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="max-h-52 overflow-y-auto space-y-0.5 pr-0.5">
              {allowEmpty && (
                <button
                  type="button"
                  onClick={() => {
                    onChange?.("");
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                    !value
                      ? "bg-cyan/15 text-cyan font-semibold"
                      : "text-text-muted hover:bg-surface-2 hover:text-text-primary"
                  }`}
                >
                  <span className="truncate">{emptyLabel}</span>
                  {!value && <Check size={13} className="shrink-0 text-cyan" />}
                </button>
              )}

              {filteredCurrencies.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-text-muted">
                  No currencies found
                </div>
              ) : (
                filteredCurrencies.map((code) => {
                  const selected = value === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        onChange?.(code);
                        setOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                        selected
                          ? "bg-cyan/15 text-cyan font-semibold"
                          : "text-text-primary hover:bg-surface-2"
                      }`}
                    >
                      <span className="truncate">{getCurrencyLabel(code)}</span>
                      {selected && <Check size={13} className="shrink-0 text-cyan" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

const numericInputClass =
  "w-full rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-text-primary text-right tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus:border-cyan focus:outline-none focus:ring-2 focus:ring-cyan/20";

const FeeUpdateManager = ({ isActive, showToast: propShowToast, onFeesUpdated }) => {
  const storeShowToast = useUIStore((state) => state.showToast);
  const showToast = propShowToast || storeShowToast || (() => {});
  const currentAdminUser = useAuthStore((state) => state.user);
  const canManageFees = hasAdminPermission(currentAdminUser, "fees.manage");
  const [rows, setRows] = useState([]);
  const [currencies, setCurrencies] = useState(FALLBACK_CURRENCIES);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(INITIAL_BATCH_SIZE);
  const loadMoreRef = useRef(null);
  const [editingRowId, setEditingRowId] = useState("");
  const [draft, setDraft] = useState(null);
  const [savingRowId, setSavingRowId] = useState("");
  const [convertingRowId, setConvertingRowId] = useState("");
  const convertSeqRef = useRef(0);

  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkValues, setBulkValues] = useState({});
  const [bulkEst, setBulkEst] = useState(null);

  const loadRows = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/admin/fee-manager");
      if (data?.success) {
        setRows(Array.isArray(data.rows) ? data.rows : []);
        setCurrencies(
          Array.isArray(data.currencies) && data.currencies.length
            ? data.currencies
            : FALLBACK_CURRENCIES
        );
      } else {
        showToast("Failed to load fee manager", "error");
      }
    } catch (error) {
      console.error("Failed to load fee manager rows:", error);
      showToast("Failed to load fee manager", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isActive) return;
    loadRows();
  }, [isActive]);

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) => String(row.countryName || "").toLowerCase().includes(term));
  }, [rows, search]);

  useEffect(() => {
    setVisibleCount(INITIAL_BATCH_SIZE);
  }, [search]);

  const visibleRows = useMemo(
    () => filteredRows.slice(0, visibleCount),
    [filteredRows, visibleCount]
  );

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || visibleRows.length >= filteredRows.length) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) =>
            Math.min(prev + INITIAL_BATCH_SIZE, filteredRows.length)
          );
        }
      },
      { rootMargin: "160px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleRows.length, filteredRows.length]);

  const allIds = useMemo(() => filteredRows.map((r) => r.countryId), [filteredRows]);
  const allSelected = selectedIds.length === allIds.length && allIds.length > 0;

  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => allIds.includes(id)));
  }, [allIds]);

  const handleBulkApply = async () => {
    if (selectedIds.length === 0) return;
    setLoading(true);
    try {
      const { data } = await api.put("/admin/fee-manager/bulk", {
        selectedCountries: selectedIds,
        bulkValues,
      });
      if (data?.success && data?.rows) {
        showToast(data.message || "Bulk update applied successfully", "success");
        setRows((prev) => {
          const map = new Map(data.rows.map((r) => [r.countryId, r]));
          return prev.map((r) => map.get(r.countryId) || r);
        });
        setSelectedIds([]);
        setBulkValues({});
        setBulkEst(null);
        await onFeesUpdated?.();
      } else {
        showToast(data?.message || "Failed to apply bulk update", "error");
      }
    } catch (error) {
      console.error("Bulk update error:", error);
      showToast("Failed to apply bulk update", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedIds.length === 0) {
      setBulkEst(null);
      return;
    }
    const sampleId = selectedIds[0];
    const sampleRow = rows.find((r) => r.countryId === sampleId);
    if (!sampleRow) return;

    const amount = Number(
      bulkValues.amount !== undefined && bulkValues.amount !== ""
        ? bulkValues.amount
        : sampleRow.amount
    );
    const forexFeePercent = Number(
      bulkValues.forexFeePercent !== undefined && bulkValues.forexFeePercent !== ""
        ? bulkValues.forexFeePercent
        : sampleRow.forexFeePercent
    );
    const serviceFeeBeforeGST = Number(
      bulkValues.serviceFeeBeforeGST !== undefined && bulkValues.serviceFeeBeforeGST !== ""
        ? bulkValues.serviceFeeBeforeGST
        : sampleRow.serviceFeeBeforeGST
    );
    const currency =
      bulkValues.currency !== undefined && bulkValues.currency !== ""
        ? bulkValues.currency
        : sampleRow.currency;

    if (
      !currency ||
      !Number.isFinite(amount) ||
      amount < 0 ||
      !Number.isFinite(forexFeePercent) ||
      forexFeePercent < 0 ||
      !Number.isFinite(serviceFeeBeforeGST) ||
      serviceFeeBeforeGST < 0
    ) {
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        const { data } = await api.post("/admin/fee-manager/convert", {
          countryId: sampleId,
          currency,
          amount,
          forexFeePercent,
          serviceFeeBeforeGST,
        });
        if (data?.success) {
          setBulkEst({
            countryName: sampleRow.countryName,
            serviceFeeAfterGST: data.serviceFeeAfterGST,
            totalFeeInINR: data.totalFeeInINR,
          });
        }
      } catch {
        // non-blocking preview calculation
      }
    }, 280);
    return () => window.clearTimeout(timer);
  }, [
    bulkValues.currency,
    bulkValues.amount,
    bulkValues.forexFeePercent,
    bulkValues.serviceFeeBeforeGST,
    selectedIds,
    rows,
  ]);

  useEffect(() => {
    if (!editingRowId || !draft) return undefined;

    const amount = Number(draft.amount);
    const forexFeePercent = Number(draft.forexFeePercent);
    const serviceFeeBeforeGST = Number(draft.serviceFeeBeforeGST);

    if (
      !draft.currency ||
      !Number.isFinite(amount) ||
      amount < 0 ||
      !Number.isFinite(forexFeePercent) ||
      forexFeePercent < 0 ||
      !Number.isFinite(serviceFeeBeforeGST) ||
      serviceFeeBeforeGST < 0
    ) {
      return undefined;
    }

    const seq = ++convertSeqRef.current;
    const timer = window.setTimeout(async () => {
      setConvertingRowId(editingRowId);
      try {
        const { data } = await api.post("/admin/fee-manager/convert", {
          countryId: editingRowId,
          currency: draft.currency,
          amount,
          forexFeePercent,
          serviceFeeBeforeGST,
        });
        if (seq !== convertSeqRef.current || !data?.success) return;
        setDraft((prev) => {
          if (!prev || prev.countryId !== editingRowId) return prev;
          return {
            ...prev,
            exchangeRate: Number(data.exchangeRate || 1),
            finalGovernmentFeeInINR: Number(data.finalGovernmentFeeInINR || 0),
            serviceFeeAfterGST: Number(data.serviceFeeAfterGST || 0),
            totalFeeInINR: Number(data.totalFeeInINR || 0),
          };
        });
      } catch (error) {
        if (seq !== convertSeqRef.current) return;
        console.error("Fee conversion failed:", error);
        showToast("Currency conversion failed. Please try again.", "error");
      } finally {
        if (seq === convertSeqRef.current) setConvertingRowId("");
      }
    }, 240);

    return () => window.clearTimeout(timer);
  }, [
    draft?.countryId,
    draft?.currency,
    draft?.amount,
    draft?.forexFeePercent,
    draft?.serviceFeeBeforeGST,
    editingRowId,
    showToast,
  ]);

  const handleEdit = (row) => {
    setEditingRowId(row.countryId);
    setDraft(toDraft(row));
  };

  const handleCancel = () => {
    setEditingRowId("");
    setDraft(null);
    setConvertingRowId("");
    convertSeqRef.current += 1;
  };

  const handleSave = async () => {
    if (!draft || !editingRowId) return;
    const amount = Number(draft.amount);
    const forexFeePercent = Number(draft.forexFeePercent);
    const serviceFeeBeforeGST = Number(draft.serviceFeeBeforeGST);

    if (
      !Number.isFinite(amount) ||
      amount < 0 ||
      !Number.isFinite(forexFeePercent) ||
      forexFeePercent < 0 ||
      !Number.isFinite(serviceFeeBeforeGST) ||
      serviceFeeBeforeGST < 0
    ) {
      showToast("Please enter valid non-negative fee values.", "error");
      return;
    }

    setSavingRowId(editingRowId);
    try {
      const { data } = await api.put(`/admin/fee-manager/${editingRowId}`, {
        currency: draft.currency,
        amount,
        forexFeePercent,
        serviceFeeBeforeGST,
      });
      if (!data?.success || !data?.row) {
        showToast("Failed to update fee", "error");
        return;
      }
      setRows((prev) => prev.map((row) => (row.countryId === editingRowId ? data.row : row)));
      showToast(`${data.row.countryName || "Fee"} updated successfully`, "success");
      handleCancel();
      await onFeesUpdated?.();
    } catch (error) {
      console.error("Failed to save fee manager row:", error);
      showToast("Failed to update fee", "error");
    } finally {
      setSavingRowId("");
    }
  };

  return (
    <div className="w-full min-w-0 max-w-none flex-1 space-y-4">
      {/* Header Card */}
      <Card className="w-full min-w-0">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-border">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl border border-border bg-surface-2 text-cyan grid place-items-center shrink-0">
                <IndianRupee size={18} />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-base font-bold text-text-primary">
                    Fee Update Manager
                  </h2>
                  <span className="inline-flex items-center rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                    {filteredRows.length} {filteredRows.length === 1 ? "country" : "countries"}
                  </span>
                  {!canManageFees && (
                    <span className="inline-flex items-center rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                      Read-Only View
                    </span>
                  )}
                  {canManageFees && selectedIds.length > 0 && (
                    <span className="inline-flex items-center rounded-full bg-cyan/15 border border-cyan/30 px-2.5 py-0.5 text-[11px] font-semibold text-cyan">
                      {selectedIds.length} selected for bulk update
                    </span>
                  )}
                </div>
                <p className="text-xs text-text-muted leading-relaxed">
                  {canManageFees ? (
                    <>
                      Click <span className="text-text-primary font-medium">Edit</span> on any country to update currency, government fee, forex markup, and service fee — live INR &amp; GST totals recalculate automatically.
                    </>
                  ) : (
                    "Inspect country currency, government fee, forex markup, service fee, GST, and total fee breakdown."
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {canManageFees && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setSelectedIds(allSelected ? [] : [...allIds])}
                >
                  {allSelected ? "Deselect All" : "Select All Filtered"}
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={<RefreshCw size={14} className={loading ? "animate-spin" : ""} />}
                onClick={loadRows}
                disabled={loading}
              >
                Refresh Rates
              </Button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setVisibleCount(INITIAL_BATCH_SIZE);
                }}
                placeholder="Search country by name..."
                className="w-full rounded-xl border border-border bg-surface-2/60 pl-9 pr-8 py-2 text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-cyan/20 focus:border-cyan/50"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setVisibleCount(INITIAL_BATCH_SIZE);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface-2/60 px-3 py-1.5 text-[11px] text-text-secondary">
              <span className="font-semibold text-text-primary">Formula:</span>
              <span>Govt Fee (INR)</span>
              <span className="text-text-muted">+</span>
              <span>Service Fee After GST</span>
              <span className="text-text-muted">=</span>
              <span className="font-bold text-cyan">Total Fee</span>
            </div>
          </div>
        </div>
      </Card>

      <SectionAuditStrip
        module="fees"
        title="Recent Fee & GST Changes"
        limit={6}
      />

      {/* Bulk Update Card */}
      {canManageFees && selectedIds.length > 0 && (
        <Card className="border-cyan/40 bg-surface">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-border/70">
              <div>
                <p className="text-sm font-bold text-text-primary">
                  Bulk Fee Update: <span className="text-cyan">{selectedIds.length}</span> Selected{" "}
                  {selectedIds.length === 1 ? "Country" : "Countries"}
                </p>
                <p className="text-xs text-text-muted">
                  Only fill the fields you want to overwrite across all checked countries.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedIds([]);
                  setBulkValues({});
                  setBulkEst(null);
                }}
                className="text-xs font-medium text-text-muted hover:text-red-400 transition-colors cursor-pointer self-start sm:self-auto"
              >
                Clear selection
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-text-secondary">Currency</span>
                <CurrencyDropdown
                  value={bulkValues.currency || ""}
                  currencies={currencies}
                  onChange={(currency) => setBulkValues((prev) => ({ ...prev, currency }))}
                  placeholder="Keep unchanged"
                  allowEmpty
                  emptyLabel="Keep unchanged"
                  buttonClassName="bg-surface-2"
                />
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-text-secondary">Govt Fee Amount</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Keep unchanged"
                  value={bulkValues.amount || ""}
                  onChange={(e) => setBulkValues((prev) => ({ ...prev, amount: e.target.value }))}
                  className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-xs text-text-primary placeholder:text-text-muted tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus:outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/20"
                />
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-text-secondary">Forex Fee %</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Keep unchanged"
                  value={bulkValues.forexFeePercent || ""}
                  onChange={(e) =>
                    setBulkValues((prev) => ({ ...prev, forexFeePercent: e.target.value }))
                  }
                  className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-xs text-text-primary placeholder:text-text-muted tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus:outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/20"
                />
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-text-secondary">
                  Service Fee (Before GST)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Keep unchanged"
                  value={bulkValues.serviceFeeBeforeGST || ""}
                  onChange={(e) =>
                    setBulkValues((prev) => ({ ...prev, serviceFeeBeforeGST: e.target.value }))
                  }
                  className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-xs text-text-primary placeholder:text-text-muted tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus:outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/20"
                />
              </div>

              {bulkEst ? (
                <div className="sm:col-span-2 rounded-xl border border-cyan/25 bg-cyan/8 px-3 py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted truncate">
                      Preview ({bulkEst.countryName})
                    </p>
                    <p className="text-xs text-text-secondary tabular-nums">
                      Svc After GST:{" "}
                      <span className="font-semibold text-text-primary">
                        {formatInr(bulkEst.serviceFeeAfterGST)}
                      </span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan">
                      Est. Total
                    </p>
                    <p className="text-sm font-bold text-cyan tabular-nums">
                      {formatInr(bulkEst.totalFeeInINR)}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="hidden lg:block lg:col-span-2" />
              )}
            </div>

            <div className="flex justify-end pt-1">
              <Button variant="primary" size="sm" onClick={handleBulkApply} loading={loading}>
                Apply Fee Update to {selectedIds.length} Selected
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Table Card */}
      <div className="w-full overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        <div className="hidden md:block w-full overflow-x-auto">
          <table className="w-full min-w-[1060px] text-sm border-collapse">
            <thead className="sticky top-0 z-10 bg-surface-2 border-b border-border">
              <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                {canManageFees && (
                  <>
                    <th className="py-3 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={() => setSelectedIds(allSelected ? [] : [...allIds])}
                        className="h-4 w-4 rounded border-border accent-cyan cursor-pointer"
                        title={allSelected ? "Deselect All" : "Select All"}
                      />
                    </th>
                    <th className="py-3 px-3 w-28">Action</th>
                  </>
                )}
                <th className="py-3 px-3 min-w-[170px]">Country</th>
                <th className="py-3 px-3 w-28">Currency</th>
                <th className="py-3 px-3 w-28 text-right">Govt Amount</th>
                <th className="py-3 px-3 w-24 text-right">Forex %</th>
                <th className="py-3 px-3 w-32 text-right">Govt Fee (INR)</th>
                <th className="py-3 px-3 w-32 text-right">Service Fee</th>
                <th className="py-3 px-3 w-28 text-right">After GST</th>
                <th className="py-3 px-3 w-32 text-right">Total Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center">
                    <div className="inline-flex flex-col items-center gap-2 text-text-muted">
                      <Loader2 className="w-6 h-6 text-cyan animate-spin" />
                      <span className="text-xs">Loading fee manager...</span>
                    </div>
                  </td>
                </tr>
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-xs text-text-muted">
                    No countries found matching "{search}".
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => {
                  const isEditing = editingRowId === row.countryId && draft;
                  const current = isEditing ? draft : row;
                  const isBusy =
                    savingRowId === row.countryId || convertingRowId === row.countryId;
                  const isSelected = selectedIds.includes(row.countryId);

                  return (
                    <tr
                      key={row.countryId}
                      className={`transition-colors ${
                        isEditing
                          ? "bg-cyan/[0.06]"
                          : isSelected
                          ? "bg-cyan/[0.03]"
                          : "hover:bg-surface-2/50"
                      }`}
                    >
                      {canManageFees && (
                        <>
                          <td className="py-3 px-3 align-middle text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() =>
                                setSelectedIds((prev) =>
                                  prev.includes(row.countryId)
                                    ? prev.filter((i) => i !== row.countryId)
                                    : [...prev, row.countryId]
                                )
                              }
                              className="h-4 w-4 rounded border-border accent-cyan cursor-pointer"
                            />
                          </td>

                          <td className="py-3 px-3 align-middle">
                            {isEditing ? (
                              <div className="flex items-center gap-1.5">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={handleSave}
                                  loading={savingRowId === row.countryId}
                                  disabled={Boolean(convertingRowId === row.countryId)}
                                  className="!px-2.5"
                                  title="Save changes"
                                >
                                  {!savingRowId && <Check size={14} />}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={handleCancel}
                                  disabled={isBusy}
                                  className="!px-2"
                                  title="Cancel editing"
                                >
                                  <X size={14} />
                                </Button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleEdit(row)}
                                disabled={Boolean(editingRowId && editingRowId !== row.countryId)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-2/70 px-2.5 py-1.5 text-xs font-semibold text-text-secondary hover:border-cyan/60 hover:text-cyan disabled:opacity-40 transition-colors cursor-pointer"
                              >
                                <Edit3 size={12} />
                                <span>Edit</span>
                              </button>
                            )}
                          </td>
                        </>
                      )}

                      <td className="py-3 px-3 align-middle">
                        <p className="text-sm font-semibold text-text-primary truncate max-w-[200px]">
                          {row.countryName}
                        </p>
                        {isEditing && (
                          <p className="text-[10px] text-cyan font-medium mt-0.5 tabular-nums">
                            {isBusy
                              ? "Recalculating live rate..."
                              : `1 ${current.currency} ≈ ₹${formatFx(current.exchangeRate)}`}
                          </p>
                        )}
                      </td>

                      <td className="py-3 px-3 align-middle">
                        {isEditing ? (
                          <CurrencyDropdown
                            value={current.currency}
                            currencies={currencies}
                            onChange={(currency) =>
                              setDraft((prev) => ({ ...prev, currency }))
                            }
                          />
                        ) : (
                          <span className="inline-flex items-center rounded-lg border border-border bg-surface-2 px-2 py-0.5 text-xs font-semibold text-text-secondary">
                            {row.currency}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 align-middle text-right">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={current.amount}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, amount: e.target.value }))
                            }
                            className={numericInputClass}
                          />
                        ) : (
                          <span className="font-medium text-text-primary tabular-nums">
                            {Number(row.amount || 0).toLocaleString("en-IN")}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 align-middle text-right">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={current.forexFeePercent}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, forexFeePercent: e.target.value }))
                            }
                            className={numericInputClass}
                          />
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-surface-2 px-2 py-0.5 text-xs font-medium text-text-secondary tabular-nums">
                            {Number(row.forexFeePercent || 0).toLocaleString("en-IN")}%
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 align-middle text-right">
                        <span className="font-semibold text-text-primary tabular-nums">
                          {formatInr(current.finalGovernmentFeeInINR)}
                        </span>
                      </td>

                      <td className="py-3 px-3 align-middle text-right">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={current.serviceFeeBeforeGST}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                serviceFeeBeforeGST: e.target.value,
                              }))
                            }
                            className={numericInputClass}
                          />
                        ) : (
                          <span className="font-medium text-text-primary tabular-nums">
                            {formatInr(current.serviceFeeBeforeGST)}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 align-middle text-right text-text-secondary tabular-nums">
                        {formatInr(current.serviceFeeAfterGST)}
                      </td>

                      <td className="py-3 px-3 align-middle text-right">
                        <span className="inline-flex items-center rounded-lg bg-cyan/12 border border-cyan/25 px-2.5 py-1 text-xs font-bold text-cyan tabular-nums">
                          {formatInr(current.totalFeeInINR)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="space-y-3 p-3 md:hidden">
          {loading && rows.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface-2 px-4 py-6 text-center text-text-muted text-xs">
              Loading fee manager...
            </div>
          ) : visibleRows.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface-2 px-4 py-6 text-center text-text-muted text-xs">
              No countries found.
            </div>
          ) : (
            visibleRows.map((row) => {
              const isEditing = editingRowId === row.countryId && draft;
              const current = isEditing ? draft : row;
              const isBusy =
                savingRowId === row.countryId || convertingRowId === row.countryId;

              return (
                <div
                  key={row.countryId}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    isEditing
                      ? "border-cyan bg-cyan/[0.04]"
                      : selectedIds.includes(row.countryId)
                      ? "border-cyan/50 bg-cyan/[0.02]"
                      : "border-border bg-surface-2/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      {canManageFees && (
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(row.countryId)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(row.countryId)
                                ? prev.filter((i) => i !== row.countryId)
                                : [...prev, row.countryId]
                            )
                          }
                          className="h-4 w-4 rounded border-border accent-cyan mt-1 shrink-0"
                        />
                      )}
                      <div>
                        <p className="font-bold text-text-primary">{row.countryName}</p>
                        <p className="text-xs text-text-muted mt-0.5">
                          {current.currency} · {Number(current.forexFeePercent || 0)}% forex
                        </p>
                      </div>
                    </div>
                    {canManageFees && (
                      isEditing ? (
                        <div className="flex gap-1.5">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={handleSave}
                            loading={savingRowId === row.countryId}
                            disabled={Boolean(convertingRowId === row.countryId)}
                            className="!px-2.5"
                          >
                            {!savingRowId && <Check size={14} />}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleCancel}
                            disabled={isBusy}
                            className="!px-2"
                          >
                            <X size={14} />
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleEdit(row)}
                          disabled={Boolean(editingRowId && editingRowId !== row.countryId)}
                          leftIcon={<Edit3 size={12} />}
                        >
                          Edit
                        </Button>
                      )
                    )}
                  </div>

                  {isEditing ? (
                    <div className="grid grid-cols-1 gap-2.5 pt-2 border-t border-border/60">
                      <div>
                        <span className="block text-[11px] font-semibold text-text-secondary mb-1">
                          Currency
                        </span>
                        <CurrencyDropdown
                          value={current.currency}
                          currencies={currencies}
                          onChange={(currency) =>
                            setDraft((prev) => ({ ...prev, currency }))
                          }
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <span className="block text-[11px] font-semibold text-text-secondary mb-1">
                            Govt Amount
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={current.amount}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, amount: e.target.value }))
                            }
                            className={numericInputClass}
                          />
                        </div>
                        <div>
                          <span className="block text-[11px] font-semibold text-text-secondary mb-1">
                            Forex Fee %
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={current.forexFeePercent}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                forexFeePercent: e.target.value,
                              }))
                            }
                            className={numericInputClass}
                          />
                        </div>
                      </div>
                      <div>
                        <span className="block text-[11px] font-semibold text-text-secondary mb-1">
                          Service Fee (Before GST)
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={current.serviceFeeBeforeGST}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              serviceFeeBeforeGST: e.target.value,
                            }))
                          }
                          className={numericInputClass}
                        />
                      </div>
                      <p className="text-[11px] text-cyan font-medium">
                        {isBusy
                          ? "Recalculating..."
                          : `1 ${current.currency} ≈ ₹${formatFx(current.exchangeRate)}`}
                      </p>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-3 gap-2 rounded-xl border border-border/70 bg-surface px-3 py-2 text-xs">
                    <div>
                      <p className="text-[10px] text-text-muted">Govt (INR)</p>
                      <p className="font-semibold text-text-primary tabular-nums">
                        {formatInr(current.finalGovernmentFeeInINR)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-text-muted">Svc After GST</p>
                      <p className="font-semibold text-text-primary tabular-nums">
                        {formatInr(current.serviceFeeAfterGST)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-cyan font-semibold">Total Fee</p>
                      <p className="font-bold text-cyan tabular-nums">
                        {formatInr(current.totalFeeInINR)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Infinite Scroll Status Footer */}
        <div
          ref={loadMoreRef}
          className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs sm:text-sm text-text-secondary bg-surface-2/40"
        >
          <p>
            Showing{" "}
            <span className="font-semibold text-text-primary">
              {visibleRows.length}
            </span>{" "}
            of <span className="font-semibold text-text-primary">{filteredRows.length}</span> countries
          </p>
          {visibleRows.length < filteredRows.length ? (
            <button
              type="button"
              onClick={() =>
                setVisibleCount((prev) =>
                  Math.min(prev + INITIAL_BATCH_SIZE, filteredRows.length)
                )
              }
              className="text-xs font-bold text-cyan hover:underline cursor-pointer"
            >
              Scroll down or click to load more ({filteredRows.length - visibleRows.length} remaining)
            </button>
          ) : filteredRows.length > 0 ? (
            <span className="text-[11px] font-medium text-text-muted">
              All countries loaded
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default FeeUpdateManager;
