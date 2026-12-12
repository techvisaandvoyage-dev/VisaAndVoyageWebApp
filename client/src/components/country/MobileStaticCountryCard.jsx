import { memo, useMemo, useState } from "react";
import CountryFlagBadge from "../ui/CountryFlagBadge";
import { buildImageSrcSet, optimizeImageUrl } from "../../utils/imageOptimize";

function getCardVisaTypeLabel(visaTypeValue) {
  const value = String(visaTypeValue || "").trim();
  return value || "Tourist Visa";
}

function getGovernmentFeeValue(country) {
  const candidates = [
    country?.governmentFee,
    country?.governmentFeeOverride,
    country?.governmentFees,
    country?.govtFee,
    country?.govFee,
    country?.embassyFee,
    country?.visaFee,
  ];
  const match = candidates.find((value) => Number.isFinite(Number(value)) && Number(value) >= 0);
  return Number.isFinite(Number(match)) ? Number(match) : 0;
}

function getServiceFeeValue(country) {
  return Number.isFinite(Number(country?.basePrice)) && Number(country.basePrice) >= 0
    ? Number(country.basePrice)
    : 0;
}

function getCountryTotalFeeValue(country) {
  const serviceFee = getServiceFeeValue(country);
  const governmentFee = getGovernmentFeeValue(country);
  const gstEnabled = country?.gstEnabled !== false;
  const gstRate = Number.isFinite(Number(country?.gstRate)) ? Number(country.gstRate) : 18;
  const gstAmount = gstEnabled ? Math.round(serviceFee * (gstRate / 100)) : 0;
  return governmentFee + serviceFee + gstAmount;
}

const CARD_FALLBACK_STYLE = {
  background: "linear-gradient(135deg, #3d4a26, #242b17)",
};

const MobileStaticCountryCard = memo(function MobileStaticCountryCard({
  country,
  index = 0,
  showTotalFee = true,
  onClick,
  cardRef,
  id,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const visaType = useMemo(() => getCardVisaTypeLabel(country.visaType), [country.visaType]);
  const validity = country.validity || "-";
  const fee = useMemo(() => {
    const val = showTotalFee ? getCountryTotalFeeValue(country) : getGovernmentFeeValue(country);
    return `₹${val.toLocaleString("en-IN")}`;
  }, [country, showTotalFee]);

  const isLcpCard = index === 0;
  const isAboveFold = index < 2;
  const rawImageUrl = country.imageUrl || "";
  const optimizedSrc = useMemo(
    () => optimizeImageUrl(rawImageUrl, { width: 420, height: 320, quality: 58 }),
    [rawImageUrl]
  );
  const srcSet = useMemo(
    () => buildImageSrcSet(rawImageUrl, 420, 320, 58, [360, 480]),
    [rawImageUrl]
  );

  return (
    <article
      ref={cardRef}
      id={id}
      className="cc cc-mobile-normal"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick?.();
        }
      }}
      style={CARD_FALLBACK_STYLE}
      role="button"
      aria-label={`Visa for ${country.name}`}
    >
      {optimizedSrc && !imgFailed ? (
        <img
          src={optimizedSrc}
          srcSet={srcSet}
          sizes="(max-width: 540px) calc(100vw - 28px), 50vw"
          alt=""
          aria-hidden="true"
          width={440}
          height={340}
          loading={isAboveFold ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={isLcpCard ? "high" : isAboveFold ? "auto" : "low"}
          onError={() => setImgFailed(true)}
          className="cc-bg"
        />
      ) : null}
      <span className="cf">
        <CountryFlagBadge country={country} sizeClass="h-10 w-10" priority={isAboveFold} />
      </span>
      <div>
        <h3 className="cn">{country.name}</h3>
        <div className="cs">
          <div>
            <small>Visa type</small>
            <b>{visaType}</b>
          </div>
          <div>
            <small>Validity</small>
            <b>{validity}</b>
          </div>
          <div>
            <small>Total fee</small>
            <b>{fee}</b>
          </div>
        </div>
      </div>
    </article>
  );
});

export default MobileStaticCountryCard;
