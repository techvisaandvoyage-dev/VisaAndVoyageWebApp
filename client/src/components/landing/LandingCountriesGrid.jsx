import { memo, useCallback } from "react";
import { RotateCcw, SearchX, Sparkles, X } from "lucide-react";
import DestinationCard from "../country/DestinationCard";
import CountryFlagBadge from "../ui/CountryFlagBadge";
import { getCountryRouteId } from "../../utils/countryRouting";

const LandingCountryCardItem = memo(function LandingCountryCardItem({
  country,
  index,
  countryCardRefs,
  display,
  documentCatalog,
  showVisaRequirements,
  onNavigateDestination,
}) {
  const routeId = getCountryRouteId(country);
  const setCardRef = useCallback(
    (el) => {
      countryCardRefs.current[routeId] = el;
    },
    [countryCardRefs, routeId]
  );
  const handleClick = useCallback(() => {
    onNavigateDestination(country);
  }, [country, onNavigateDestination]);

  return (
    <DestinationCard
      id={`country-card-${routeId}`}
      cardRef={setCardRef}
      country={country}
      index={index}
      display={display}
      documentCatalog={documentCatalog}
      showVisaRequirements={showVisaRequirements}
      showTotalFee
      onClick={handleClick}
    />
  );
});

const LandingCountriesGrid = memo(
  function LandingCountriesGrid({
    countryIdsKey,
    filteredCountries,
    countryCardRefs,
    display,
    documentCatalog,
    heading = "",
    loading = false,
    showVisaRequirements = true,
    onNavigateDestination,
    hasMore = false,
    onLoadMore,
    activeSearchQuery = "",
    totalMatchesCount,
    onClearSearch,
    popularDestinations = [],
  }) {
    const skeletonItems = Array.from({ length: 10 }, (_, index) => index);
    const showHeading = String(heading || "").trim().length > 0;
    const trimmedQuery = String(activeSearchQuery || "").trim();
    const displayCount =
      typeof totalMatchesCount === "number"
        ? totalMatchesCount
        : filteredCountries.length;
    const quickPickCountries = Array.isArray(popularDestinations)
      ? popularDestinations.slice(0, 6)
      : [];

    return (
      <div id="destinations" className="pb-10 sm:pb-16">
        {showHeading ? (
          <div className="w">
            <div className="mb-8 text-center">
              <h2 className="text-3xl font-extrabold text-[var(--ink)]">{heading}</h2>
            </div>
          </div>
        ) : null}

        {!loading && trimmedQuery && displayCount > 0 ? (
          <div className="w">
            <div className="mx-auto mb-7 flex max-w-[1304px] flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#2D2B22]/10 bg-[var(--bg)] px-4 py-2.5 shadow-[3px_3px_10px_rgba(148,138,123,0.3),-3px_-3px_10px_rgba(214,201,179,0.75)]">
              <p className="min-w-0 text-xs sm:text-sm font-medium text-[var(--mu)] break-words">
                Showing{" "}
                <span className="font-extrabold text-[var(--ink)]">{displayCount}</span>{" "}
                {displayCount === 1 ? "destination" : "destinations"} for{" "}
                <span className="font-bold text-[var(--ink)]">"{trimmedQuery}"</span>
              </p>
              {onClearSearch ? (
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#2D2B22]/12 bg-[#e4d3b8] px-3 py-1.5 text-xs font-bold text-[var(--ink)] transition hover:bg-[#dac6a5] active:scale-[0.98]"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Clear search</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {loading ? (
          <section className="grid w" id="grid">
            {skeletonItems.map((item) => (
              <div
                key={item}
                className="cc animate-pulse"
                style={{ background: "rgba(0,0,0,0.06)" }}
              >
                <div className="h-10 w-10 rounded-full bg-black/10" />
                <div className="space-y-3">
                  <div className="h-6 w-2/3 mx-auto rounded-full bg-black/10" />
                  <div className="cs" style={{ background: "rgba(0,0,0,0.08)" }}>
                    <div className="h-8 bg-black/10 rounded" />
                    <div className="h-8 bg-black/10 rounded" />
                    <div className="h-8 bg-black/10 rounded" />
                  </div>
                </div>
              </div>
            ))}
          </section>
        ) : filteredCountries.length === 0 ? (
          <div className="w">
            <div className="pt-1 pb-10 sm:py-8">
              <div className="mx-auto flex max-w-xl flex-col items-center rounded-[26px] border border-[#2D2B22]/10 bg-[var(--bg)] px-5 py-7 sm:px-9 sm:py-10 text-center shadow-[5px_5px_14px_rgba(148,138,123,0.4),-5px_-5px_14px_rgba(214,201,179,0.85)]">
              <div className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#607938]/20 bg-[#607938]/14 text-[#556832] shadow-[inset_1.5px_1.5px_4px_rgba(85,104,50,0.14),inset_-1.5px_-1.5px_4px_rgba(255,255,255,0.45)]">
                <SearchX className="h-6 w-6" strokeWidth={2} />
              </div>

              <span className="inline-flex items-center rounded-full bg-[#2D2B22]/[0.06] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--mu)]">
                0 matching destinations
              </span>

              <h3 className="mt-3 w-full max-w-md text-lg sm:text-xl font-extrabold text-[var(--ink)] break-words">
                {trimmedQuery
                  ? `No destinations found for "${trimmedQuery}"`
                  : "No destinations available right now"}
              </h3>

              <p className="mt-1.5 max-w-md text-xs sm:text-sm leading-relaxed text-[var(--mu)]">
                {trimmedQuery
                  ? "Check the spelling, or search by country name, ISO code (e.g. UAE, UK), or major city (e.g. Dubai, Paris)."
                  : "Please check back shortly or refresh the page."}
              </p>

              {trimmedQuery && onClearSearch ? (
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="mt-5 inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#607938] px-6 py-2.5 text-sm font-bold text-white shadow-[2px_3px_10px_rgba(45,43,34,0.22)] transition hover:bg-[#52682f] active:scale-[0.98]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Show all destinations</span>
                </button>
              ) : null}

              {quickPickCountries.length > 0 && onNavigateDestination ? (
                <div className="mt-6 w-full border-t border-[#2D2B22]/10 pt-5">
                  <div className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--mu)]">
                    <Sparkles className="h-3.5 w-3.5 text-[#607938]" />
                    <span>Popular destinations</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {quickPickCountries.map((country) => (
                      <button
                        key={`empty-pick-${getCountryRouteId(country)}`}
                        type="button"
                        onClick={() => onNavigateDestination(country)}
                        className="inline-flex items-center gap-2 rounded-full border border-[#2D2B22]/10 bg-[#e6d5b8]/85 px-3 py-1.5 text-xs font-bold text-[var(--ink)] shadow-[2px_2px_6px_rgba(148,138,123,0.25),-2px_-2px_6px_rgba(255,255,255,0.35)] transition hover:bg-[#607938]/15"
                      >
                        <CountryFlagBadge country={country} sizeClass="h-4 w-4" decorative />
                        <span>{country.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              </div>
            </div>
          </div>
        ) : (
          <section className="grid w" id="grid">
            {filteredCountries.map((country, i) => (
              <LandingCountryCardItem
                key={getCountryRouteId(country)}
                country={country}
                index={i}
                countryCardRefs={countryCardRefs}
                display={display}
                documentCatalog={documentCatalog}
                showVisaRequirements={showVisaRequirements}
                onNavigateDestination={onNavigateDestination}
              />
            ))}
          </section>
        )}

        {hasMore && !loading && (
          <div className="more">
            <button
              id="more"
              onClick={onLoadMore}
              className="b s"
            >
              Show More Destinations
            </button>
          </div>
        )}
      </div>
    );
  },
  (prev, next) =>
    prev.countryIdsKey === next.countryIdsKey &&
    prev.display === next.display &&
    prev.documentCatalog === next.documentCatalog &&
    prev.heading === next.heading &&
    prev.loading === next.loading &&
    prev.showVisaRequirements === next.showVisaRequirements &&
    prev.hasMore === next.hasMore &&
    prev.activeSearchQuery === next.activeSearchQuery &&
    prev.totalMatchesCount === next.totalMatchesCount &&
    (prev.popularDestinations?.length || 0) === (next.popularDestinations?.length || 0)
);

export default LandingCountriesGrid;
