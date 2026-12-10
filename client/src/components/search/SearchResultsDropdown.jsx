import { ChevronRight, Clock, Loader2, MapPin, RotateCcw, SearchX, Sparkles } from "lucide-react";
import CountryFlagBadge from "../ui/CountryFlagBadge";
import { getCountryTotalFeeEstimate } from "../../utils/countrySearch";
import { getCountryRouteId } from "../../utils/countryRouting";

const formatProcessingLabel = (days) => {
  const v = String(days ?? "").trim();
  if (!v) return "";
  return /^\d+(\s*-\s*\d+)?$/.test(v) ? `${v} days` : v;
};

const HighlightedText = ({ text, query }) => {
  const label = String(text || "");
  const q = String(query || "").trim();
  if (!q) return <>{label}</>;
  const lower = label.toLowerCase();
  const idx = lower.indexOf(q.toLowerCase());
  if (idx === -1) return <>{label}</>;

  const before = label.slice(0, idx);
  const match = label.slice(idx, idx + q.length);
  const after = label.slice(idx + q.length);

  return (
    <>
      {before}
      <mark className="bg-[#607938]/20 text-[#2D2B22] rounded px-0.5 font-extrabold">
        {match}
      </mark>
      {after}
    </>
  );
};

const SearchResultsDropdown = ({
  query = "",
  suggestionRows = [],
  totalCountryMatches = 0,
  recentCountries = [],
  popularCountries = [],
  geocodeLoading = false,
  activeIndex = -1,
  onSelectRow,
  onSelectCountry,
  onShowAllResults,
  onClearRecent,
  onClearSearch,
  className = "",
  maxHeightClass = "max-h-[min(65vh,440px)]",
}) => {
  const trimmed = String(query || "").trim();

  if (!trimmed) {
    if (!recentCountries.length && !popularCountries.length) return null;

    return (
      <div
        className={`nv-search-dropdown ${className}`}
        role="listbox"
        aria-label="Destination suggestions"
      >
        <div className={`${maxHeightClass} overflow-y-auto overscroll-contain p-2.5 space-y-3`}>
          {recentCountries.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-2 pb-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#6E6A59]">
                  <Clock size={12} />
                  Recent Searches
                </span>
                {typeof onClearRecent === "function" && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={onClearRecent}
                    className="text-[11px] font-bold text-[#607938] hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 px-1">
                {recentCountries.map((country) => (
                  <button
                    key={`recent-${getCountryRouteId(country)}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onSelectCountry?.(country)}
                    className="inline-flex items-center gap-2 rounded-full border border-[#2D2B22]/12 bg-[#e8d7bc]/70 px-3 py-1.5 text-xs font-bold text-[#2D2B22] hover:bg-[#607938]/15 transition-colors"
                  >
                    <CountryFlagBadge country={country} sizeClass="h-4 w-4" decorative />
                    <span>{country.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {popularCountries.length > 0 && (
            <div>
              <div className="px-2 pb-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#6E6A59]">
                  <Sparkles size={12} className="text-[#607938]" />
                  Popular Destinations
                </span>
              </div>
              <div className="space-y-0.5">
                {popularCountries.map((country) => {
                  const fee = getCountryTotalFeeEstimate(country);
                  const daysLabel = formatProcessingLabel(country.processingDays);
                  const subtitle = [country.visaType || "Tourist Visa", daysLabel]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <button
                      key={`pop-${getCountryRouteId(country)}`}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onSelectCountry?.(country)}
                      className="nv-search-item"
                      role="option"
                    >
                      <CountryFlagBadge country={country} sizeClass="h-8 w-8" decorative />
                      <span className="nv-search-info">
                        <span className="nv-search-name">{country.name}</span>
                        <span className="nv-search-meta">{subtitle}</span>
                      </span>
                      {fee > 0 && (
                        <span className="text-xs font-extrabold text-[#556832] shrink-0">
                          ₹{fee.toLocaleString("en-IN")}
                        </span>
                      )}
                      <ChevronRight size={15} className="nv-search-arrow" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`nv-search-dropdown ${className}`}
      role="listbox"
      aria-label="Destination search results"
    >
      <div className={`${maxHeightClass} overflow-y-auto overscroll-contain p-1.5`}>
        {suggestionRows.length > 0 ? (
          <>
            <div className="flex items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.05em] text-[#6E6A59]">
              <span>
                {totalCountryMatches > 0
                  ? `${totalCountryMatches} destination${totalCountryMatches === 1 ? "" : "s"} found`
                  : "Matching destinations"}
              </span>
              {geocodeLoading && (
                <span className="inline-flex items-center gap-1 text-[#607938] normal-case font-semibold">
                  <Loader2 size={11} className="animate-spin" />
                  Finding cities...
                </span>
              )}
            </div>

            {suggestionRows.map((row, idx) => {
              const isActive = idx === activeIndex;
              const fee = getCountryTotalFeeEstimate(row.country);
              const daysLabel = formatProcessingLabel(row.country?.processingDays);

              const subtitle =
                row.kind === "country"
                  ? [row.country?.visaType || "Tourist Visa", daysLabel, row.hint]
                      .filter(Boolean)
                      .join(" · ")
                  : `City / Place in ${row.detailLabel}`;

              return (
                <button
                  key={row.key}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onSelectRow?.(row)}
                  className={`nv-search-item ${
                    isActive ? "bg-[#607938]/14 ring-1 ring-[#607938]/30" : ""
                  }`}
                  role="option"
                  aria-selected={isActive}
                >
                  <CountryFlagBadge country={row.country} sizeClass="h-9 w-9" decorative />
                  <span className="nv-search-info">
                    <span className="nv-search-name flex items-center gap-1.5">
                      {row.kind === "place" && (
                        <MapPin size={13} className="text-[#556832] shrink-0" />
                      )}
                      <span className="truncate">
                        <HighlightedText
                          text={row.kind === "country" ? row.country.name : row.primaryLabel}
                          query={trimmed}
                        />
                      </span>
                    </span>
                    <span className="nv-search-meta">{subtitle}</span>
                  </span>
                  {fee > 0 && (
                    <span className="text-xs font-extrabold text-[#556832] shrink-0">
                      ₹{fee.toLocaleString("en-IN")}
                    </span>
                  )}
                  <ChevronRight size={15} className="nv-search-arrow" aria-hidden="true" />
                </button>
              );
            })}
          </>
        ) : geocodeLoading ? (
          <div className="px-4 py-6 text-center flex items-center justify-center gap-2 text-xs font-semibold text-[#6E6A59]">
            <Loader2 size={15} className="animate-spin text-[#607938]" />
            <span>Searching destinations &amp; cities...</span>
          </div>
        ) : (
          <div className="nv-search-empty flex-row items-center justify-between gap-2.5 px-3.5 py-2.5 text-left">
            <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[#6E6A59]">
              <SearchX size={15} className="shrink-0 text-[#556832]" />
              <span className="truncate text-[#2D2B22]">
                No destinations found for &ldquo;{trimmed}&rdquo;
              </span>
            </div>
            {typeof onClearSearch === "function" && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={onClearSearch}
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-[#556832] transition hover:bg-[#607938]/12"
              >
                <RotateCcw size={11} />
                <span>Clear</span>
              </button>
            )}
          </div>
        )}
      </div>

      {typeof onShowAllResults === "function" && totalCountryMatches > 1 && (
        <div className="border-t border-[#2D2B22]/10 bg-[#e8d7bc]/60 px-3 py-2">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onShowAllResults}
            className="w-full flex items-center justify-between text-xs font-bold text-[#556832] hover:text-[#3e4e22] py-0.5"
          >
            <span>View all {totalCountryMatches} matching destinations</span>
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
};

export default SearchResultsDropdown;
