import { useEffect, useState } from "react";
import { SERVER_URL } from "../store/authStore";
import { fetchAndCacheConfig, readConfigCache, subscribeConfigCache } from "../utils/configCache";
import defaultLogo from "../assets/visa-voyage-logo.webp";

const DEFAULT_SITE_LOGO = defaultLogo;

const getStoredLogo = () => {
  try {
    localStorage.removeItem("vv_cached_logo");
    localStorage.removeItem("vv_cached_logo_v2");
    const direct = localStorage.getItem("vv_cached_logo_v3");
    if (direct) return direct;
    const footerCfg = readConfigCache("footer-config", null);
    return resolveLogoUrl(footerCfg?.logo) || "";
  } catch {
    return "";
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

let cachedSiteLogo = getStoredLogo();

export const useSiteLogo = () => {
  const [siteLogo, setSiteLogo] = useState(cachedSiteLogo || DEFAULT_SITE_LOGO);

  useEffect(() => {
    let active = true;

    const applyFooterConfig = (config) => {
      if (!active || !config) return;
      const nextLogo = resolveLogoUrl(config?.logo) || DEFAULT_SITE_LOGO;
      cachedSiteLogo = nextLogo;
      try {
        localStorage.setItem("vv_cached_logo_v3", nextLogo);
      } catch {}
      setSiteLogo(nextLogo);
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
        if (active) setSiteLogo(cachedSiteLogo || DEFAULT_SITE_LOGO);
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

  return siteLogo || DEFAULT_SITE_LOGO;
};
