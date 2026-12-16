// ============================================================
//  Footer Component
//  Landing page footer: CMS links, social icons, trust badges.
// ============================================================
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Shield, Lock, Globe, Link as LinkIcon, MessageCircle, Send, ChevronDown } from "lucide-react";
import { SERVER_URL } from "../../store/authStore";
import { useLogoConfig } from "../../hooks/useSiteLogo";
import { useCountries } from "../../hooks/useCountries";
import { fetchAndCacheConfig } from "../../utils/configCache";
import brandLogo from "../../assets/visa-voyage-logo.webp";

const FOOTER_CONTENT_FALLBACK = {
  logo: "",
  brandPrimaryText: "Visa &",
  brandAccentText: "Voyage",
  description:
    "Your trusted partner for seamless visa applications worldwide. Fast, secure, and professionally managed.",
  supportedByShow: false,
  supportedByText: "",
  supportedByLink: "",
  copyrightText: "© 2026 Visa & Voyage. All Rights Reserved.",
  sections: [
    { key: "Company", title: "Company" },
    { key: "Services", title: "Services" },
    { key: "Support", title: "Support" },
    { key: "Legal", title: "Legal" },
  ],
};

const InstagramIcon = ({ size = 16, className = "" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    width={size}
    height={size}
    aria-hidden="true"
  >
    <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
    <circle cx="12" cy="12" r="4.2" />
    <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
  </svg>
);

const FacebookIcon = ({ size = 16, className = "" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    width={size}
    height={size}
    aria-hidden="true"
  >
    <path d="M13.5 21v-7h2.4l.36-2.76H13.5V9.48c0-.8.22-1.35 1.37-1.35h1.47V5.66c-.25-.03-1.11-.11-2.11-.11-2.09 0-3.52 1.27-3.52 3.61v2.08H8.34V14h2.37v7h2.79Z" />
  </svg>
);

const TwitterIcon = ({ size = 16, className = "" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    width={size}
    height={size}
    aria-hidden="true"
  >
    <path d="M18.9 3H22l-6.77 7.74L23 21h-6.08l-4.76-6.22L6.72 21H3.6l7.24-8.28L1 3h6.23l4.3 5.68L18.9 3Zm-1.07 16.18h1.69L6.31 4.73H4.5l13.33 14.45Z" />
  </svg>
);

const YoutubeIcon = ({ size = 16, className = "" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    width={size}
    height={size}
    aria-hidden="true"
  >
    <path d="M21.6 7.2a2.9 2.9 0 0 0-2.04-2.05C17.74 4.67 12 4.67 12 4.67s-5.74 0-7.56.48A2.9 2.9 0 0 0 2.4 7.2C1.92 9.03 1.92 12 1.92 12s0 2.97.48 4.8a2.9 2.9 0 0 0 2.04 2.05c1.82.48 7.56.48 7.56.48s5.74 0 7.56-.48a2.9 2.9 0 0 0 2.04-2.05c.48-1.83.48-4.8.48-4.8s0-2.97-.48-4.8ZM10.08 15.03V8.97L15.36 12l-5.28 3.03Z" />
  </svg>
);

const LinkedinIcon = ({ size = 16, className = "" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    width={size}
    height={size}
    aria-hidden="true"
  >
    <path d="M6.94 8.5H3.56V20h3.38V8.5ZM5.25 3A2.02 2.02 0 1 0 5.3 7.04 2.02 2.02 0 0 0 5.25 3ZM20.44 12.4c0-3.44-1.83-5.04-4.27-5.04-1.97 0-2.85 1.08-3.34 1.84V8.5H9.46c.05 1.15 0 11.5 0 11.5h3.38v-6.42c0-.34.02-.68.13-.92.27-.68.9-1.38 1.95-1.38 1.38 0 1.93 1.04 1.93 2.56V20h3.38v-7.6Z" />
  </svg>
);

const FOOTER_SOCIAL_ICON_COMPONENTS = {
  instagram: InstagramIcon,
  facebook: FacebookIcon,
  twitter: TwitterIcon,
  youtube: YoutubeIcon,
  linkedin: LinkedinIcon,
  whatsapp: MessageCircle,
  telegram: Send,
  email: Mail,
  website: Globe,
  custom: LinkIcon,
};

const resolveAssetUrl = (value) => {
  const url = String(value || "").trim();
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("/")) return `${SERVER_URL}${url}`;
  return `${SERVER_URL}/${url}`;
};

const FOOTER_CACHE_KEY = "vv_footer_config_cache_v1";

const loadCachedFooter = () => {
  if (typeof window === "undefined") return { content: FOOTER_CONTENT_FALLBACK, sections: FOOTER_CONTENT_FALLBACK.sections };
  try {
    const raw = window.localStorage.getItem(FOOTER_CACHE_KEY);
    if (!raw) return { content: FOOTER_CONTENT_FALLBACK, sections: FOOTER_CONTENT_FALLBACK.sections };
    const parsed = JSON.parse(raw);
    return {
      content: parsed.content || FOOTER_CONTENT_FALLBACK,
      sections: parsed.sections || FOOTER_CONTENT_FALLBACK.sections,
    };
  } catch {
    return { content: FOOTER_CONTENT_FALLBACK, sections: FOOTER_CONTENT_FALLBACK.sections };
  }
};

const Footer = () => {
  const currentYear = new Date().getFullYear();
  const { footerLogo, footerLogoHeight, footerLogoOffsetX } = useLogoConfig();
  const { countries } = useCountries();
  const [pages, setPages] = useState(() => {
    try {
      const raw = window.localStorage.getItem("vv_footer_extras_v1");
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed?.pages) ? parsed.pages : [];
    } catch {
      return [];
    }
  });
  const [socialIcons, setSocialIcons] = useState(() => {
    try {
      const raw = window.localStorage.getItem("vv_footer_extras_v1");
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed?.socialIcons) ? parsed.socialIcons : [];
    } catch {
      return [];
    }
  });
  const [cachedFooter] = useState(() => loadCachedFooter());
  const [footerContent, setFooterContent] = useState(cachedFooter.content);
  const [footerSections, setFooterSections] = useState(cachedFooter.sections);
  const [activeCountryCount, setActiveCountryCount] = useState(() => {
    try {
      const raw = window.localStorage.getItem("vv_footer_extras_v1");
      const parsed = raw ? JSON.parse(raw) : null;
      return Number(parsed?.activeCountryCount || 0);
    } catch {
      return 0;
    }
  });
  const [openSections, setOpenSections] = useState({});

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    if (Array.isArray(countries) && countries.length > 0) {
      setActiveCountryCount(countries.length);
    }
  }, [countries]);

  useEffect(() => {
    let active = true;

    const loadFooterData = async () => {
      try {
        const [pagesData, iconsData, config] = await Promise.all([
          fetchAndCacheConfig(
            "footer-pages",
            "/pages",
            (d) => (d?.success && Array.isArray(d.items) ? d.items : null)
          ),
          fetchAndCacheConfig(
            "footer-social-icons",
            "/footer-social-icons",
            (d) => (d?.success && Array.isArray(d.icons) ? d.icons : null)
          ),
          fetchAndCacheConfig(
            "footer-config",
            "/config/footer",
            (d) => (d?.success && d?.config ? d.config : null)
          ),
        ]);

        if (!active) return;

        if (Array.isArray(pagesData)) setPages(pagesData);
        if (Array.isArray(iconsData)) setSocialIcons(iconsData);

        if (config) {
          const nextContent = {
            logo: config.logo || "",
            brandPrimaryText:
              String(config.brandPrimaryText || "").trim() || FOOTER_CONTENT_FALLBACK.brandPrimaryText,
            brandAccentText:
              String(config.brandAccentText || "").trim() || FOOTER_CONTENT_FALLBACK.brandAccentText,
            description:
              String(config.description || "").trim() || FOOTER_CONTENT_FALLBACK.description,
            supportedByShow: config.supportedByShow !== undefined ? config.supportedByShow : FOOTER_CONTENT_FALLBACK.supportedByShow,
            supportedByText: config.supportedByText || FOOTER_CONTENT_FALLBACK.supportedByText,
            supportedByLink: config.supportedByLink !== undefined ? config.supportedByLink : FOOTER_CONTENT_FALLBACK.supportedByLink,
            copyrightText:
              config.copyrightText !== undefined
                ? String(config.copyrightText).trim()
                : `© ${currentYear} Visa & Voyage. All Rights Reserved.`,
          };
          const nextSections = Array.isArray(config.sections)
            ? config.sections.map((s) => ({ key: s.key, title: s.label }))
            : FOOTER_CONTENT_FALLBACK.sections;
          setFooterContent(nextContent);
          setFooterSections(nextSections);
          try {
            window.localStorage.setItem(FOOTER_CACHE_KEY, JSON.stringify({ content: nextContent, sections: nextSections }));
          } catch {}
        }

        try {
          window.localStorage.setItem(
            "vv_footer_extras_v1",
            JSON.stringify({
              pages: pagesData ?? pages,
              socialIcons: iconsData ?? socialIcons,
              activeCountryCount: countries?.length || activeCountryCount,
            })
          );
        } catch {}
      } catch {
        /* keep cached footer on slow/failed network so UI never reverts to fallbacks */
      }
    };

    loadFooterData();
    return () => {
      active = false;
    };
  }, []);

  const columns = useMemo(
    () =>
      footerSections.map((section) => ({
        ...section,
        links: pages
          .filter((page) => page.footerSection === section.key)
          .map((page) => ({
            page,
            label: page.title,
            slug: page.slug,
          })),
      })),
    [pages, footerSections]
  );

  const trustBadges = [
    { icon: Shield, label: "SSL Secured" },
    { icon: Lock, label: "Data Protected" },
    { icon: Globe, label: `${activeCountryCount || 0} Countries` },
  ];

  return (
    <footer className="ft" id="footer">
      <div className="w">
        <div className="fg">
          <div>
            <Link to="/" replace className="inline-flex items-center shrink-0" style={{ marginBottom: 16 }}>
              <img
                src={footerLogo}
                width={168}
                height={footerLogoHeight}
                onError={(e) => {
                  if (e.currentTarget.src !== brandLogo) e.currentTarget.src = brandLogo;
                }}
                alt={`${footerContent.brandPrimaryText} ${footerContent.brandAccentText}`}
                className="w-auto max-w-[240px] sm:max-w-[280px] object-contain object-left transition-transform"
                style={{
                  height: `${footerLogoHeight}px`,
                  ...(footerLogoOffsetX ? { transform: `translateX(${footerLogoOffsetX}px)` } : {}),
                }}
                loading="lazy"
                decoding="async"
              />
            </Link>
            <p>{footerContent.description}</p>

            {socialIcons.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                {socialIcons.map(({ _id, label, type, url }) => {
                  const Icon = FOOTER_SOCIAL_ICON_COMPONENTS[type] || LinkIcon;

                  let finalUrl = url || "";
                  let target = "_blank";
                  if (type === "email") {
                    if (finalUrl.toLowerCase().startsWith("mailto:https://")) {
                      finalUrl = finalUrl.substring(7);
                    } else if (finalUrl.toLowerCase().startsWith("mailto:")) {
                      const emailAddr = finalUrl.substring(7);
                      finalUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${emailAddr}`;
                    } else if (finalUrl.includes("@") && !finalUrl.toLowerCase().startsWith("http")) {
                      finalUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${finalUrl}`;
                    }

                    if (finalUrl.toLowerCase().startsWith("mailto:")) {
                      target = "_self";
                    } else {
                      target = "_blank";
                    }
                  }

                  return (
                    <a
                      key={_id || `${type}-${label}`}
                      href={finalUrl}
                      aria-label={label}
                      title={label}
                      target={target}
                      rel="noopener noreferrer"
                      className="ib"
                      style={{ width: 40, height: 40 }}
                    >
                      <Icon size={16} />
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {columns.map((col) => (
            <div key={col.key} className="border-b border-[#2D2B22]/10 pb-3 md:border-b-0 md:pb-0">
              <button
                type="button"
                onClick={() => toggleSection(col.key)}
                className="flex items-center justify-between w-full py-1 text-left md:py-0 md:pointer-events-none md:block"
              >
                <h4>{col.title}</h4>
                <ChevronDown
                  size={18}
                  className={`md:hidden text-[var(--ftt)] transition-transform duration-300 ${
                    openSections[col.key] ? "rotate-180" : ""
                  }`}
                />
              </button>
              <div
                className={`transition-opacity duration-300 ${
                  openSections[col.key] ? "block opacity-100" : "hidden md:block opacity-100"
                }`}
              >
                <div>
                  <ul>
                    {col.links.map((link) => (
                      <li key={link.slug}>
                        <Link to={`/page/${link.slug}`}>{link.label}</Link>
                      </li>
                    ))}
                    {col.links.length === 0 && (
                      <li style={{ color: "var(--mu)" }}>No pages yet</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="fb">
          <span>
            {footerContent.supportedByShow && footerContent.supportedByText && (
              <span className="mr-3">
                {footerContent.supportedByLink ? (
                  <a
                    href={footerContent.supportedByLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {footerContent.supportedByText}
                  </a>
                ) : (
                  <span>{footerContent.supportedByText}</span>
                )}
              </span>
            )}
            {footerContent.copyrightText}
          </span>

          <div className="bd">
            {trustBadges.map(({ icon: Icon, label }) => (
              <span key={label}>
                <Icon size={18} strokeWidth={1.8} style={{ color: "var(--ac)" }} />
                <span>{label}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
