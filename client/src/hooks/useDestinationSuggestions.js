import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../store/authStore";
import {
  clearRecentCountryIds,
  getCountrySearchHint,
  rankCountrySearchMatches,
  readRecentCountryIds,
  saveRecentCountryId,
} from "../utils/countrySearch";
import { getCountryRouteId } from "../utils/countryRouting";

const GEOCODE_DEBOUNCE_MS = 450;
const GEOCODE_MIN_CHARS = 3;

export function useDestinationSuggestions({
  query = "",
  countries = [],
  trendingCountries = [],
  enabled = true,
  maxCountryMatches = 10,
  maxTotalRows = 16,
}) {
  const [geocodePlaces, setGeocodePlaces] = useState([]);
  const [geocodeLoading, setGeocodeLoading] = useState(false);
  const [recentIds, setRecentIds] = useState(() => readRecentCountryIds());
  const abortRef = useRef(null);
  const reqSeqRef = useRef(0);

  const trimmedQuery = String(query || "").trim();

  useEffect(() => {
    if (!enabled || trimmedQuery.length < GEOCODE_MIN_CHARS) {
      abortRef.current?.abort();
      setGeocodeLoading(false);
      startTransition(() => setGeocodePlaces([]));
      return undefined;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++reqSeqRef.current;

    setGeocodeLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get("/geocode/places", {
          params: { q: trimmedQuery, limit: 16 },
          signal: controller.signal,
        });
        if (seq !== reqSeqRef.current) return;

        if (!data?.success) {
          startTransition(() => setGeocodePlaces([]));
          setGeocodeLoading(false);
          return;
        }

        const nextPlaces =
          Array.isArray(data.places) && data.places.length > 0
            ? data.places
            : Array.isArray(data.matches) && data.matches.length > 0
              ? data.matches.map((m) => ({
                  placeKey: `country-${m.id}`,
                  primaryLabel: m.name,
                  detailLabel: m.hint?.replace(/^Includes /, "") || m.name,
                  countrySlug: m.id,
                  countryName: m.name,
                }))
              : [];

        startTransition(() => setGeocodePlaces(nextPlaces));
      } catch (err) {
        if (controller.signal.aborted || err?.code === "ERR_CANCELED") return;
        if (seq === reqSeqRef.current) {
          startTransition(() => setGeocodePlaces([]));
        }
      } finally {
        if (seq === reqSeqRef.current) {
          setGeocodeLoading(false);
        }
      }
    }, GEOCODE_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery, enabled]);

  const rankedCountries = useMemo(
    () => (trimmedQuery ? rankCountrySearchMatches(countries, trimmedQuery) : []),
    [countries, trimmedQuery]
  );

  const suggestionRows = useMemo(() => {
    if (!trimmedQuery) return [];
    const localList = rankedCountries.slice(0, maxCountryMatches);
    const rows = [];
    const seenPlace = new Set();

    for (const c of localList) {
      rows.push({
        kind: "country",
        key: `local-${getCountryRouteId(c) || c.name}`,
        country: c,
        hint: getCountrySearchHint(c, trimmedQuery),
      });
    }

    for (const p of geocodePlaces) {
      const pk = p.placeKey || `${p.countrySlug}-${p.primaryLabel}`;
      if (seenPlace.has(pk)) continue;
      seenPlace.add(pk);
      const country = countries.find(
        (c) =>
          c.id === p.countrySlug ||
          c.slug === p.countrySlug ||
          c.name === p.countryName
      );
      if (!country) continue;
      rows.push({
        kind: "place",
        key: `place-${pk}`,
        country,
        primaryLabel: p.primaryLabel,
        detailLabel: p.detailLabel || p.countryName,
      });
    }

    return rows.slice(0, maxTotalRows);
  }, [trimmedQuery, rankedCountries, geocodePlaces, countries, maxCountryMatches, maxTotalRows]);

  const recentCountries = useMemo(() => {
    if (!recentIds.length || !countries.length) return [];
    const byId = new Map(countries.map((c) => [getCountryRouteId(c), c]));
    return recentIds.map((id) => byId.get(id)).filter(Boolean);
  }, [recentIds, countries]);

  const popularCountries = useMemo(() => {
    const source = trendingCountries?.length ? trendingCountries : countries;
    return (Array.isArray(source) ? source : []).slice(0, 6);
  }, [trendingCountries, countries]);

  const recordRecentCountry = useCallback((country) => {
    const routeId = getCountryRouteId(country);
    if (!routeId) return;
    setRecentIds(saveRecentCountryId(routeId));
  }, []);

  const clearRecentSearches = useCallback(() => {
    clearRecentCountryIds();
    setRecentIds([]);
  }, []);

  return {
    rankedCountries,
    geocodePlaces,
    geocodeLoading,
    suggestionRows,
    recentCountries,
    popularCountries,
    recordRecentCountry,
    clearRecentSearches,
  };
}
