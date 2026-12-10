import { memo, useMemo } from "react";
import CountryFlagBadge from "../ui/CountryFlagBadge";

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

const MobileStaticCountryCard = memo(function MobileStaticCountryCard({
  country,
  showTotalFee = true,
  onClick,
  cardRef,
  id,
}) {
  const visaType = useMemo(() => getCardVisaTypeLabel(country.visaType), [country.visaType]);
  const validity = country.validity || "-";
  const fee = useMemo(() => {
    const val = showTotalFee ? getCountryTotalFeeValue(country) : getGovernmentFeeValue(country);
    return `₹${val.toLocaleString("en-IN")}`;
  }, [country, showTotalFee]);

  const bgStyle = useMemo(() => {
    if (country.imageUrl) {
      return { backgroundImage: `url("${country.imageUrl}")` };
    }
    return {
      background: "linear-gradient(135deg, #3d4a26, #242b17)",
    };
  }, [country.imageUrl]);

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
      style={bgStyle}
      role="button"
      aria-label={`Visa for ${country.name}`}
    >
      <span className="cf">
        <CountryFlagBadge country={country} sizeClass="h-10 w-10" />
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
