/**
 * Return true when every traveler slot (1..travellerCount) on the application
 * has been approved or has an approved visa file uploaded.
 */
const areAllTravelersApproved = (application) => {
  if (!application || typeof application !== 'object') return false;
  const travellers = Array.isArray(application.travellerDocuments)
    ? application.travellerDocuments
    : [];
  if (travellers.length === 0) return false;
  const explicitCount = Number(application.travellerCount || 0);
  const totalTravellers =
    Number.isFinite(explicitCount) && explicitCount >= 1
      ? explicitCount
      : Math.max(
          1,
          travellers.length,
          Array.isArray(application.travelerNames) ? application.travelerNames.length : 0
        );
  return Array.from({ length: totalTravellers }, (_, idx) => idx + 1).every((tNo) => {
    const td = travellers.find((t) => Number(t?.travelerNo) === tNo);
    return String(td?.status || '').toLowerCase() === 'approved' || Boolean(td?.visaFilePath);
  });
};

/**
 * Promote an application's status to 'approved' once all travelers are approved,
 * unless the overall application was explicitly rejected or cancelled.
 */
const resolveEffectiveApplicationStatus = (application) => {
  const raw = String(application?.status || 'pending').trim() || 'pending';
  if (raw === 'rejected' || raw === 'cancelled') return raw;
  if (raw === 'approved' || areAllTravelersApproved(application)) return 'approved';
  return raw;
};

module.exports = {
  areAllTravelersApproved,
  resolveEffectiveApplicationStatus,
};
