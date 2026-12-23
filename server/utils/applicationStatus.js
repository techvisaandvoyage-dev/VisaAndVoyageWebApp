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

const NON_APPROVED_TRAVELER_STATUSES = new Set([
  'pending',
  'review',
  'submitted',
  'rejected',
  'cancelled',
]);

/**
 * Return true when explicit per-traveler records show that not all travelers are approved
 * (for example, one traveler is approved while others remain pending, under review, or rejected).
 */
const hasUnapprovedOrPartialTravelers = (application) => {
  if (!application || typeof application !== 'object') return false;
  const travellers = Array.isArray(application.travellerDocuments)
    ? application.travellerDocuments
    : [];
  if (travellers.length === 0) return false;
  const hasExplicitNonApproved = travellers.some((td) =>
    NON_APPROVED_TRAVELER_STATUSES.has(String(td?.status || '').trim().toLowerCase())
  );
  if (hasExplicitNonApproved) return true;
  const hasAnyApproved = travellers.some(
    (td) => String(td?.status || '').trim().toLowerCase() === 'approved' || Boolean(td?.visaFilePath)
  );
  return hasAnyApproved && !areAllTravelersApproved(application);
};

/**
 * Promote an application's status to 'approved' once all travelers are approved,
 * unless the overall application was explicitly rejected or cancelled, and avoid
 * treating partially approved applications as fully approved.
 */
const resolveEffectiveApplicationStatus = (application) => {
  const raw = String(application?.status || 'pending').trim() || 'pending';
  if (raw === 'rejected' || raw === 'cancelled') return raw;
  if (areAllTravelersApproved(application)) return 'approved';
  if (raw === 'approved') {
    if (hasUnapprovedOrPartialTravelers(application)) {
      const travellers = Array.isArray(application?.travellerDocuments)
        ? application.travellerDocuments
        : [];
      const hasReviewOrSubmittedOrApproved = travellers.some((td) => {
        const st = String(td?.status || '').trim().toLowerCase();
        return st === 'review' || st === 'submitted' || st === 'approved' || Boolean(td?.visaFilePath);
      });
      return hasReviewOrSubmittedOrApproved ? 'review' : 'pending';
    }
    return 'approved';
  }
  return raw;
};

module.exports = {
  areAllTravelersApproved,
  hasUnapprovedOrPartialTravelers,
  resolveEffectiveApplicationStatus,
};
