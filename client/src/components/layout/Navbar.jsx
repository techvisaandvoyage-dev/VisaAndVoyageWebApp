import { Suspense, useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { User, LayoutDashboard, LogOut, Menu, X, BookOpen, Search, ChevronRight, BadgeCheck, ArrowLeft } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useUIStore } from "../../store/uiStore";
import { getAdminAppUrl } from "../../utils/adminAppUrl";
import { useLogoConfig } from "../../hooks/useSiteLogo";
import { useCountries } from "../../hooks/useCountries";
import { useDestinationSuggestions } from "../../hooks/useDestinationSuggestions";
import { getCountryRouteId } from "../../utils/countryRouting";
import { getFileUrl } from "../../utils/fileUrl";
import { fetchAndCacheConfig, readConfigCache, subscribeConfigCache } from "../../utils/configCache";
import { lazyWithRetry } from "../../utils/lazyWithRetry";
const NotificationBell = lazyWithRetry(() => import("./NotificationBell"));
const SearchResultsDropdown = lazyWithRetry(() => import("../search/SearchResultsDropdown"));
import brandLogo from "../../assets/visa-voyage-logo.webp";

const AuthPageModal = lazyWithRetry(() => import("../auth/AuthPageModal"));

const Navbar = ({ centerContent = null }) => {
  const navigate = useNavigate();
  const location = useLocation();

  // ── Zustand Store Fixes (Performance Optimized) ──────────
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const logout = useAuthStore((state) => state.logout);

  const mobileMenuOpen = useUIStore((state) => state.mobileMenuOpen);
  const toggleMobileMenu = useUIStore((state) => state.toggleMobileMenu);
  const closeMobileMenu = useUIStore((state) => state.closeMobileMenu);
  const searchQuery = useUIStore((state) => state.searchQuery);
  const setSearchQuery = useUIStore((state) => state.setSearchQuery);
  const clearSearchQuery = useUIStore((state) => state.clearSearchQuery);

  const [scrolled, setScrolled] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [mobileHeaderSearchOpen, setMobileHeaderSearchOpen] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);
  const [navbarSearchPlaceholder, setNavbarSearchPlaceholder] = useState(() => {
    const cached = readConfigCache("destination-content", null);
    return String(cached?.navbarSearchPlaceholder || "").trim() || "Search country";
  });
  const dropdownRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const searchContainerRef = useRef(null);
  const centerSearchContainerRef = useRef(null);
  const mobileStickySearchRef = useRef(null);
  const mobileStickyInputRef = useRef(null);
  const { navbarLogo, navbarLogoHeight, navbarLogoOffsetX } = useLogoConfig();
  const { countries = [], trendingCountries = [] } = useCountries();

  const {
    rankedCountries: matchingCountries,
    geocodeLoading,
    suggestionRows,
    recentCountries,
    popularCountries,
    recordRecentCountry,
    clearRecentSearches,
  } = useDestinationSuggestions({
    query: searchQuery,
    countries,
    trendingCountries,
    enabled: showSearchDropdown || mobileHeaderSearchOpen,
    maxCountryMatches: 8,
    maxTotalRows: 12,
  });

  useEffect(() => {
    setActiveSuggestionIdx(-1);
  }, [searchQuery, showSearchDropdown]);

  const handleSelectCountry = (country) => {
    const routeId = getCountryRouteId(country);
    if (!routeId) return;
    recordRecentCountry(country);
    setShowSearchDropdown(false);
    setMobileHeaderSearchOpen(false);
    clearSearchQuery();
    closeMobileMenu();
    navigate(`/destination/${encodeURIComponent(routeId)}`);
  };

  const handleSelectSuggestionRow = (row) => {
    if (!row?.country) return;
    handleSelectCountry(row.country);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      const inCompact = searchContainerRef.current && searchContainerRef.current.contains(event.target);
      const inCenter = centerSearchContainerRef.current && centerSearchContainerRef.current.contains(event.target);
      const inMobileSticky = mobileStickySearchRef.current && mobileStickySearchRef.current.contains(event.target);
      if (!inCompact && !inCenter && !inMobileSticky) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  // ── Detect scroll to toggle navbar style ─────────────────
  useEffect(() => {
    const heroSbx = document.querySelector("#hero .sbx");
    if (!heroSbx) {
      const onScroll = () => setScrolled(window.scrollY > 40);
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => window.removeEventListener("scroll", onScroll);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setScrolled(!entries[0].isIntersecting);
      },
      { threshold: 0, rootMargin: "-64px 0px 0px 0px" }
    );
    observer.observe(heroSbx);
    return () => observer.disconnect();
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setProfileDropdownOpen(false);
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target)) {
        closeMobileMenu();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [closeMobileMenu]);

  useEffect(() => {
    const applyNavbarSearchText = (cfg) => {
      if (typeof cfg?.navbarSearchPlaceholder === "string" && cfg.navbarSearchPlaceholder.trim()) {
        setNavbarSearchPlaceholder(cfg.navbarSearchPlaceholder.trim());
      }
    };
    const unsubscribe = subscribeConfigCache("destination-content", applyNavbarSearchText);
    fetchAndCacheConfig(
      "destination-content",
      "/config/destination-content",
      (d) => (d?.success && d?.config ? d.config : null)
    ).then(applyNavbarSearchText);
    return unsubscribe;
  }, []);

  useEffect(() => {
    setShowSearchDropdown(false);
    setMobileHeaderSearchOpen(false);
    closeMobileMenu();
  }, [location.pathname, closeMobileMenu]);

  useEffect(() => {
    if (location.pathname === "/" && !scrolled) {
      setMobileHeaderSearchOpen(false);
    }
  }, [location.pathname, scrolled]);

  useEffect(() => {
    if (mobileHeaderSearchOpen) {
      window.setTimeout(() => mobileStickyInputRef.current?.focus(), 40);
    }
  }, [mobileHeaderSearchOpen]);

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  const isLanding = location.pathname === "/";
  const isTransientPage =
    location.pathname === "/login" ||
    location.pathname === "/register" ||
    location.pathname.startsWith("/apply") ||
    location.pathname.endsWith("/summary");

  const handleDashboardOpen = () => {
    if (user?.role === "admin") {
      window.location.href = getAdminAppUrl("/");
    } else {
      navigate("/dashboard", { replace: isTransientPage });
    }
  };

  const handleProfileIconClick = () => {
    if (isAuthenticated) {
      setProfileDropdownOpen((prev) => !prev);
    } else {
      closeMobileMenu();
      setAuthModalOpen(true);
    }
  };

  const handleLogoClick = (event) => {
    event.preventDefault();
    closeMobileMenu();
    clearSearchQuery();
    setShowSearchDropdown(false);

    if (location.pathname === "/") {
      window.dispatchEvent(new CustomEvent("vb:reset-home-search"));
      window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
      return;
    }

    navigate("/", {
      replace: isTransientPage,
      state: { resetSearch: true },
    });
  };

  const handleNavbarSearchKeyDown = (e) => {
    if (e.key === "Escape") {
      setShowSearchDropdown(false);
      setMobileHeaderSearchOpen(false);
      return;
    }
    if (!showSearchDropdown || suggestionRows.length === 0) return;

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
      if (targetRow) handleSelectSuggestionRow(targetRow);
    }
  };

  const handleNavbarShowAllResults = () => {
    const term = searchQuery.trim();
    setShowSearchDropdown(false);
    setMobileHeaderSearchOpen(false);
    if (!term) return;
    if (location.pathname !== "/") {
      navigate(`/?q=${encodeURIComponent(term)}`);
    } else {
      window.dispatchEvent(new CustomEvent("vb:submit-search", { detail: term }));
    }
  };

  const handleNavbarSearchSubmit = (e) => {
    e.preventDefault();
    const term = searchQuery.trim();
    if (!term) return;

    if (activeSuggestionIdx >= 0 && suggestionRows[activeSuggestionIdx]) {
      handleSelectSuggestionRow(suggestionRows[activeSuggestionIdx]);
      return;
    }

    if (location.pathname === "/") {
      setShowSearchDropdown(false);
      setMobileHeaderSearchOpen(false);
      window.dispatchEvent(new CustomEvent("vb:submit-search", { detail: term }));
      return;
    }

    if (matchingCountries.length > 0) {
      handleSelectCountry(matchingCountries[0]);
      return;
    }

    setShowSearchDropdown(false);
    setMobileHeaderSearchOpen(false);
    navigate(`/?q=${encodeURIComponent(term)}`);
  };

  const renderCountryDropdown = (placement = "compact") => {
    if (!showSearchDropdown) return null;

    let positionClasses = "";
    if (placement === "compact") {
      positionClasses = "right-0 w-80 sm:w-96";
    } else if (placement === "center") {
      positionClasses = "left-0 right-0 w-full";
    } else if (placement === "mobile") {
      positionClasses = "left-0 right-0 w-full";
    }

    return (
      <Suspense fallback={null}>
        <SearchResultsDropdown
          query={searchQuery}
          suggestionRows={suggestionRows}
          totalCountryMatches={matchingCountries.length}
          recentCountries={recentCountries}
          popularCountries={popularCountries}
          geocodeLoading={geocodeLoading}
          activeIndex={activeSuggestionIdx}
          onSelectRow={handleSelectSuggestionRow}
          onSelectCountry={handleSelectCountry}
          onShowAllResults={matchingCountries.length > 1 ? handleNavbarShowAllResults : undefined}
          onClearRecent={clearRecentSearches}
          onClearSearch={() => {
            clearSearchQuery();
            if (placement === "mobile") {
              mobileStickyInputRef.current?.focus();
            }
          }}
          className={positionClasses}
          maxHeightClass={placement === "mobile" ? "max-h-[calc(100vh-110px)]" : "max-h-[min(65vh,420px)]"}
        />
      </Suspense>
    );
  };

  const renderAccountMenuContent = ({ includeBlog = false, onClose }) => {
    if (!isAuthenticated) {
      return (
        <div className="space-y-1.5 p-2.5">
          {includeBlog && (
            <Link
              to="/blog"
              replace={isTransientPage}
              onClick={onClose}
              className={`group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-bold transition-all active:translate-y-[1px] active:shadow-[inset_1px_2px_5px_rgba(45,43,34,0.18)] ${
                location.pathname.startsWith("/blog")
                  ? "bg-[#dfd2bc] text-[#4e632d] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.16)]"
                  : "text-[#2D2B22] hover:bg-[#dfd2bc]/75 hover:shadow-[2px_3px_8px_rgba(45,43,34,0.1)]"
              }`}
              role="menuitem"
            >
              <span
                className={`nv-dd-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors shadow-[inset_1px_2px_4px_rgba(45,43,34,0.15)] ${
                  location.pathname.startsWith("/blog")
                    ? "is-colored bg-[#607938] text-white"
                    : "bg-[#dfd2bc] text-[#607938] group-hover:bg-[#607938] group-hover:text-white"
                }`}
              >
                <BookOpen size={15} />
              </span>
              <span className="flex-1">Blog</span>
              <ChevronRight
                size={14}
                className="text-[#6E6A59] opacity-60 transition-all group-hover:translate-x-0.5 group-hover:text-[#607938] group-hover:opacity-100"
              />
            </Link>
          )}
          <div className={includeBlog ? "my-1 border-t border-[#2D2B22]/10 pt-2" : ""}>
            <button
              type="button"
              onClick={() => {
                onClose?.();
                setAuthModalOpen(true);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#607938] px-4 py-2.5 text-sm font-bold text-white shadow-[2px_3px_8px_rgba(45,43,34,0.2)] transition-all hover:brightness-95 active:translate-y-[1px]"
            >
              <User size={16} />
              <span>Sign In</span>
            </button>
          </div>
        </div>
      );
    }

    return (
      <>
        <div className="flex items-center gap-3 border-b border-[#2D2B22]/12 bg-[#e8d7bc]/70 px-4 py-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#EEDFC7] bg-[#dfd2bc] text-[#607938] shadow-[inset_1px_2px_5px_rgba(45,43,34,0.18),2px_3px_6px_rgba(45,43,34,0.14)]">
            {user?.profileImage ? (
              <img
                src={getFileUrl(user.profileImage)}
                alt={user?.name || "Profile"}
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-sm font-extrabold uppercase text-[#607938]">
                {(user?.name || "U").trim().charAt(0)}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-extrabold text-[#2D2B22]">
                {user?.name || "User"}
              </p>
              <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#607938] text-white">
                <BadgeCheck size={10} />
              </span>
            </div>
            {user?.email && (
              <p className="mt-0.5 truncate text-xs font-medium text-[#6E6A59]">
                {user.email}
              </p>
            )}
            {!user?.email && user?.phone && (
              <p className="mt-0.5 truncate text-xs font-medium text-[#6E6A59]">
                {user.phone}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5 p-2.5">
          <button
            type="button"
            onClick={() => {
              onClose?.();
              navigate("/dashboard/profile", {
                replace: isTransientPage,
                state:
                  location.pathname !== "/dashboard/profile"
                    ? { from: `${location.pathname}${location.search || ""}` }
                    : undefined,
              });
            }}
            className={`group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-bold transition-all active:translate-y-[1px] active:shadow-[inset_1px_2px_5px_rgba(45,43,34,0.18)] ${
              location.pathname === "/dashboard/profile"
                ? "bg-[#dfd2bc] text-[#4e632d] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.16)]"
                : "text-[#2D2B22] hover:bg-[#dfd2bc]/75 hover:shadow-[2px_3px_8px_rgba(45,43,34,0.1)]"
            }`}
            role="menuitem"
          >
            <span
              className={`nv-dd-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors shadow-[inset_1px_2px_4px_rgba(45,43,34,0.15)] ${
                location.pathname === "/dashboard/profile"
                  ? "is-colored bg-[#607938] text-white"
                  : "bg-[#dfd2bc] text-[#607938] group-hover:bg-[#607938] group-hover:text-white"
              }`}
            >
              <User size={15} />
            </span>
            <span className="flex-1">Profile</span>
            <ChevronRight
              size={14}
              className="text-[#6E6A59] opacity-60 transition-all group-hover:translate-x-0.5 group-hover:text-[#607938] group-hover:opacity-100"
            />
          </button>

          <button
            type="button"
            onClick={() => {
              onClose?.();
              handleDashboardOpen();
            }}
            className={`group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-bold transition-all active:translate-y-[1px] active:shadow-[inset_1px_2px_5px_rgba(45,43,34,0.18)] ${
              location.pathname === "/dashboard"
                ? "bg-[#dfd2bc] text-[#4e632d] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.16)]"
                : "text-[#2D2B22] hover:bg-[#dfd2bc]/75 hover:shadow-[2px_3px_8px_rgba(45,43,34,0.1)]"
            }`}
            role="menuitem"
          >
            <span
              className={`nv-dd-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors shadow-[inset_1px_2px_4px_rgba(45,43,34,0.15)] ${
                location.pathname === "/dashboard"
                  ? "is-colored bg-[#607938] text-white"
                  : "bg-[#dfd2bc] text-[#607938] group-hover:bg-[#607938] group-hover:text-white"
              }`}
            >
              <LayoutDashboard size={15} />
            </span>
            <span className="flex-1">Dashboard</span>
            <ChevronRight
              size={14}
              className="text-[#6E6A59] opacity-60 transition-all group-hover:translate-x-0.5 group-hover:text-[#607938] group-hover:opacity-100"
            />
          </button>

          {includeBlog && (
            <Link
              to="/blog"
              replace={isTransientPage}
              onClick={onClose}
              className={`group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-bold transition-all active:translate-y-[1px] active:shadow-[inset_1px_2px_5px_rgba(45,43,34,0.18)] ${
                location.pathname.startsWith("/blog")
                  ? "bg-[#dfd2bc] text-[#4e632d] shadow-[inset_1px_2px_4px_rgba(45,43,34,0.16)]"
                  : "text-[#2D2B22] hover:bg-[#dfd2bc]/75 hover:shadow-[2px_3px_8px_rgba(45,43,34,0.1)]"
              }`}
              role="menuitem"
            >
              <span
                className={`nv-dd-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors shadow-[inset_1px_2px_4px_rgba(45,43,34,0.15)] ${
                  location.pathname.startsWith("/blog")
                    ? "is-colored bg-[#607938] text-white"
                    : "bg-[#dfd2bc] text-[#607938] group-hover:bg-[#607938] group-hover:text-white"
                }`}
              >
                <BookOpen size={15} />
              </span>
              <span className="flex-1">Blog</span>
              <ChevronRight
                size={14}
                className="text-[#6E6A59] opacity-60 transition-all group-hover:translate-x-0.5 group-hover:text-[#607938] group-hover:opacity-100"
              />
            </Link>
          )}

          <div className="my-1 border-t border-[#2D2B22]/10 pt-1.5">
            <button
              type="button"
              onClick={() => {
                onClose?.();
                handleLogout();
              }}
              className="group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-bold text-[#9a3b2a] transition-all hover:bg-[#9a3b2a]/10 active:translate-y-[1px]"
              role="menuitem"
            >
              <span className="nv-dd-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#9a3b2a]/12 text-[#9a3b2a] shadow-[inset_1px_2px_4px_rgba(154,59,42,0.12)] transition-colors group-hover:bg-[#9a3b2a] group-hover:text-white">
                <LogOut size={15} />
              </span>
              <span className="flex-1">Sign Out</span>
            </button>
          </div>
        </div>
      </>
    );
  };

  return (
    <>
      <header className={`nh ${scrolled ? "sc" : ""}`}>
        <nav
          className="nv w"
          style={
            navbarLogoOffsetX
              ? {
                  paddingLeft: `max(12px, calc(clamp(36px, 5.5vw, 84px) + ${navbarLogoOffsetX}px))`,
                  paddingRight: `max(12px, calc(clamp(36px, 5.5vw, 84px) + ${navbarLogoOffsetX}px))`,
                }
              : undefined
          }
        >
          {/* ── Mobile Integrated Search Bar (replaces header row when search icon tapped) ── */}
          {mobileHeaderSearchOpen && (!isLanding || scrolled) && (
            <div className="flex md:hidden items-center gap-2 w-full relative" ref={mobileStickySearchRef}>
              <button
                type="button"
                onClick={() => {
                  setMobileHeaderSearchOpen(false);
                  setShowSearchDropdown(false);
                }}
                className="ib shrink-0"
                aria-label="Close search"
              >
                <ArrowLeft size={19} />
              </button>
              <form
                onSubmit={handleNavbarSearchSubmit}
                className="sbx flex-1 min-w-0"
                role="search"
                autoComplete="off"
              >
                <input
                  ref={mobileStickyInputRef}
                  type="search"
                  placeholder={navbarSearchPlaceholder}
                  aria-label={navbarSearchPlaceholder}
                  value={searchQuery}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck="false"
                  data-lpignore="true"
                  data-form-type="other"
                  onFocus={() => setShowSearchDropdown(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowSearchDropdown(true);
                  }}
                  onKeyDown={handleNavbarSearchKeyDown}
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      clearSearchQuery();
                      setShowSearchDropdown(true);
                      mobileStickyInputRef.current?.focus();
                    }}
                    className="sbx-clear"
                    aria-label="Clear search"
                  >
                    <X size={16} />
                  </button>
                ) : null}
                <button type="submit" className="b rb sm" aria-label="Search">
                  <Search size={17} />
                </button>
              </form>
              {renderCountryDropdown("mobile")}
            </div>
          )}

          {/* ── Logo (hidden on mobile while inline search is open) ── */}
          <Link
            to="/"
            replace
            onClick={handleLogoClick}
            className={`${mobileHeaderSearchOpen && (!isLanding || scrolled) ? "hidden md:flex" : "flex"} items-center shrink-0`}
            aria-label="VISAANDVOYAGE Home"
          >
            <img
              src={navbarLogo}
              width={168}
              height={navbarLogoHeight}
              onError={(e) => {
                if (e.currentTarget.src !== brandLogo) e.currentTarget.src = brandLogo;
              }}
              alt="Visa &amp; Voyage"
              className="w-auto max-w-[180px] sm:max-w-[240px] md:max-w-[280px] object-contain object-left transition-transform"
              style={{
                height: `${navbarLogoHeight}px`,
              }}
              loading="eager"
              decoding="async"
              fetchPriority="high"
            />
          </Link>

          {/* ── Center search box (ONLY on homepage, fades in on scroll, synced with hero search) ── */}
          {isLanding && (
            <div className="ns relative" ref={centerSearchContainerRef}>
              <form
                onSubmit={handleNavbarSearchSubmit}
                className="sbx"
                role="search"
                autoComplete="off"
              >
                <input
                  name="countrySearch"
                  type="search"
                  placeholder={navbarSearchPlaceholder}
                  aria-label={navbarSearchPlaceholder}
                  value={searchQuery}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck="false"
                  data-lpignore="true"
                  data-form-type="other"
                  onFocus={() => setShowSearchDropdown(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowSearchDropdown(true);
                  }}
                  onKeyDown={handleNavbarSearchKeyDown}
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      clearSearchQuery();
                      setShowSearchDropdown(false);
                    }}
                    className="sbx-clear"
                    aria-label="Clear search"
                  >
                    <X size={16} />
                  </button>
                ) : null}
                <button type="submit" className="b rb sm" aria-label="Search">
                  <Search size={18} />
                </button>
              </form>
              {renderCountryDropdown("center")}
            </div>
          )}

          {/* ── Optional center slot for page-specific navigation (e.g. Country Details tabs) ── */}
          {!isLanding && centerContent && (
            <div className="nv-center">
              {centerContent}
            </div>
          )}

          {/* ── Right side: Blog + Notifications + Account ── */}
          <div className={`nr ${mobileHeaderSearchOpen && (!isLanding || scrolled) ? "hidden md:flex" : ""}`}>
            {!isLanding && (
              <div className="relative hidden sm:block" ref={searchContainerRef}>
                <form
                  onSubmit={handleNavbarSearchSubmit}
                  className="sbx sbx-compact"
                  role="search"
                  autoComplete="off"
                >
                  <input
                    name="countrySearch"
                    type="search"
                    placeholder={navbarSearchPlaceholder}
                    aria-label={navbarSearchPlaceholder}
                    value={searchQuery}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck="false"
                    data-lpignore="true"
                    data-form-type="other"
                    onFocus={() => setShowSearchDropdown(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setShowSearchDropdown(true);
                    }}
                    onKeyDown={handleNavbarSearchKeyDown}
                  />
                  {searchQuery ? (
                    <button
                      type="button"
                      onClick={() => {
                        clearSearchQuery();
                        setShowSearchDropdown(false);
                      }}
                      className="sbx-clear"
                      aria-label="Clear search"
                    >
                      <X size={14} />
                    </button>
                  ) : null}
                  <button type="submit" className="b rb sm" aria-label="Search">
                    <Search size={15} />
                  </button>
                </form>
                {renderCountryDropdown("compact")}
              </div>
            )}

            <div className="hidden md:flex items-center gap-3">
              <Link
                to="/blog"
                replace={isTransientPage}
                className="nv-blog-btn"
                aria-label="Blog"
              >
                <BookOpen size={17} />
                <span>Blog</span>
              </Link>

              {isAuthenticated ? (
                <div className="flex items-center gap-3">
                  <Suspense fallback={null}>
                    <NotificationBell />
                  </Suspense>

                  <div className="relative" ref={dropdownRef}>
                    <button
                      id="user-dashboard-btn"
                      onClick={handleProfileIconClick}
                      className="ib"
                      aria-label="Open account menu"
                      aria-haspopup="menu"
                    >
                      <User size={19} />
                    </button>

                    <div
                      className={`absolute right-0 top-full z-50 w-72 max-w-[calc(100vw-24px)] origin-top-right overflow-hidden rounded-[22px] border border-[#2D2B22]/15 bg-[#EEDFC7] text-[#2D2B22] shadow-[0_22px_54px_rgba(45,43,34,0.3),0_4px_12px_rgba(45,43,34,0.14)] transition-all duration-150 ${
                        profileDropdownOpen
                          ? "visible translate-y-3 scale-100 opacity-100"
                          : "pointer-events-none invisible translate-y-2 scale-95 opacity-0"
                      }`}
                      role="menu"
                    >
                      {renderAccountMenuContent({
                        includeBlog: false,
                        onClose: () => setProfileDropdownOpen(false),
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    closeMobileMenu();
                    setAuthModalOpen(true);
                  }}
                  className="nv-login-btn"
                  aria-label="Log in"
                >
                  Log in
                </button>
              )}
            </div>

            {/* Mobile right actions: [Search on scroll] [Notification Bell] [Hamburger Menu] */}
            <div className="flex md:hidden items-center gap-2">
              {(!isLanding || scrolled) && (
                <button
                  type="button"
                  id="mobile-scroll-search-btn"
                  onClick={() => {
                    closeMobileMenu();
                    setMobileHeaderSearchOpen(true);
                    setShowSearchDropdown(true);
                  }}
                  className="ib"
                  aria-label="Search destinations"
                  aria-expanded={mobileHeaderSearchOpen}
                >
                  <Search size={19} />
                </button>
              )}

              {isAuthenticated && (
                <Suspense fallback={null}>
                  <NotificationBell
                    onOpen={() => {
                      closeMobileMenu();
                      setMobileHeaderSearchOpen(false);
                    }}
                  />
                </Suspense>
              )}

              <div className="relative" ref={mobileMenuRef}>
                <button
                  id="mobile-menu-btn"
                  onClick={() => {
                    setMobileHeaderSearchOpen(false);
                    toggleMobileMenu();
                  }}
                  className="ib"
                  aria-label={isAuthenticated ? "Toggle mobile menu" : "Account & menu"}
                  aria-expanded={mobileMenuOpen}
                >
                  {mobileMenuOpen ? <X size={20} /> : <User size={19} />}
                </button>

                <div
                  className={`absolute right-0 top-full z-50 w-72 max-w-[calc(100vw-24px)] origin-top-right overflow-hidden rounded-[22px] border border-[#2D2B22]/15 bg-[#EEDFC7] text-[#2D2B22] shadow-[0_22px_54px_rgba(45,43,34,0.3),0_4px_12px_rgba(45,43,34,0.14)] transition-all duration-150 ${
                    mobileMenuOpen
                      ? "visible translate-y-3 scale-100 opacity-100"
                      : "pointer-events-none invisible translate-y-2 scale-95 opacity-0"
                  }`}
                  role="menu"
                >
                  {renderAccountMenuContent({
                    includeBlog: true,
                    onClose: closeMobileMenu,
                  })}
                </div>
              </div>
            </div>
          </div>
        </nav>

      </header>

      {mobileHeaderSearchOpen && (!isLanding || scrolled) && (
        <div
          className="fixed inset-0 top-[60px] z-30 bg-black/25 backdrop-blur-[1px] md:hidden"
          onClick={() => {
            setMobileHeaderSearchOpen(false);
            setShowSearchDropdown(false);
          }}
          aria-hidden="true"
        />
      )}

      <Suspense fallback={null}>
        <AuthPageModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      </Suspense>
    </>
  );
};

export default Navbar;
