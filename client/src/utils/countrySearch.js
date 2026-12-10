const COUNTRY_CODES = {
  "Afghanistan": "AF",
  "Albania": "AL",
  "Algeria": "DZ",
  "Andorra": "AD",
  "Angola": "AO",
  "Antigua and Barbuda": "AG",
  "Argentina": "AR",
  "Armenia": "AM",
  "Australia": "AU",
  "Austria": "AT",
  "Azerbaijan": "AZ",
  "Bahamas": "BS",
  "Bahrain": "BH",
  "Bangladesh": "BD",
  "Barbados": "BB",
  "Belarus": "BY",
  "Belgium": "BE",
  "Belize": "BZ",
  "Benin": "BJ",
  "Bhutan": "BT",
  "Bolivia": "BO",
  "Bosnia and Herzegovina": "BA",
  "Botswana": "BW",
  "Brazil": "BR",
  "Brunei": "BN",
  "Bulgaria": "BG",
  "Burkina Faso": "BF",
  "Burundi": "BI",
  "Cabo Verde": "CV",
  "Cambodia": "KH",
  "Cameroon": "CM",
  "Canada": "CA",
  "Central African Republic": "CF",
  "Chad": "TD",
  "Chile": "CL",
  "China": "CN",
  "Colombia": "CO",
  "Comoros": "KM",
  "Congo": "CG",
  "Costa Rica": "CR",
  "Cote d'Ivoire": "CI",
  "Croatia": "HR",
  "Cuba": "CU",
  "Cyprus": "CY",
  "Czechia": "CZ",
  "Democratic Republic of the Congo": "CD",
  "Denmark": "DK",
  "Djibouti": "DJ",
  "Dominica": "DM",
  "Dominican Republic": "DO",
  "Ecuador": "EC",
  "Egypt": "EG",
  "El Salvador": "SV",
  "Equatorial Guinea": "GQ",
  "Eritrea": "ER",
  "Estonia": "EE",
  "Eswatini": "SZ",
  "Ethiopia": "ET",
  "Fiji": "FJ",
  "Finland": "FI",
  "France": "FR",
  "Gabon": "GA",
  "Gambia": "GM",
  "Georgia": "GE",
  "Germany": "DE",
  "Ghana": "GH",
  "Greece": "GR",
  "Grenada": "GD",
  "Guatemala": "GT",
  "Guinea": "GN",
  "Guinea-Bissau": "GW",
  "Guyana": "GY",
  "Haiti": "HT",
  "Honduras": "HN",
  "Hungary": "HU",
  "Iceland": "IS",
  "India": "IN",
  "Indonesia": "ID",
  "Iran": "IR",
  "Iraq": "IQ",
  "Ireland": "IE",
  "Israel": "IL",
  "Italy": "IT",
  "Jamaica": "JM",
  "Japan": "JP",
  "Jordan": "JO",
  "Kazakhstan": "KZ",
  "Kenya": "KE",
  "Kiribati": "KI",
  "Kuwait": "KW",
  "Kyrgyzstan": "KG",
  "Laos": "LA",
  "Latvia": "LV",
  "Lebanon": "LB",
  "Lesotho": "LS",
  "Liberia": "LR",
  "Libya": "LY",
  "Liechtenstein": "LI",
  "Lithuania": "LT",
  "Luxembourg": "LU",
  "Madagascar": "MG",
  "Malawi": "MW",
  "Malaysia": "MY",
  "Maldives": "MV",
  "Mali": "ML",
  "Malta": "MT",
  "Marshall Islands": "MH",
  "Mauritania": "MR",
  "Mauritius": "MU",
  "Mexico": "MX",
  "Micronesia": "FM",
  "Moldova": "MD",
  "Monaco": "MC",
  "Mongolia": "MN",
  "Montenegro": "ME",
  "Morocco": "MA",
  "Mozambique": "MZ",
  "Myanmar": "MM",
  "Namibia": "NA",
  "Nauru": "NR",
  "Nepal": "NP",
  "Netherlands": "NL",
  "New Zealand": "NZ",
  "Nicaragua": "NI",
  "Niger": "NE",
  "Nigeria": "NG",
  "North Korea": "KP",
  "North Macedonia": "MK",
  "Norway": "NO",
  "Oman": "OM",
  "Pakistan": "PK",
  "Palau": "PW",
  "Palestine": "PS",
  "Panama": "PA",
  "Papua New Guinea": "PG",
  "Paraguay": "PY",
  "Peru": "PE",
  "Philippines": "PH",
  "Poland": "PL",
  "Portugal": "PT",
  "Qatar": "QA",
  "Romania": "RO",
  "Russia": "RU",
  "Rwanda": "RW",
  "Saint Kitts and Nevis": "KN",
  "Saint Lucia": "LC",
  "Saint Vincent and the Grenadines": "VC",
  "Samoa": "WS",
  "San Marino": "SM",
  "Sao Tome and Principe": "ST",
  "Saudi Arabia": "SA",
  "Senegal": "SN",
  "Serbia": "RS",
  "Seychelles": "SC",
  "Sierra Leone": "SL",
  "Singapore": "SG",
  "Slovakia": "SK",
  "Slovenia": "SI",
  "Solomon Islands": "SB",
  "Somalia": "SO",
  "South Africa": "ZA",
  "South Korea": "KR",
  "South Sudan": "SS",
  "Spain": "ES",
  "Sri Lanka": "LK",
  "Sudan": "SD",
  "Suriname": "SR",
  "Sweden": "SE",
  "Switzerland": "CH",
  "Syria": "SY",
  "Tajikistan": "TJ",
  "Tanzania": "TZ",
  "Thailand": "TH",
  "Timor-Leste": "TL",
  "Togo": "TG",
  "Tonga": "TO",
  "Trinidad and Tobago": "TT",
  "Tunisia": "TN",
  "Turkey": "TR",
  "Turkmenistan": "TM",
  "Tuvalu": "TV",
  "Uganda": "UG",
  "Ukraine": "UA",
  "United Arab Emirates": "AE",
  "United Kingdom": "GB",
  "United States": "US",
  "Uruguay": "UY",
  "Uzbekistan": "UZ",
  "Vanuatu": "VU",
  "Vatican City": "VA",
  "Venezuela": "VE",
  "Vietnam": "VN",
  "Yemen": "YE",
  "Zambia": "ZM",
  "Zimbabwe": "ZW",
};

const COUNTRY_ALIASES = {
  "United Arab Emirates": ["uae", "dubai", "abu dhabi", "sharjah"],
  "India": [
    "mumbai",
    "delhi",
    "new delhi",
    "bangalore",
    "bengaluru",
    "goa",
    "bharat",
    "maharashtra",
    "karnataka",
    "tamil nadu",
    "gujarat",
    "rajasthan",
    "west bengal",
    "uttar pradesh",
    "telangana",
    "kerala",
    "punjab",
    "haryana",
    "hyderabad",
    "chennai",
    "kolkata",
    "pune",
    "jaipur",
    "ahmedabad",
  ],
  "United States": [
    "usa",
    "us",
    "america",
    "new york",
    "los angeles",
    "california",
    "texas",
    "florida",
    "illinois",
    "pennsylvania",
    "ohio",
    "georgia",
    "north carolina",
    "michigan",
    "new jersey",
    "virginia",
    "washington state",
    "washington",
    "arizona",
    "massachusetts",
    "tennessee",
    "indiana",
    "missouri",
    "maryland",
    "colorado",
    "minnesota",
    "wisconsin",
    "south carolina",
    "alabama",
    "louisiana",
    "kentucky",
    "oregon",
    "oklahoma",
    "connecticut",
    "utah",
    "nevada",
    "iowa",
    "district of columbia",
    "washington dc",
    "dc",
  ],
  "United Kingdom": ["uk", "england", "britain", "great britain", "london", "scotland", "wales", "northern ireland"],
  "France": ["paris", "schengen", "eu schengen"],
  "Italy": ["rome", "venice", "milan", "schengen"],
  "Germany": ["berlin", "munich", "schengen"],
  "Spain": ["madrid", "barcelona", "schengen"],
  "Netherlands": ["amsterdam", "holland", "schengen"],
  "Switzerland": ["zurich", "geneva", "schengen"],
  "Japan": ["tokyo", "osaka", "kyoto"],
  "Thailand": ["bangkok", "phuket", "pattaya"],
  "Singapore": ["singapura"],
  "Turkey": ["istanbul"],
  "Saudi Arabia": ["riyadh", "jeddah", "makkah", "mecca", "madinah", "medina"],
  "South Korea": ["korea", "seoul"],
};

const normalize = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const codeToFlagEmoji = (code) =>
  String(code || "")
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));

const isFlagEmoji = (value) => /^\p{Regional_Indicator}{2}$/u.test(String(value || ""));

export const getCountryFlagEmoji = (countryName, fallback) => {
  const code = COUNTRY_CODES[countryName];
  if (code) return codeToFlagEmoji(code);
  return isFlagEmoji(fallback) ? fallback : "🌍";
};

/** ISO 3166-1 alpha-2 when the canonical English name matches our map */
export const getIsoAlpha2FromCountryName = (countryName) =>
  COUNTRY_CODES[countryName] || null;

/** Top-left code chip on cards: real ISO when known (avoids slug quirks like "ca" from "canada"). */
export const getCountryCardCodeBadge = (country) => {
  const iso = country?.name ? getIsoAlpha2FromCountryName(country.name) : null;
  if (iso) return iso;
  const id = String(country?.id || "").replace(/[^a-z0-9]/gi, "");
  if (id.length >= 2) return id.slice(0, 2).toUpperCase();
  return "--";
};

export const matchesCountrySearch = (country, rawTerm) => {
  const term = normalize(rawTerm);
  if (!term) return true;

  const values = [
    country.name,
    country.id,
    country.slug,
    country.continent,
    country.visaType,
  ].map(normalize);

  if (term.length >= 2) {
    values.push(...(COUNTRY_ALIASES[country.name] || []).map(normalize));
  }

  return values.some((value) => value.includes(term));
};

export const getCountrySearchHint = (country, rawTerm) => {
  const term = normalize(rawTerm);
  if (!term) return "";

  const alias = (COUNTRY_ALIASES[country.name] || []).find((value) =>
    normalize(value).includes(term)
  );

  return alias ? `Includes ${alias}` : "";
};

export const getCountrySearchScore = (country, rawTerm) => {
  const term = normalize(rawTerm);
  if (!term || !country) return 0;

  const name = normalize(country.name);
  const id = normalize(country.id);
  const slug = normalize(country.slug);
  const continent = normalize(country.continent);
  const visaType = normalize(country.visaType);
  const aliases = term.length >= 2
    ? (COUNTRY_ALIASES[country.name] || []).map(normalize)
    : [];

  if (name === term || id === term || slug === term) return 100;
  if (name.startsWith(term) || id.startsWith(term)) return 90;
  if (name.split(" ").some((word) => word.startsWith(term))) return 80;
  if (aliases.some((a) => a === term)) return 75;
  if (aliases.some((a) => a.startsWith(term))) return 70;
  if (name.includes(term) || id.includes(term) || slug.includes(term)) return 60;
  if (aliases.some((a) => a.includes(term))) return 50;
  if (continent.includes(term)) return 35;
  if (visaType.includes(term)) return 25;
  return 0;
};

export const rankCountrySearchMatches = (countries = [], rawTerm) => {
  const term = normalize(rawTerm);
  if (!term) return Array.isArray(countries) ? countries : [];
  return (Array.isArray(countries) ? countries : [])
    .map((country) => ({ country, score: getCountrySearchScore(country, term) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return String(a.country?.name || "").localeCompare(String(b.country?.name || ""));
    })
    .map((item) => item.country);
};

export const getCountryTotalFeeEstimate = (country) => {
  if (!country) return 0;
  const serviceFee =
    Number.isFinite(Number(country.basePrice)) && Number(country.basePrice) >= 0
      ? Number(country.basePrice)
      : 0;
  const govCandidates = [
    country.governmentFee,
    country.governmentFeeOverride,
    country.governmentFees,
    country.govtFee,
    country.govFee,
    country.embassyFee,
    country.visaFee,
  ];
  const govMatch = govCandidates.find((v) => Number.isFinite(Number(v)) && Number(v) >= 0);
  const governmentFee = Number.isFinite(Number(govMatch)) ? Number(govMatch) : 0;
  const gstEnabled = country.gstEnabled !== false;
  const gstRate = Number.isFinite(Number(country.gstRate)) ? Number(country.gstRate) : 18;
  const gstAmount = gstEnabled ? Math.round(serviceFee * (gstRate / 100)) : 0;
  return governmentFee + serviceFee + gstAmount;
};

const RECENT_SEARCHES_KEY = "vv_recent_country_searches_v1";

export const readRecentCountryIds = () => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean).slice(0, 5) : [];
  } catch {
    return [];
  }
};

export const saveRecentCountryId = (routeId) => {
  if (typeof window === "undefined" || !routeId) return [];
  const idStr = String(routeId).trim();
  if (!idStr) return [];
  try {
    const existing = readRecentCountryIds().filter((item) => item !== idStr);
    const next = [idStr, ...existing].slice(0, 5);
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
};

export const clearRecentCountryIds = () => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    /* ignore */
  }
};
