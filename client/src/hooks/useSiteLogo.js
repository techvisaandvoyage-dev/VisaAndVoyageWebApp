import { useEffect, useState } from "react";
import { SERVER_URL } from "../store/authStore";
import { fetchAndCacheConfig, readConfigCache, subscribeConfigCache } from "../utils/configCache";
import defaultLogo from "../assets/visa-voyage-logo.webp";

const DEFAULT_SITE_LOGO = defaultLogo;

const clampNum = (val, min, max, fallback) => {
  const n = Number(val);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

const getStoredLogoConfig = () => {
  try {
    localStorage.removeItem("vv_cached_logo");
    localStorage.removeItem("vv_cached_logo_v2");
    const footerCfg = readConfigCache("footer-config", null);
    const direct = localStorage.getItem("vv_cached_logo_v3");
    const navbarLogo = resolveLogoUrl(footerCfg?.navbarLogo || footerCfg?.logo) || direct || "";
    const footerLogo = resolveLogoUrl(footerCfg?.footerLogo || footerCfg?.logo) || direct || "";
    return {
      navbarLogo: navbarLogo || DEFAULT_SITE_LOGO,
      navbarLogoHeight: clampNum(footerCfg?.navbarLogoHeight, 24, 96, 48),
      navbarLogoOffsetX: clampNum(footerCfg?.navbarLogoOffsetX, -120, 120, 0),
      footerLogo: footerLogo || DEFAULT_SITE_LOGO,
      footerLogoHeight: clampNum(footerCfg?.footerLogoHeight, 24, 110, 52),
      footerLogoOffsetX: clampNum(footerCfg?.footerLogoOffsetX, -120, 120, 0),
    };
  } catch {
    return {
      navbarLogo: DEFAULT_SITE_LOGO,
      navbarLogoHeight: 48,
      navbarLogoOffsetX: 0,
      footerLogo: DEFAULT_SITE_LOGO,
      footerLogoHeight: 52,
      footerLogoOffsetX: 0,
    };
  }
};

const resolveLogoUrl = (value) => {
  const url = String(value || "").trim();
  if (!url) return "";
  if (url.startsWith("data:image/webp;base64,UklGRg4o")) return "";
  if (/^(?:https?:\/\/|data:|blob:)/i.test(url)) return url;
  if (url.startsWith("/")) return `${SERVER_URL}${url}`;
  return `${SERVER_URL}/${url}`;
};

let cachedLogoConfig = getStoredLogoConfig();

export const useLogoConfig = () => {
  const [logoConfig, setLogoConfig] = useState(cachedLogoConfig);

  useEffect(() => {
    let active = true;

    const applyFooterConfig = (config) => {
      if (!active || !config) return;
      const navbarLogo = resolveLogoUrl(config?.navbarLogo || config?.logo) || DEFAULT_SITE_LOGO;
      const footerLogo = resolveLogoUrl(config?.footerLogo || config?.logo) || DEFAULT_SITE_LOGO;
      const next = {
        navbarLogo,
        navbarLogoHeight: clampNum(config?.navbarLogoHeight, 24, 96, 48),
        navbarLogoOffsetX: clampNum(config?.navbarLogoOffsetX, -120, 120, 0),
        footerLogo,
        footerLogoHeight: clampNum(config?.footerLogoHeight, 24, 110, 52),
        footerLogoOffsetX: clampNum(config?.footerLogoOffsetX, -120, 120, 0),
      };
      cachedLogoConfig = next;
      try {
        localStorage.setItem("vv_cached_logo_v3", navbarLogo);
      } catch {}
      setLogoConfig(next);
    };

    const unsubscribe = subscribeConfigCache("footer-config", applyFooterConfig);

    const loadSiteLogo = async () => {
      try {
        const cfg = await fetchAndCacheConfig(
          "footer-config",
          "/config/footer",
          (d) => (d?.success && d?.config ? d.config : null)
        );
        if (cfg) applyFooterConfig(cfg);
      } catch {
        if (active) setLogoConfig(cachedLogoConfig);
      }
    };

    loadSiteLogo();
    window.addEventListener("focus", loadSiteLogo);
    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener("focus", loadSiteLogo);
    };
  }, []);

  return logoConfig;
};

export const useSiteLogo = () => {
  const { navbarLogo } = useLogoConfig();
  return navbarLogo || DEFAULT_SITE_LOGO;
};
