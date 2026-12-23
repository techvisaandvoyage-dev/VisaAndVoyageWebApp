// ============================================================
//  Landing Page
//  Sections:
//  1. Hero — search bar + animated background
//  2. Countries Grid — trending countries display
// ============================================================
import {
  useEffect,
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
import { normalizeCountryFromApi, useCountries } from "../hooks/useCountries";
import { useDestinationSuggestions } from "../hooks/useDestinationSuggestions";
import { api } from "../store/authStore";
import { fetchAndCacheConfig, readConfigCache, subscribeConfigCache } from "../utils/configCache";
import { useUIStore } from "../store/uiStore";
import { rankCountrySearchMatches } from "../utils/countrySearch";
import { getCountryRouteId } from "../utils/countryRouting";
import { lazyWithRetry } from "../utils/lazyWithRetry";
import popularCountriesSnapshot from "../data/popularCountriesSnapshot.json";

const INITIAL_COUNTRY_CARD_COUNT = 10;
const Footer = lazyWithRetry(() => import("../components/layout/Footer"));
const SearchResultsDropdown = lazyWithRetry(() => import("../components/search/SearchResultsDropdown"));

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

const loadInitialPopularCountries = () => {
  const cached = loadPopularCountriesCache();
  if (cached.length > 0) return cached;
  if (Array.isArray(popularCountriesSnapshot) && popularCountriesSnapshot.length > 0) {
    return popularCountriesSnapshot.map((country) => normalizeCountryFromApi(country)).filter(Boolean);
  }
  return [];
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
  const heroSearchContainerRef = useRef(null);
  const popularFetchStartedRef = useRef(false);
  const homeExitGuardRef = useRef(false);
  const { countries: allCountries, trendingCountries, display: countryDisplay, documentCatalog } = useCountries();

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
  const [popularCountryCards, setPopularCountryCards] = useState(loadInitialPopularCountries);
  const [popularCountriesLoading, setPopularCountriesLoading] = useState(false);
  const [visibleCount, setVisibleCount] = useState(INITIAL_COUNTRY_CARD_COUNT);
  const [showDeferredFooter, setShowDeferredFooter] = useState(false);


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
          (d) => (d?.success && d?.config ? d.config : null)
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
    const cancelDetailsPrefetch = scheduleAfterPaint(() => {
      import("./CountryDetails").catch(() => {});
      import("./BlogListingPage").catch(() => {});
    });
    return () => {
      alive = false;
      unsubscribe();
      cancelDetailsPrefetch?.();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    if (popularFetchStartedRef.current) return undefined;
    popularFetchStartedRef.current = true;

    const loadPopularCountries = async () => {
      if (popularCountryCards.length === 0) {
        setPopularCountriesLoading(true);
      }
      try {
        const { data } = await api.get("/countries/popular", {
          params: { limit: 250, cardOnly: "1" },
        });
        if (!alive) return;

        const normalized = Array.isArray(data?.countries)
          ? data.countries.map((country) => normalizeCountryFromApi(country)).filter(Boolean)
          : [];

        if (normalized.length > 0) {
          setPopularCountryCards(normalized);
          savePopularCountriesCache(data.countries);
        } else {
          const fallback = allCountries.length ? allCountries : trendingCountries;
          setPopularCountryCards(fallback);
        }
      } catch (err) {
        console.error("Failed to fetch popular countries:", err);
        if (!alive) return;
        const fallback = allCountries.length ? allCountries : trendingCountries;
        setPopularCountryCards(fallback);
      } finally {
        if (alive) setPopularCountriesLoading(false);
      }
    };

    let timerId = null;
    if (popularCountryCards.length > 0) {
      timerId = window.setTimeout(loadPopularCountries, 350);
    } else {
      loadPopularCountries();
    }

    return () => {
      alive = false;
      if (timerId) window.clearTimeout(timerId);
    };
  }, []);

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
    let baseList;
    const term = searchDestination.trim();
    if (!term) {
      if (allCountries.length > 0) {
        baseList = allCountries;
      } else if (popularCountryCards.length > 0) {
        baseList = popularCountryCards;
      } else if (popularCountriesLoading) {
        baseList = [];
      } else {
        baseList = trendingCountries;
      }
      baseList = [...baseList].sort((a, b) =>
        String(a?.name || "").localeCompare(String(b?.name || ""), undefined, {
          sensitivity: "base",
        })
      );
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

    return baseList;
  }, [searchDestination, popularCountryCards, trendingCountries, allCountries, rankedSearchCountries, geocodePlaces, popularCountriesLoading]);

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

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <Navbar />

      <section className="hero" id="hero">
        <div className="relative w-full">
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
              <Suspense fallback={null}>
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
              </Suspense>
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
