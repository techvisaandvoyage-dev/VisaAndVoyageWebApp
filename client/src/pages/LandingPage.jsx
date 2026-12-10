// ============================================================
//  Landing Page
//  Sections:
//  1. Hero — search bar + animated background
//  2. Countries Grid — trending countries display
// ============================================================
import {
  useEffect,
  lazy,
  Suspense,
  useState,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Search, MapPin, CheckCircle, Clock, Globe, Users, CreditCard, Plane, HeartHandshake, Smile,
  ShieldCheck, FileText, Lock, Zap, X,
} from "lucide-react";

const AVAILABLE_ICONS = {
  Zap, ShieldCheck, FileText, Lock, CheckCircle, Clock,
  Globe, Users, CreditCard, MapPin, Plane, HeartHandshake, Smile, Search
};
import Navbar from "../components/layout/Navbar";
import LandingCountriesGrid from "../components/landing/LandingCountriesGrid";
import SearchResultsDropdown from "../components/search/SearchResultsDropdown";
import { normalizeCountryFromApi, useCountries } from "../hooks/useCountries";
import { useDestinationSuggestions } from "../hooks/useDestinationSuggestions";
import { api, useAuthStore } from "../store/authStore";
import { fetchAndCacheConfig, readConfigCache, subscribeConfigCache } from "../utils/configCache";
import { useUIStore } from "../store/uiStore";
import { rankCountrySearchMatches } from "../utils/countrySearch";
import { getCountryRouteId } from "../utils/countryRouting";

const INITIAL_COUNTRY_CARD_COUNT = 10;
const Footer = lazy(() => import("../components/layout/Footer"));

const scheduleAfterPaint = (callback) => {
  if (typeof window === "undefined") return undefined;
  const frame = window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(callback, { timeout: 1800 });
      } else {
        window.setTimeout(callback, 600);
      }
    });
  });
  return () => window.cancelAnimationFrame(frame);
};

const DEFAULT_HERO_HIGHLIGHTS = [
  {
    icon: Zap,
    title: "Fast Processing",
    body: "Quick application flow and updates",
  },
  {
    icon: ShieldCheck,
    title: "Trusted Guidance",
    body: "Accurate help for every step",
  },
  {
    icon: FileText,
    title: "All-in-One Platform",
    body: "Search, apply, track, and upload",
  },
  {
    icon: Lock,
    title: "Secure & Private",
    body: "Your documents stay protected",
  },
];

const HERO_HIGHLIGHTS_CACHE_KEY = "vv_landing_hero_highlights_v1";

const loadCachedHeroHighlights = () => {
  if (typeof window === "undefined") return DEFAULT_HERO_HIGHLIGHTS;
  try {
    const configHighlights = readConfigCache("destination-content", null)?.landingHeroHighlights;
    const raw = window.localStorage.getItem(HERO_HIGHLIGHTS_CACHE_KEY);
    const parsed = Array.isArray(configHighlights) && configHighlights.length
      ? configHighlights
      : raw
        ? JSON.parse(raw)
        : null;
    if (Array.isArray(parsed) && parsed.length) {
      return DEFAULT_HERO_HIGHLIGHTS.map((fallback, index) => {
        const item = parsed[index];
        if (!item) return fallback;
        const iconName = item.icon;
        return {
          ...fallback,
          icon: AVAILABLE_ICONS[iconName] || fallback.icon,
          title: String(item.title ?? "").trim() || fallback.title,
          body: String(item.body ?? "").trim() || fallback.body,
        };
      });
    }
  } catch {}
  return DEFAULT_HERO_HIGHLIGHTS;
};

// ── Animation variants ─────────────────────────────────────
const POPULAR_COUNTRIES_CACHE_KEY = "vb_popular_countries_home_v3";
const POPULAR_COUNTRIES_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const loadPopularCountriesCache = () => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(POPULAR_COUNTRIES_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!parsed?.savedAt || Date.now() - Number(parsed.savedAt) > POPULAR_COUNTRIES_CACHE_TTL_MS) {
      return [];
    }
    return Array.isArray(parsed.countries)
      ? parsed.countries.map((country) => normalizeCountryFromApi(country)).filter(Boolean)
      : [];
  } catch {
    return [];
  }
};

const savePopularCountriesCache = (countries) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      POPULAR_COUNTRIES_CACHE_KEY,
      JSON.stringify({
        countries,
        savedAt: Date.now(),
      })
    );
  } catch {
    /* ignore storage failures */
  }
};

const LandingPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const countryCardRefs = useRef({});
  const scrollToCountry = useCallback((countryId) => {
    const card = countryCardRefs.current[countryId];
    if (card?.scrollIntoView) {
      card.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    }
  }, []);
  const searchInputRef = useRef(null);
  const searchAnchorRef = useRef(null);
  const filterAnchorRef = useRef(null);
  const heroSearchContainerRef = useRef(null);
  const popularFetchStartedRef = useRef(false);
  const homeExitGuardRef = useRef(false);
  const { countries: allCountries, trendingCountries, display: countryDisplay, documentCatalog } = useCountries();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  // Global requirements for merging logic on cards
  const [globalRequirements, setGlobalRequirements] = useState(() => {
    const cached = readConfigCache("destination-content", null);
    return Array.isArray(cached?.visaRequirements) ? cached.visaRequirements : [];
  });
  const [showVisaRequirements, setShowVisaRequirements] = useState(() => {
    const cached = readConfigCache("destination-content", null);
    return cached?.showVisaRequirements !== undefined ? cached.showVisaRequirements : false;
  });
  const [heroHighlights, setHeroHighlights] = useState(() => loadCachedHeroHighlights());
  const [heroSearchPlaceholder, setHeroSearchPlaceholder] = useState(() => {
    const cached = readConfigCache("destination-content", null);
    return String(cached?.heroSearchPlaceholder || "").trim() || "Search country";
  });
  const [popularCountryCards, setPopularCountryCards] = useState(() => loadPopularCountriesCache());
  const [popularCountriesLoading, setPopularCountriesLoading] = useState(false);
  const [visibleCount, setVisibleCount] = useState(INITIAL_COUNTRY_CARD_COUNT);
  const [isSearchPinned, setIsSearchPinned] = useState(false);
  const [isFilterPinned, setIsFilterPinned] = useState(false);
  const [mobileSearchExpanded, setMobileSearchExpanded] = useState(false);
  const [showDeferredFooter, setShowDeferredFooter] = useState(false);

  // ── Filter state ──────────────────────────────────────────
  const [siteConfig, setSiteConfig] = useState(null);
  useEffect(() => {
    let alive = true;
    api.get("/config/site-state").then(({ data }) => {
      if (alive && data?.config) setSiteConfig(data.config);
    }).catch(console.error);
    return () => { alive = false; };
  }, []);

  const [openDropdown, setOpenDropdown] = useState(null);
  const [selectedVisaType, setSelectedVisaType] = useState("All Visa Types");
  const [selectedValidity, setSelectedValidity] = useState("Any Validity");
  const [selectedLengthOfStay, setSelectedLengthOfStay] = useState("Any Length of Stay");
  const [selectedEntryType, setSelectedEntryType] = useState("Any Entry Type");

  const visaTypes = useMemo(() => {
    const types = new Set(allCountries.map((c) => c.visaType).filter(Boolean));
    return ["All Visa Types", ...Array.from(types).sort()];
  }, [allCountries]);

  const validities = useMemo(() => {
    const vals = new Set(allCountries.map((c) => c.validity).filter(Boolean));
    return ["Any Validity", ...Array.from(vals).sort()];
  }, [allCountries]);

  const lengthsOfStay = useMemo(() => {
    const vals = new Set(allCountries.map((c) => c.lengthOfStay).filter(Boolean));
    return ["Any Length of Stay", ...Array.from(vals).sort()];
  }, [allCountries]);

  const entryTypes = useMemo(() => {
    const vals = new Set(allCountries.map((c) => c.entryType).filter(Boolean));
    return ["Any Entry Type", ...Array.from(vals).sort()];
  }, [allCountries]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest(".filter-dropdown-container")) setOpenDropdown(null);
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  const clearFilters = () => {
    setSelectedVisaType("All Visa Types");
    setSelectedValidity("Any Validity");
    setSelectedLengthOfStay("Any Length of Stay");
    setSelectedEntryType("Any Entry Type");
  };


  useEffect(() => {
    if (homeExitGuardRef.current) return undefined;
    homeExitGuardRef.current = true;

    const pushHomeGuardState = () => {
      window.history.pushState(
        { vbHomeExitGuard: true, time: Date.now() },
        "",
        window.location.href
      );
    };

    const handleHomeBackAttempt = () => {
      const shouldLeave = window.confirm("Do you want to close VISAANDVOYAGE?");

      if (!shouldLeave) {
        pushHomeGuardState();
        return;
      }

      window.removeEventListener("popstate", handleHomeBackAttempt);
      window.close();
    };

    pushHomeGuardState();
    window.addEventListener("popstate", handleHomeBackAttempt);

    return () => {
      window.removeEventListener("popstate", handleHomeBackAttempt);
      homeExitGuardRef.current = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const applyHeroConfig = (cfg) => {
      if (!alive || !cfg) return;
      if (typeof cfg.heroSearchPlaceholder === "string" && cfg.heroSearchPlaceholder.trim()) {
        setHeroSearchPlaceholder(cfg.heroSearchPlaceholder.trim());
      }
      if (Array.isArray(cfg.landingHeroHighlights) && cfg.landingHeroHighlights.length) {
        try {
          window.localStorage.setItem(
            HERO_HIGHLIGHTS_CACHE_KEY,
            JSON.stringify(cfg.landingHeroHighlights)
          );
        } catch {}
        setHeroHighlights(
          DEFAULT_HERO_HIGHLIGHTS.map((fallback, index) => {
            const iconName = cfg.landingHeroHighlights[index]?.icon;
            return {
              ...fallback,
              icon: AVAILABLE_ICONS[iconName] || fallback.icon,
              title: String(cfg.landingHeroHighlights[index]?.title ?? "").trim() || fallback.title,
              body: String(cfg.landingHeroHighlights[index]?.body ?? "").trim() || fallback.body,
            };
          })
        );
      }
    };
    const unsubscribe = subscribeConfigCache("destination-content", applyHeroConfig);
    const fetchDestinationContent = async () => {
      try {
        const cfg = await fetchAndCacheConfig(
          "destination-content",
          "/config/destination-content",
          (d) => (d?.success && d?.config ? d.config : null),
          true
        );
        if (alive && cfg) {
          applyHeroConfig(cfg);
          if (cfg.visaRequirements) setGlobalRequirements(cfg.visaRequirements);
          if (cfg.showVisaRequirements !== undefined) setShowVisaRequirements(cfg.showVisaRequirements);
        }
      } catch (err) {
        console.error("Failed to fetch global requirements:", err);
      }
    };
    fetchDestinationContent();
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    if (popularFetchStartedRef.current) return undefined;
    popularFetchStartedRef.current = true;

    const fallbackCountries = (source = []) => source;

    const cancelSchedule = scheduleAfterPaint(async () => {
      if (popularCountryCards.length === 0 && allCountries.length === 0 && trendingCountries.length === 0) {
        setPopularCountriesLoading(true);
      }
      try {
        const { data } = await api.get("/countries/popular", { params: { limit: 250, _ts: Date.now() } });
        if (!alive) return;

        const normalized = Array.isArray(data?.countries)
          ? data.countries.map((country) => normalizeCountryFromApi(country)).filter(Boolean)
          : [];

        if (normalized.length > 0) {
          setPopularCountryCards(normalized);
          savePopularCountriesCache(data.countries);
        } else {
          const fallback = fallbackCountries(allCountries.length ? allCountries : trendingCountries);
          setPopularCountryCards(fallback);
        }
      } catch (err) {
        console.error("Failed to fetch popular countries:", err);
        if (!alive) return;
        const fallback = fallbackCountries(allCountries.length ? allCountries : trendingCountries);
        setPopularCountryCards(fallback);
      } finally {
        if (alive) setPopularCountriesLoading(false);
      }
    });

    return () => {
      alive = false;
      cancelSchedule?.();
    };
  }, [allCountries, trendingCountries, popularCountryCards.length]);

  // Search bar state (synchronized globally with Navbar search via uiStore)
  const searchDestination = useUIStore((state) => state.searchQuery);
  const setSearchDestination = useUIStore((state) => state.setSearchQuery);
  const clearSearchQuery = useUIStore((state) => state.clearSearchQuery);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);

  const {
    rankedCountries: rankedSearchCountries,
    geocodePlaces,
    geocodeLoading,
    suggestionRows,
    recentCountries,
    popularCountries,
    recordRecentCountry,
    clearRecentSearches,
  } = useDestinationSuggestions({
    query: searchDestination,
    countries: allCountries,
    trendingCountries,
    enabled: Boolean(searchDestination.trim()) || isSearchFocused,
    maxCountryMatches: 10,
    maxTotalRows: 18,
  });

  const searchTerm = searchDestination.trim().toLowerCase();

  useEffect(() => {
    setActiveSuggestionIdx(-1);
  }, [searchDestination, isSearchFocused]);

  useEffect(() => {
    const handleOutsideHeroSearch = (event) => {
      if (heroSearchContainerRef.current && !heroSearchContainerRef.current.contains(event.target)) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideHeroSearch);
    document.addEventListener("touchstart", handleOutsideHeroSearch);
    return () => {
      document.removeEventListener("mousedown", handleOutsideHeroSearch);
      document.removeEventListener("touchstart", handleOutsideHeroSearch);
    };
  }, []);

  // Reset visible count when search changes
  useEffect(() => {
    setVisibleCount(INITIAL_COUNTRY_CARD_COUNT);
  }, [searchDestination]);

  // Sync URL ?q= parameter on initial load or navigation
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get("q");
    if (q) {
      setSearchDestination(q);
    }
  }, [location.search, setSearchDestination]);

  const scrollToResultsGrid = useCallback(() => {
    const el = document.getElementById("destinations") || document.getElementById("grid");
    if (el?.scrollIntoView) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  // Listen for search submissions triggered from Navbar
  useEffect(() => {
    const onNavbarSubmit = (e) => {
      const term = (e.detail || searchDestination).trim();
      if (!term) return;
      setIsSearchFocused(false);
      scrollToResultsGrid();
    };
    window.addEventListener("vb:submit-search", onNavbarSubmit);
    return () => window.removeEventListener("vb:submit-search", onNavbarSubmit);
  }, [searchDestination, scrollToResultsGrid]);

  useEffect(() => {
    const resetHomeSearch = () => {
      clearSearchQuery();
      setIsSearchFocused(false);
    };

    window.addEventListener("vb:reset-home-search", resetHomeSearch);
    return () => window.removeEventListener("vb:reset-home-search", resetHomeSearch);
  }, [clearSearchQuery]);

  useEffect(() => {
    if (!location.state?.resetSearch) return;
    clearSearchQuery();
    setIsSearchFocused(false);
    window.history.replaceState(
      { ...window.history.state, usr: { ...window.history.state?.usr, resetSearch: false } },
      "",
      window.location.href
    );
  }, [location.state, clearSearchQuery]);

  const filteredCountries = useMemo(() => {
    let baseList = [];
    const term = searchDestination.trim();
    if (!term) {
      if (popularCountryCards.length > 0) {
        const freshById = new Map(
          [...allCountries, ...trendingCountries].map((country) => [getCountryRouteId(country), country])
        );
        baseList = popularCountryCards.map((country) => {
          const fresh = freshById.get(getCountryRouteId(country));
          if (!fresh) return country;
          return {
            ...country,
            ...fresh,
            imageUrl: fresh.imageUrl || country.imageUrl || "",
          };
        });
      } else if (popularCountriesLoading) {
        baseList = [];
      } else {
        baseList = allCountries.length > 0 ? allCountries : trendingCountries;
      }
    } else {
      const local = rankedSearchCountries.length
        ? rankedSearchCountries
        : rankCountrySearchMatches(allCountries, term);
      const byId = new Map(local.map((c) => [getCountryRouteId(c), c]));
      for (const p of geocodePlaces) {
        const country = allCountries.find(
          (c) => c.id === p.countrySlug || c.slug === p.countrySlug || c.name === p.countryName
        );
        const routeId = getCountryRouteId(country);
        if (country && !byId.has(routeId)) byId.set(routeId, country);
      }
      baseList = Array.from(byId.values());
    }

    // Apply dropdown filters
    if (selectedVisaType !== "All Visa Types") baseList = baseList.filter((c) => c.visaType === selectedVisaType);
    if (selectedValidity !== "Any Validity") baseList = baseList.filter((c) => c.validity === selectedValidity);
    if (selectedLengthOfStay !== "Any Length of Stay") baseList = baseList.filter((c) => c.lengthOfStay === selectedLengthOfStay);
    if (selectedEntryType !== "Any Entry Type") baseList = baseList.filter((c) => c.entryType === selectedEntryType);
    
    return baseList;
  }, [searchDestination, popularCountryCards, trendingCountries, allCountries, rankedSearchCountries, geocodePlaces, selectedVisaType, selectedValidity, selectedLengthOfStay, selectedEntryType, popularCountriesLoading]);

  const shouldShowPopularCountriesLoading =
    !searchDestination.trim() &&
    popularCountriesLoading &&
    popularCountryCards.length === 0;

  /** Stable key so the memoized grid skips unrelated ticks but still updates when card images arrive. */
  const displayedCountries = useMemo(() => {
    return filteredCountries.slice(0, visibleCount);
  }, [filteredCountries, visibleCount]);

  const countryIdsKey = useMemo(
    () => displayedCountries.map((c) => `${getCountryRouteId(c)}:${c.imageUrl || ""}`).join("|"),
    [displayedCountries]
  );

  const handleNavigateDestination = useCallback(
    (country) => {
      if (!country) return;
      recordRecentCountry(country);
      navigate(`/destination/${encodeURIComponent(getCountryRouteId(country))}`);
    },
    [navigate, recordRecentCountry]
  );

  const handleSuggestionRowClick = (row) => {
    setIsSearchFocused(false);
    if (row?.country) {
      handleNavigateDestination(row.country);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (activeSuggestionIdx >= 0 && suggestionRows[activeSuggestionIdx]) {
      handleSuggestionRowClick(suggestionRows[activeSuggestionIdx]);
      return;
    }

    setIsSearchFocused(false);
    const term = searchDestination.trim();
    if (!term) return;

    if (filteredCountries.length === 1) {
      scrollToCountry(getCountryRouteId(filteredCountries[0]));
    } else {
      scrollToResultsGrid();
    }
  };

  const handleHeroKeyDown = (e) => {
    if (e.key === "Escape") {
      setIsSearchFocused(false);
      return;
    }
    if (!isSearchFocused || suggestionRows.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveSuggestionIdx((prev) => (prev + 1) % suggestionRows.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSuggestionIdx((prev) =>
        prev <= 0 ? suggestionRows.length - 1 : prev - 1
      );
    } else if (e.key === "Enter" && activeSuggestionIdx >= 0) {
      e.preventDefault();
      const targetRow = suggestionRows[activeSuggestionIdx];
      if (targetRow) handleSuggestionRowClick(targetRow);
    }
  };

  useEffect(() => {
    const handleGlobalTyping = (event) => {
      const input = searchInputRef.current;
      if (!input) return;

      const activeElement = document.activeElement;
      const tagName = activeElement?.tagName?.toLowerCase();
      const isTypingInFormField = (
        activeElement?.isContentEditable ||
        tagName === "input" ||
        tagName === "textarea" ||
        tagName === "select"
      );
      if (isTypingInFormField) return;

      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.length !== 1 && event.key !== "Backspace") return;

      event.preventDefault();
      input.focus();

      if (event.key === "Backspace") {
        setSearchDestination((prev) => prev.slice(0, -1));
        return;
      }

      setSearchDestination((prev) => `${prev}${event.key}`);
    };

    window.addEventListener("keydown", handleGlobalTyping);
    return () => window.removeEventListener("keydown", handleGlobalTyping);
  }, []);

  useEffect(() => {
    return scheduleAfterPaint(() => setShowDeferredFooter(true));
  }, []);

  useEffect(() => {
    let searchTriggerTop = 0;
    let filterTriggerTop = 0;
    let rafId = null;
    let resizeTimer = null;

    const measurePositions = () => {
      const searchAnchor = searchAnchorRef.current;
      const filterAnchor = filterAnchorRef.current;
      if (searchAnchor) searchTriggerTop = searchAnchor.getBoundingClientRect().top + window.scrollY;
      // Trigger when the bottom of the filter section goes past the bottom of the navbar (approx 72px)
      if (filterAnchor) filterTriggerTop = filterAnchor.getBoundingClientRect().bottom + window.scrollY - 72;
    };

    // rAF-throttled scroll: browser batches layout reads, no forced reflow per scroll px
    const handleScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (!searchTriggerTop || !filterTriggerTop) measurePositions();
        const searchPinned = window.scrollY >= searchTriggerTop;
        const filterPinned = window.scrollY >= filterTriggerTop;
        setIsSearchPinned(searchPinned);
        setIsFilterPinned(filterPinned);
        if (!searchPinned) setMobileSearchExpanded(false);
      });
    };

    // Debounced resize: only re-measure after user stops resizing (150ms)
    const handleResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(measurePositions, 150);
    };

    measurePositions();
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      clearTimeout(resizeTimer);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  const effectiveMobileSearchExpanded = mobileSearchExpanded || searchDestination.trim().length > 0;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <Navbar />

      <section className="hero" id="hero">
        <div ref={searchAnchorRef} className="relative w-full">
          <div ref={heroSearchContainerRef} className="relative w-full">
            <form
              onSubmit={handleSearch}
              autoComplete="off"
              className="sbx"
              role="search"
              aria-label="Search visa destinations"
            >
              <input
                ref={searchInputRef}
                type="search"
                autoComplete="off"
                placeholder={heroSearchPlaceholder}
                value={searchDestination}
                onChange={(e) => {
                  setSearchDestination(e.target.value);
                  setIsSearchFocused(true);
                }}
                onFocus={() => setIsSearchFocused(true)}
                onKeyDown={handleHeroKeyDown}
                aria-label={heroSearchPlaceholder}
                id="hero-destination-input"
              />
              {searchDestination ? (
                <button
                  type="button"
                  onClick={() => {
                    clearSearchQuery();
                    setIsSearchFocused(true);
                    searchInputRef.current?.focus();
                  }}
                  className="sbx-clear"
                  aria-label="Clear search"
                >
                  <X size={18} />
                </button>
              ) : null}
              <button
                type="submit"
                className="b rb"
                aria-label="Search destinations"
              >
                <Search size={22} />
              </button>
            </form>

            {isSearchFocused && (
              <SearchResultsDropdown
                query={searchDestination}
                suggestionRows={suggestionRows}
                totalCountryMatches={filteredCountries.length}
                recentCountries={recentCountries}
                popularCountries={popularCountries}
                geocodeLoading={geocodeLoading}
                activeIndex={activeSuggestionIdx}
                onSelectRow={handleSuggestionRowClick}
                onSelectCountry={(country) => {
                  setIsSearchFocused(false);
                  handleNavigateDestination(country);
                }}
                onShowAllResults={
                  filteredCountries.length > 1
                    ? () => {
                        setIsSearchFocused(false);
                        scrollToResultsGrid();
                      }
                    : undefined
                }
                onClearRecent={clearRecentSearches}
                onClearSearch={() => {
                  clearSearchQuery();
                  searchInputRef.current?.focus();
                }}
                className="left-0 right-0 w-full top-[calc(100%+10px)]"
                maxHeightClass="max-h-[min(60vh,420px)]"
              />
            )}
          </div>
        </div>
      </section>

      {/* Feature strip matching reference */}
      <section className="fw">
        <div className="feat cd">
          {heroHighlights.map(({ icon: Icon, title, body }, idx) => (
            <div key={title || idx}>
              <Icon size={24} strokeWidth={1.8} />
              <p>
                <b>{title}</b>
                <span>{body}</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Countries Grid */}
      <LandingCountriesGrid
        countryIdsKey={countryIdsKey}
        filteredCountries={displayedCountries}
        totalMatchesCount={filteredCountries.length}
        activeSearchQuery={searchDestination.trim()}
        onClearSearch={clearSearchQuery}
        popularDestinations={popularCountries.length ? popularCountries : popularCountryCards}
        countryCardRefs={countryCardRefs}
        display={countryDisplay}
        documentCatalog={documentCatalog}
        heading=""
        loading={shouldShowPopularCountriesLoading}
        globalRequirements={globalRequirements}
        showVisaRequirements={countryDisplay?.showRequiredDocuments !== false}
        onNavigateDestination={handleNavigateDestination}
        hasMore={visibleCount < filteredCountries.length}
        onLoadMore={() => setVisibleCount((v) => v + 10)}
      />

      {showDeferredFooter ? (
        <Suspense fallback={null}>
          <Footer />
        </Suspense>
      ) : null}
    </div>
  );
};

export default LandingPage;
