const Settings = require('../models/Settings');
const { loadSettingsDocument } = require('../utils/settingsDocument');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { uploadToFirebase } = require('../utils/uploadOptimizer');
const {
  DEFAULT_SITE_URL,
  normalizeUrl,
  buildSeoPublicConfig,
} = require('../utils/seoSettings');
const {
  DEFAULT_PAYMENT_SUMMARY_PAGE_CONFIG,
  sanitizePaymentSummaryPageConfig,
} = require('../utils/couponUtils');
const {
  buildSettingsAuditMeta,
  diffObjectArrays,
} = require('../utils/auditDiffBuilder');

const FRONTEND_TYPOGRAPHY_SPECS = {
  mobileScale: [100, 75, 125],
  baseBodySize: [16, 12, 22],
  navButtonSize: [14, 11, 20],
  navSearchInputSize: [15, 12, 22],
  navDropdownItemSize: [14, 11, 18],
  heroSearchInputSize: [20, 14, 30],
  highlightTitleSize: [16, 12, 24],
  highlightBodySize: [14, 11, 20],
  countryCardTitleSize: [30, 16, 44],
  countryCardStatLabelSize: [11, 8, 16],
  countryCardStatValueSize: [14, 10, 20],
  countryCardHoverDocSize: [12, 10, 18],
  countryCardsMoreBtnSize: [15, 12, 22],
  primaryButtonSize: [15, 12, 22],
  countryTabSize: [15, 11, 20],
  countryHeroChipSize: [13, 10, 18],
  countryHeroTitleSize: [52, 24, 76],
  countryHeroMetaLabelSize: [12, 9, 16],
  countryHeroMetaValueSize: [18, 12, 26],
  countrySectionHeadingSize: [34, 18, 48],
  countrySectionBodySize: [15, 12, 22],
  countryCardItemTitleSize: [17, 13, 24],
  countryPriceCardTitleSize: [20, 15, 28],
  countryPriceTotalSize: [38, 22, 52],
  countryPriceLineSize: [15, 12, 20],
  appPageTitleSize: [34, 18, 48],
  appSectionHeadingSize: [18, 14, 28],
  appFormLabelSize: [12, 10, 18],
  appFormInputSize: [15, 12, 20],
  summaryTotalSize: [34, 18, 48],
  appButtonSize: [15, 12, 22],
  paySummaryHeadingSize: [24, 18, 40],
  paySummaryCardTitleSize: [16, 13, 26],
  paySummaryAmountSize: [30, 20, 48],
  paySummaryBodySize: [14, 11, 20],
  paySummaryInputSize: [12, 10, 18],
  paySummaryButtonSize: [15, 12, 22],
  testimonialHeadingSize: [32, 20, 48],
  testimonialBodySize: [15, 12, 22],
  blogHeroBadgeSize: [11, 9, 16],
  blogHeroTitleSize: [48, 24, 72],
  blogHeroSubtitleSize: [16, 12, 22],
  blogSearchInputSize: [14, 12, 20],
  blogCategoryTabSize: [15, 11, 20],
  blogGridHeadingSize: [24, 16, 36],
  blogCardTitleSize: [18, 14, 26],
  blogCardDescSize: [14, 11, 20],
  blogCardMetaSize: [12, 10, 16],
  insideBlogHeroTitleSize: [48, 24, 72],
  insideBlogHeroSummarySize: [18, 13, 26],
  insideBlogMetaSize: [14, 11, 18],
  insideBlogH2Size: [24, 18, 36],
  insideBlogH3Size: [20, 15, 28],
  blogProseBodySize: [17, 13, 24],
  insideBlogSidebarHeadingSize: [16, 13, 22],
  insideBlogSidebarBodySize: [14, 11, 18],
  insideBlogCommentsHeadingSize: [24, 16, 32],
  dashboardHeadingSize: [34, 22, 48],
  dashboardTabSize: [15, 12, 20],
  dashboardCardTitleSize: [20, 14, 28],
  dashboardCardBodySize: [14, 11, 19],
  dashboardBadgeSize: [12, 9, 18],
  dashboardProgressLabelSize: [12, 9, 17],
  authHeadingSize: [32, 22, 48],
  authButtonSize: [15, 12, 20],
  authBodyTextSize: [15, 12, 20],
  notifHeaderSize: [16, 13, 24],
  notifItemTitleSize: [14, 11, 20],
  notifItemBodySize: [12, 10, 18],
  notifMetaSize: [11, 9, 16],
  profileNameSize: [20, 16, 32],
  profileTabSize: [14, 11, 20],
  profileSectionTitleSize: [21, 15, 30],
  profileLabelSize: [14, 11, 18],
  profileInputSize: [14, 12, 20],
  appDetailsSidebarTitleSize: [24, 16, 36],
  appDetailsSidebarAmountSize: [34, 20, 48],
  appDetailsSidebarRowSize: [13, 11, 18],
  appDetailsSectionHeadingSize: [20, 15, 30],
  appDetailsProgressLabelSize: [13, 10, 18],
  appDetailsTravelerNameSize: [16, 13, 22],
  appDetailsBodyTextSize: [13, 10, 18],
  appDetailsButtonSize: [14, 11, 19],
  footerDescriptionSize: [15, 12, 20],
  footerColumnHeadingSize: [16, 13, 22],
  footerLinkSize: [15, 12, 20],
  footerBottomSize: [15, 11, 18],
};

/** Normalize and clamp persisted typography tokens for storefront rendering. */
const sanitizeFrontendTypography = (raw = {}) => {
  const src = raw && typeof raw === 'object' ? raw : {};
  const preset = String(src.preset || 'default').trim() || 'default';
  const result = { preset };
  for (const [key, [fallback, min, max]] of Object.entries(FRONTEND_TYPOGRAPHY_SPECS)) {
    const num = Number(src[key]);
    result[key] = Number.isFinite(num) ? Math.min(max, Math.max(min, Math.round(num))) : fallback;
  }
  return result;
};

const { hasAnyPermission } = require('../utils/adminPermissions');
const { maskSecret } = require('../services/otpAuthService');

/** Strip/mask secret fields in admin API response based on caller RBAC permissions. */
const sanitizeSettingsForAdminResponse = (doc, adminAccess = null) => {
  const o = doc?.toObject ? doc.toObject() : { ...doc };
  delete o.firebaseServiceAccountJson;
  o.firebaseAdminFromEnv = Boolean(String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim());
  o.frontendTypography = sanitizeFrontendTypography(o.frontendTypography);

  const canManageFees = hasAnyPermission(adminAccess, ['fees.manage']);
  const canManageAuth = hasAnyPermission(adminAccess, ['auth_controls.manage']);
  const canManageCountries = hasAnyPermission(adminAccess, ['countries.manage']);

  if (!canManageFees) {
    delete o.razorpayKeySecret;
  } else if (o.razorpayKeySecret) {
    o.razorpayKeySecret = maskSecret(o.razorpayKeySecret);
  }

  if (!canManageAuth) {
    delete o.sms91AuthKey;
    delete o.whatsappOtpAuthKey;
    delete o.emailOtpApiKey;
    delete o.smtpEmailPass;
    delete o.googleClientSecret;
  } else {
    if (o.sms91AuthKey) o.sms91AuthKey = maskSecret(o.sms91AuthKey);
    if (o.whatsappOtpAuthKey) o.whatsappOtpAuthKey = maskSecret(o.whatsappOtpAuthKey);
    if (o.emailOtpApiKey) o.emailOtpApiKey = maskSecret(o.emailOtpApiKey);
    if (o.smtpEmailPass) o.smtpEmailPass = maskSecret(o.smtpEmailPass);
    if (o.googleClientSecret) o.googleClientSecret = maskSecret(o.googleClientSecret);
  }

  if (!canManageCountries) {
    delete o.unsplashSecretKey;
    delete o.unsplashAccessKey;
  } else if (o.unsplashSecretKey) {
    o.unsplashSecretKey = maskSecret(o.unsplashSecretKey);
  }

  return o;
};

const DESTINATION_WHY_BOOK_NOW_FALLBACK = [
  'Fast document pre-check by visa specialists',
  'Transparent pricing and status updates',
  'Dedicated support throughout your application',
];

const DESTINATION_INCLUDED_FALLBACK = [
  {
    title: 'Application Form Guidance',
    description:
      'Step-by-step guidance to fill your visa application form accurately and confidently.',
    icon: 'ri-file-edit-line',
    color: 'blue',
  },
  {
    title: 'Document Checklist & Validation',
    description:
      'We provide a complete checklist and verify your documents to ensure everything is in order.',
    icon: 'ri-file-list-3-line',
    color: 'green',
  },
  {
    title: 'End-to-end Support till Submission',
    description:
      'Our experts assist you at every step until your application is successfully submitted.',
    icon: 'ri-customer-service-2-line',
    color: 'purple',
  },
];

const DESTINATION_HOW_IT_WORKS_FALLBACK = [
  {
    title: 'Apply with VisaAndVoyage',
    description:
      'Upload your documents on VisaAndVoyage or share over WhatsApp with our visa expert.',
  },
  {
    title: 'Experts review the documents',
    description: 'Our visa experts will verify your documents.',
  },
  {
    title: 'Prepare the application',
    description:
      'Our visa expert will help you create the application for document submission.',
  },
  {
    title: 'Visit the Visa Application Center',
    description:
      'Traveller visits their nearest Visa Application Center for document submission.',
  },
  {
    title: 'Get your visa',
    description:
      'Traveller will collect their passport from VAC or via courier with a stamped visa.',
  },
  {
    title: 'Enjoy your vacation',
    description:
      'Thanks for choosing VisaAndVoyage and we wish you an amazing journey.',
  },
];

const DESTINATION_VISA_REQUIREMENTS_FALLBACK = [
  'Original passport valid for at least 6 months with two blank pages',
  'Recent passport-size photograph on white background',
  'Confirmed return flight tickets',
  'Hotel booking or proof of accommodation for the entire stay',
  'Bank statements showing sufficient funds for the trip',
];

const DESTINATION_FAQS_FALLBACK = [
  {
    question: 'How long does processing take?',
    answer:
      'Typical processing varies by destination — each country page lists estimated timelines based on current embassy guidance.',
  },
  {
    question: 'Can I track my application?',
    answer: 'Yes, you can track status updates from your user dashboard after applying.',
  },
  {
    question: 'Is this fee refundable?',
    answer: 'Government and service fees depend on visa policy and review stage.',
  },
];

const LANDING_HERO_HIGHLIGHTS_FALLBACK = [
  {
    title: 'Fast Processing',
    body: 'Quick application flow and updates',
  },
  {
    title: 'Trusted Guidance',
    body: 'Accurate help for every step',
  },
  {
    title: 'All-in-One Platform',
    body: 'Search, apply, track, and upload',
  },
  {
    title: 'Secure & Private',
    body: 'Your documents stay protected',
  },
];

const FOOTER_CONFIG_FALLBACK = {
  brandPrimaryText: 'Visa &',
  brandAccentText: 'Voyage',
  description:
    'Your trusted partner for seamless visa applications worldwide. Fast, secure, and professionally managed.',
};

const START_APPLICATION_PAGE_COPY_FALLBACK = {
  // Calendar Manager
  calendarHeading: 'Select Travel Date',
  departureLabel: 'DEPARTURE',
  departurePlaceholder: 'Select start date',
  returnLabel: 'RETURN',
  returnPlaceholder: 'Select end date',
  dateWarningText: 'Select both travel dates to continue.',

  // Traveler Form Manager
  backButtonText: 'Back',
  badgeText: 'TRAVEL DETAILS',
  title: 'Start your application',
  subtitle: 'Fill travel details below to continue with your {country} visa process.',
  visaTypeCardTitle: 'Type of Visa',
  visaTypeLabel: 'Type of Visa',
  travelerSectionHeading: 'Who is travelling?',
  stepperHeading: 'How many people are applying?',
  travelerPrefix: 'Traveler',
  nameOnlyTag: 'Name only',
  fullNameLabel: 'Full name (as on passport)',
  fullNamePlaceholder: 'Enter name',
  nameRequiredError: 'Traveler name is required.',
  addTravelerButtonText: 'Add traveler',
  proceedButtonText: 'Proceed to Summary',
  applyForTitle: 'Apply for {country}',
  travelSummaryBadge: 'Travel Summary',
  travellerDetailsSubtitle: 'TRAVELLER DETAILS',
  travellersCountLabel: 'TRAVELLERS',
  amountToPayLabel: 'AMOUNT TO BE PAID NOW',
  summaryVisaTypeLabel: 'VISA TYPE',
  summaryTravelDatesLabel: 'TRAVEL DATES',
  summaryTravelerNamesLabel: 'TRAVELER NAMES',
  summaryAddedInFormBadge: 'Added in form',
  summaryGovFeeLabel: 'Government Fee',
  summaryServiceFeeLabel: 'Our Service Fee',
  summaryTotalToPayLabel: 'Total to pay',
  summarySecurityNote: 'Your payment is safe and fully encrypted.',
  summaryDocNoticeTitle: 'No worries — you can upload your documents anytime later.',
  summaryDocNoticeDescription: 'After payment, your application will remain available in My Dashboard → Open Your Application → Upload Documents, where you can upload documents for each traveler whenever it’s convenient for you.',

  // Document Uploads
  driveCardTitle: 'Document Drive Link (for all travelers)',
  driveCardBadge: 'Optional',
  driveCardTooltip: 'You can continue to payment now and share the Google Drive link later from your application dashboard.',
  driveCardDescription: 'Upload all required and optional documents to Google Drive and share the folder link here. This link will be applicable for all travelers.',
  driveInputLabel: 'Google Drive Link',
  driveInputPlaceholder: 'https://drive.google.com/your-folder-link',
  driveGuideTitle: 'How to Share Folder Link',
  driveGuideStep1: 'Upload all required documents to your Google Drive folder.',
  driveGuideStep2: 'Right-click the folder and select Share > Share.',
  driveGuideStep3: 'Under General access, change Restricted to Anyone with the link.',
  driveGuideStep4: 'Make sure the role is set to Viewer.',
  driveGuideStep5: 'Click Copy link and paste it in the field below.',

  // Documents
  showRequiredDocs: true,
  requiredDocsHeading: 'Documents Required',
  requiredDocsDescription: 'These are the country documents required for this application.',
  showPassportUpload: true,
  passportUploadLabel: 'Passport Upload',
  uploadButtonText: 'Upload',
  previewButtonText: 'Preview',
  replaceButtonText: 'Replace File',
  removeButtonText: 'Remove',
  passportUploadedText: 'Passport uploaded',
  showOptionalDocs: true,
  optionalDocsHeading: 'Optional Documents',
  optionalDocsDescription: 'You can also attach other documents in the same Drive link.',
  showGDriveUpload: true,
};

const sanitizeStartApplicationPageCopy = (input = {}) => {
  const sanitized = {};
  for (const [key, defaultVal] of Object.entries(START_APPLICATION_PAGE_COPY_FALLBACK)) {
    if (typeof defaultVal === 'boolean') {
      if (typeof input[key] === 'boolean') {
        sanitized[key] = input[key];
      } else if (input[key] !== undefined) {
        sanitized[key] = input[key] === 'true' || input[key] === true || input[key] === 1;
      }
    } else {
      if (typeof input[key] === 'string') {
        sanitized[key] = input[key].trim();
      } else if (input[key] !== undefined) {
        sanitized[key] = String(input[key] || '').trim();
      }
    }
  }
  return sanitized;
};

const USER_PROFILE_PAGE_COPY_FALLBACK = {
  backToDashboardText: 'Back to Dashboard',
  profileActiveBadgeText: 'Profile Active',
  profileOverviewTabText: 'Profile & Overview',
  securityPrivacyTabText: 'Security & Privacy',
  editProfileButtonText: 'Edit Profile',
  saveChangesButtonText: 'Save Changes',
  cancelButtonText: 'Cancel',
  noEmailText: 'No email added',
  notAddedPhoneText: 'Not added',

  personalInfoTitle: 'Personal Information',
  fullNameLabel: 'Full Name',
  fullNamePlaceholder: 'Enter your full name',
  emailAddressLabel: 'Email Address',
  emailPlaceholder: 'Enter email address',
  emailHelperText: 'Email cannot be changed',
  mobileNumberLabel: 'Mobile Number',
  phonePlaceholder: 'Enter phone number',
  phoneHelperText: 'Use OTP verification to add or change your mobile number.',
  phoneOtpSelectHelperText: 'Choose a country code and enter a 10-digit mobile number.',
  phoneOtpEnterHelperText: 'Enter the OTP sent to this mobile number.',
  phoneOtpConfirmPrompt: 'Send an OTP to confirm this mobile number.',
  phoneCountrySearchPlaceholder: 'Search country',
  ageLabel: 'Age',
  agePlaceholder: 'Enter your age',
  genderLabel: 'Gender',
  genderPlaceholder: 'Select gender',
  genderOptionMale: 'Male',
  genderOptionFemale: 'Female',
  genderOptionOther: 'Other',
  addPhoneButtonText: 'Add mobile no.',
  changePhoneButtonText: 'Change mobile no.',
  sendOtpButtonText: 'Send OTP',
  phoneResendOtpText: 'Resend OTP',
  phoneVerifySaveButtonText: 'Verify & Save',

  accountOverviewTitle: 'Account Overview',
  memberSinceLabel: 'Member Since',
  accountEmailLabel: 'Email Address',
  accountPhoneLabel: 'Phone Number',
  accountStatusLabel: 'Account Status',
  accountStatusValue: 'Active',
  badgeAddedText: 'Added',
  badgeEmailAddedText: 'Added',
  badgePhoneAddedText: 'Added',
  badgeAddEmailText: 'Add email',
  badgeAddPhoneText: 'Add phone',

  securityTitle: 'Security',
  securityDescription: 'Keep your account secure with a strong password.',
  createPasswordDescription: 'Create a password so this account can also sign in with email and password.',
  changePasswordButtonText: 'Change Password',
  createPasswordButtonText: 'Create Password',
  currentPasswordFieldLabel: 'Current Password',
  createPasswordFieldLabel: 'Create Password',
  newPasswordFieldLabel: 'New Password',
  reenterPasswordFieldLabel: 'Re-enter Password',
  confirmNewPasswordFieldLabel: 'Confirm New Password',
  passwordRulesHelperText: 'Min 8 chars, 1 uppercase, 1 lowercase, 1 digit, 1 special char',
  securityCancelButtonText: 'Cancel',
  createPasswordSubmitText: 'Create Password',
  updatePasswordSubmitText: 'Update Password',

  deletionTitle: 'Account Deletion',
  deletionDescription: 'Permanently delete your account and all associated profile data.',
  deleteAccountButtonText: 'Delete Account',
  deleteModalTitle: 'Verify Your Identity',
  deleteModalSubtitle: 'For your security, please verify your identity before permanently deleting your account.',
  deleteConfirmTitle: 'Are you sure?',
  deleteConfirmSubtitle: 'This action cannot be undone. All your profile data, applications, and history will be permanently deleted.',
};

const sanitizeUserProfilePageCopy = (input = {}) => {
  const sanitized = {};
  for (const [key, defaultVal] of Object.entries(USER_PROFILE_PAGE_COPY_FALLBACK)) {
    if (typeof input[key] === 'string') {
      sanitized[key] = input[key].trim();
    } else if (input[key] !== undefined) {
      sanitized[key] = String(input[key] || '').trim();
    } else {
      sanitized[key] = defaultVal;
    }
  }
  return sanitized;
};

const USER_DASHBOARD_PAGE_COPY_FALLBACK = {
  // Header & Actions
  backToHomepageText: 'Back to Homepage',
  heroHeading: 'Your visa applications',
  overviewSubtitle: "Here's an overview of your visa applications.",
  myProfileButtonText: 'My Profile',
  newApplicationButtonText: 'New Application',
  signOutButtonText: 'Sign Out',

  // Your Account Card
  yourAccountTitle: 'YOUR ACCOUNT',
  emailLabel: 'Email',
  phoneLabel: 'Phone',
  emptyAccountPlaceholder: '—',

  // Summary Statistics Cards & Status Tabs
  totalApplicationsLabel: 'Total Applications',
  approvedLabel: 'Approved',
  underReviewLabel: 'Under Review',
  pendingActionLabel: 'Pending Action',

  // Urgent Action & All Caught Up Banner
  urgentNeedActionSingleText: 'application needs your action',
  urgentNeedActionPluralText: 'applications need your action',
  urgentMostUrgentPrefix: 'Most urgent:',
  urgentTravelPrefix: 'travel',
  urgentPayButtonPrefix: 'Pay',
  urgentUploadDocsButtonText: 'Upload docs',
  allCaughtUpTitle: 'You are all caught up',
  allCaughtUpSubtitle: 'No pending payments or missing documents right now.',

  // Received Visa Files Section
  receivedVisaFilesTitle: 'Received Visa Files',
  receivedVisaFilesEmptyText: 'Approved visa files sent by admin will appear here.',
  openFileButtonText: 'Open File',
  sentOnPrefix: 'Sent on',

  // My Applications Section & Filters
  myApplicationsTitle: 'My Applications',
  searchCountryPlaceholder: 'Search country...',
  travelDateRangePlaceholder: 'Travel date range',
  sortTravelDateLabel: 'Travel date',
  sortRecentlyAppliedLabel: 'Recently applied',
  allStatusFilterLabel: 'All Status',
  docPendingFilterLabel: 'Doc Pending',
  uploadDriveLinkFilterLabel: 'Upload Drive Link',
  underReviewFilterLabel: 'Under Review',
  approvedFilterLabel: 'Approved',
  rejectedFilterLabel: 'Rejected',
  noApplicationsFoundText: 'No applications found.',
  startNewApplicationButtonText: 'Start New Application',

  // Application Card & Progress Bar
  pendingPaymentChipText: 'Pending payment',
  documentsPendingChipText: 'Documents pending',
  appIdLabel: 'App ID:',
  appliedLabel: 'Applied:',
  travelLabel: 'Travel:',
  documentsUploadedText: 'Documents uploaded',
  noDocumentsText: 'No documents',
  passportUploadedText: 'Passport uploaded',
  noPassportText: 'No passport',
  driveLinkAddedText: 'Drive link added',
  noDriveLinkText: 'No drive link',
  govFeeLabel: 'Government Fee',
  serviceFeeLabel: 'Our Service Fee',
  gstLabel: 'GST',
  totalAmountLabel: 'Total Amount',
  travelDatePassedText: 'Travel date passed',
  uploadDocumentsButtonText: 'Upload documents',
  downloadVisaButtonText: 'Download visa',
  viewButtonText: 'View',
  expiredDateSubtitle: 'Update your travel date before completing payment.',
  updateTravelDateButtonText: 'Update travel date',
  stepAppliedLabel: 'Applied',
  stepPaymentLabel: 'Payment',
  stepDocumentsLabel: 'Documents',
  stepReviewLabel: 'Review',
  stepVisaLabel: 'Visa',

  // Application Details Page Specific Copy (common fields above auto-sync with this page)
  detailsBackToAppsText: 'Back to applications',
  detailsEyebrowText: 'Application Details',
  detailsPendingUploadDocText: 'Pending Upload Doc',
  detailsDestinationLabel: 'Destination',
  detailsVisaTypeLabel: 'Visa Type',
  detailsAppIdLabel: 'Application ID',
  detailsAppliedOnLabel: 'Applied On',
  detailsTravelDateLabel: 'Travel Date',
  detailsReturnDateLabel: 'Return Date',
  detailsNotSpecifiedText: 'Not specified',
  detailsPaymentStatusLabel: 'Payment Status',
  detailsPaymentCompletedText: 'Completed',
  detailsTransactionIdLabel: 'Transaction ID',
  detailsPaymentMethodLabel: 'Payment Method',
  detailsTravellersLabel: 'Travellers',
  detailsAmountPaidLabel: 'Amount paid',
  detailsAmountDueLabel: 'Amount due',
  detailsDownloadReceiptText: 'Download receipt',
  detailsOpenVisaFileText: 'Open Visa File',
  detailsTermsPrefixText: 'I agree to the',
  detailsTermsLinkText: 'Terms & Conditions',
  detailsTermsSuffixText: 'and understand that the amount above covers service charges only.',
  detailsProceedToPaymentText: 'Proceed to Payment',
  detailsVisaBannerEyebrow: 'Visa Approved & Received',
  detailsVisaBannerTitle: 'Your approved visa is ready',
  detailsPreviewButtonText: 'Preview',
  detailsProgressTitle: 'Application progress',
  detailsTravelerTitle: 'Traveler Details',
  detailsPassportsUploadedSuffix: 'passports uploaded',
  detailsAddTravelerText: 'Add traveler',
  detailsTravelerVisaApprovedText: 'Visa Approved',
  detailsTravelerSubmittedText: 'Submitted',
  detailsTravelerDocsSubmittedText: 'Docs submitted',
  detailsUploadPassportText: 'Upload passport',
  detailsRemoveButtonText: 'Remove',
  detailsReuploadButtonText: 'Re-upload',
  detailsUploadDocsPrefix: 'Upload docs',
  detailsDocsReadyPrefix: 'Docs ready',
  detailsHideDocsPrefix: 'Hide docs',
  detailsReplaceButtonText: 'Replace',
  detailsDriveTitle: 'Documents & Google Drive',
  detailsDriveSubtitle: 'One shared folder for all travelers',
  detailsDriveSubtitlePrefix: 'One shared Drive folder for all',
  detailsChecklistTitle: 'Documents Checklist',
  detailsChecklistSubtitle: 'Required & optional documents for all travelers',
  detailsDriveAlertHighlight: 'Documents are not uploaded on this page.',
  detailsDriveAlertBody: 'Add them to your Google Drive folder, then',
  detailsDriveAlertBold: 'upload the folder link in Step 2 below.',
  detailsDriveGoToStep2Text: 'Go to step 2',
  detailsDriveLinkSavedChip: 'Link saved',
  detailsDriveLinkNeededChip: 'Link needed',
  detailsDriveStep1Title: 'Add these documents to your Drive folder',
  detailsDriveStep1Subtitle: 'Create one folder in your Google Drive and add these files in it for every traveler. Name files like Aarav_BirthCertificate.pdf.',
  detailsDriveSameFolderNote: 'Required and optional documents go in the same Drive folder.',
  detailsDriveTipText: 'Tip: name files with the traveler\'s name (for example Aarav_Aadhaar.pdf) and set sharing to "Anyone with the link can view".',
  detailsDriveStep2Title: 'Upload your Drive folder link here',
  detailsDriveStep2Subtitle: 'Paste the link of your Drive folder in the box below. First make sure the folder is shared with this setting:',
  detailsDriveSetSharingLabel: 'Set sharing to',
  detailsDriveSharingAccessBadge: 'Anyone with the link',
  detailsDriveSharingRoleBadge: 'Viewer',
  detailsSavedLabel: 'Saved',
  detailsActionNeededLabel: 'Action needed',
  detailsDriveSavedConfirmText: 'Google Drive link saved',
  detailsDriveInputPlaceholder: 'https://drive.google.com/drive/folders/…',
  detailsPasteButtonText: 'Paste',
  detailsSaveLinkButtonText: 'Save link',
  detailsUpdateLinkButtonText: 'Update link',
  detailsDriveDashboardLaterNote: 'You can also add this link later from your application dashboard.',
  detailsDriveGuideTitle: 'How to share your documents',
  detailsDriveGuideStep1: 'Create one folder in your Google Drive.',
  detailsDriveGuideStep2: 'Upload every document listed in step 1 for each traveler, with the traveler\'s name in the file name.',
  detailsDriveGuideStep3: 'Right-click the folder, choose Share, and select Anyone with the link.',
  detailsDriveGuideStep4: 'Set the role to Viewer, click Copy link and paste it in step 2.',
  detailsDriveGuideGeneralAccessLabel: 'General access',
  detailsDriveGuideRestrictedLabel: 'Restricted',
  detailsDriveGuideFooterNote: 'Use the link of the folder, not of a single file.',
  detailsFurtherInfoTitle: 'Further information',
  detailsMessageLabel: 'Message for our team (optional)',
  detailsMessagePlaceholder: 'Special requests, travel context, document explanations',
  detailsSaveMessageButtonText: 'Save message',
  detailsSavedMessageTitle: 'Saved message for our team',
};

const sanitizeUserDashboardPageCopy = (input = {}) => {
  const sanitized = {};
  for (const [key, defaultVal] of Object.entries(USER_DASHBOARD_PAGE_COPY_FALLBACK)) {
    if (typeof input[key] === 'string') {
      sanitized[key] = input[key].trim();
    } else if (input[key] !== undefined) {
      sanitized[key] = String(input[key] || '').trim();
    } else {
      sanitized[key] = defaultVal;
    }
  }
  return sanitized;
};

const SEO_UPLOADS_DIR = path.join(__dirname, '..', 'uploads', 'seo');
if (!fs.existsSync(SEO_UPLOADS_DIR)) {
  fs.mkdirSync(SEO_UPLOADS_DIR, { recursive: true });
}

const removeExistingSeoAsset = (filename) => {
  const target = path.join(SEO_UPLOADS_DIR, filename);
  if (fs.existsSync(target)) {
    fs.unlinkSync(target);
  }
};

const compressBase64LogoIfNeeded = async (rawLogo) => {
  const trimmed = String(rawLogo || '').trim();
  if (!trimmed.startsWith('data:image/')) return trimmed;
  // Skip SVG data URLs (already vector) or already-small logos (< 40 KB)
  if (trimmed.startsWith('data:image/svg+xml') || trimmed.length < 40 * 1024) {
    return trimmed;
  }
  const match = trimmed.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/);
  if (!match) return trimmed;
  try {
    const inputBuf = Buffer.from(match[1], 'base64');
    const outputBuf = await sharp(inputBuf)
      .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();
    if (outputBuf.length < inputBuf.length) {
      return `data:image/webp;base64,${outputBuf.toString('base64')}`;
    }
    return trimmed;
  } catch {
    return trimmed;
  }
};

const saveSeoFaviconAssets = async (file) => {
  const pipeline = sharp(file.buffer).flatten({ background: '#ffffff' });
  const pngOpts = { compressionLevel: 9, palette: true, quality: 85 };
  const favicon32Buffer = await pipeline.clone().resize(32, 32).png(pngOpts).toBuffer();
  const favicon192Buffer = await pipeline.clone().resize(192, 192).png(pngOpts).toBuffer();
  const appleTouchBuffer = await pipeline.clone().resize(180, 180).png(pngOpts).toBuffer();

  const files = {
    faviconUrl: 'favicon.ico',
    favicon32Url: 'favicon-32x32.png',
    favicon192Url: 'favicon-192x192.png',
    appleTouchIconUrl: 'apple-touch-icon.png',
  };

  Object.values(files).forEach(removeExistingSeoAsset);

  const uploadOrDataUri = async (buf, filename, mimeType) => {
    try {
      return await uploadToFirebase(buf, filename, mimeType, {
        folder: 'seo',
        allowLocalFallback: false,
      });
    } catch {
      return `data:${mimeType};base64,${buf.toString('base64')}`;
    }
  };

  const [seoFaviconUrl, seoFavicon32Url, seoFavicon192Url, seoAppleTouchIconUrl] = await Promise.all([
    uploadOrDataUri(favicon32Buffer, files.faviconUrl, 'image/png'),
    uploadOrDataUri(favicon32Buffer, files.favicon32Url, 'image/png'),
    uploadOrDataUri(favicon192Buffer, files.favicon192Url, 'image/png'),
    uploadOrDataUri(appleTouchBuffer, files.appleTouchIconUrl, 'image/png'),
  ]);

  return {
    seoFaviconUrl,
    seoFavicon32Url,
    seoFavicon192Url,
    seoAppleTouchIconUrl,
  };
};

const withDefaultVisibility = (item) => ({
  ...item,
  showInAllActiveCountries: item?.showInAllActiveCountries !== false,
  selectedCountries: normalizeCountryIdList(item?.selectedCountries),
});

/**
 * Admin saves one settings card at a time. The client always sends keys for that card;
 * password inputs often arrive as "" even though Mongo already has the secret (browser
 * state, tab order, or a refetch race). Never wipe an existing stored value when the
 * incoming trimmed string is empty — only a non-empty value replaces it.
 * @param {Record<string, unknown>} doc
 * @param {string} path
 * @param {unknown} incoming
 */
const assignSecretUnlessEmpty = (doc, path, incoming) => {
  if (incoming === undefined) return;
  const next = String(incoming ?? '').trim();
  if (next && !next.startsWith('********')) doc[path] = next;
};

const sanitizeIncludedItemsList = (arr) =>
  Array.isArray(arr)
    ? arr
        .map((item) => {
          if (typeof item === 'string') {
            return {
              title: item.trim(),
              description: '',
              icon: '',
              color: 'blue',
              showInAllActiveCountries: true,
              selectedCountries: [],
            };
          }

          return {
            title: String(item?.title ?? '').trim(),
            description: String(item?.description ?? '').trim(),
            icon: String(item?.icon ?? '').trim(),
            color: String(item?.color ?? 'blue').trim() || 'blue',
            showInAllActiveCountries: item?.showInAllActiveCountries !== false,
            selectedCountries: normalizeCountryIdList(item?.selectedCountries),
          };
        })
        .filter((item) => item.title)
    : [];

const normalizeCountryIdList = (list) =>
  Array.isArray(list)
    ? list.map((item) => String(item ?? '').trim()).filter(Boolean)
    : [];

const sanitizeVisibility = (item) => ({
  showInAllActiveCountries: item?.showInAllActiveCountries !== false,
  selectedCountries: normalizeCountryIdList(item?.selectedCountries),
});

const sanitizeVisibleTextList = (arr, key = 'text') =>
  Array.isArray(arr)
    ? arr
        .map((item) => {
          if (typeof item === 'string') {
            const text = String(item).trim();
            return text
              ? {
                  [key]: text,
                  showInAllActiveCountries: true,
                  selectedCountries: [],
                }
              : null;
          }
          const text = String(item?.[key] ?? item?.text ?? '').trim();
          if (!text) return null;
          return {
            [key]: text,
            ...sanitizeVisibility(item),
          };
        })
        .filter(Boolean)
    : [];

const sanitizeFaqList = (arr) =>
  Array.isArray(arr)
    ? arr
        .map((item) => {
          const question = String(item?.question ?? '').trim();
          const answer = String(item?.answer ?? '').trim();
          return question && answer
            ? {
                question,
                answer,
                ...sanitizeVisibility(item),
              }
            : null;
        })
        .filter(Boolean)
    : [];

const sanitizeHowItWorksList = (arr) =>
  Array.isArray(arr)
    ? arr
        .map((item) => {
          const title = String(item?.title ?? '').trim();
          const description = String(item?.description ?? '').trim();
          return title && description
            ? {
                title,
                description,
                ...sanitizeVisibility(item),
              }
            : null;
        })
        .filter(Boolean)
    : [];

const sanitizeGlobalRequiredDocumentList = (arr) =>
  Array.isArray(arr)
    ? arr
        .map((item) => {
          if (typeof item === 'string') {
            const key = String(item).trim();
            return key
              ? { key, showInAllActiveCountries: true, selectedCountries: [] }
              : null;
          }
          const key = String(item?.key ?? '').trim();
          return key
            ? {
                key,
                ...sanitizeVisibility(item),
              }
            : null;
        })
        .filter(Boolean)
    : [];

const sanitizeLandingHeroHighlights = (arr) => {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((item) => ({
      icon: String(item?.icon ?? '').trim(),
      title: String(item?.title ?? '').trim(),
      body: String(item?.body ?? '').trim(),
    }))
    .filter((item) => item.icon || item.title || item.body)
    .slice(0, 4);
};

const normalizeSettingsUpdatePayload = (body = {}) => ({
  ...body,
  gstEnabled:
    body.gstEnabled === undefined
      ? undefined
      : body.gstEnabled === false || body.gstEnabled === 'false'
        ? false
        : true,
  gstRate:
    body.gstRate === undefined
      ? undefined
      : Number(String(body.gstRate || '0').trim()),
  destinationWhyBookNow:
    body.destinationWhyBookNow === undefined
      ? undefined
      : sanitizeVisibleTextList(body.destinationWhyBookNow, 'text'),
  destinationIncludedItems:
    body.destinationIncludedItems === undefined
      ? undefined
      : sanitizeIncludedItemsList(body.destinationIncludedItems),
  destinationFaqs:
    body.destinationFaqs === undefined
      ? undefined
      : sanitizeFaqList(body.destinationFaqs),
  destinationHowItWorks:
    body.destinationHowItWorks === undefined
      ? undefined
      : sanitizeHowItWorksList(body.destinationHowItWorks),
  destinationVisaRequirements:
    body.destinationVisaRequirements === undefined
      ? undefined
      : sanitizeVisibleTextList(body.destinationVisaRequirements, 'text'),
  landingHeroHighlights:
    body.landingHeroHighlights === undefined
      ? undefined
      : sanitizeLandingHeroHighlights(body.landingHeroHighlights),
  heroSearchPlaceholder:
    body.heroSearchPlaceholder === undefined
      ? undefined
      : String(body.heroSearchPlaceholder || '').trim(),
  navbarSearchPlaceholder:
    body.navbarSearchPlaceholder === undefined
      ? undefined
      : String(body.navbarSearchPlaceholder || '').trim(),
  popularCountries:
    body.popularCountries === undefined
      ? undefined
      : Array.isArray(body.popularCountries)
        ? body.popularCountries.map(s => String(s || '').trim()).filter(Boolean)
        : ["USA", "UK", "EU Schengen", "Dubai", "Japan"],
  destinationVisaInfo: body.destinationVisaInfo,
  destinationSectionHeadings:
    body.destinationSectionHeadings === undefined
      ? undefined
      : {
          howItWorksHeading: typeof body.destinationSectionHeadings?.howItWorksHeading === 'string' ? body.destinationSectionHeadings.howItWorksHeading.trim() : undefined,
          whyBookNowHeading: typeof body.destinationSectionHeadings?.whyBookNowHeading === 'string' ? body.destinationSectionHeadings.whyBookNowHeading.trim() : undefined,
          whyBookNowColWeProvides: typeof body.destinationSectionHeadings?.whyBookNowColWeProvides === 'string' ? body.destinationSectionHeadings.whyBookNowColWeProvides.trim() : undefined,
          whyBookNowColOthers: typeof body.destinationSectionHeadings?.whyBookNowColOthers === 'string' ? body.destinationSectionHeadings.whyBookNowColOthers.trim() : undefined,
          visaRequirementsHeading: typeof body.destinationSectionHeadings?.visaRequirementsHeading === 'string' ? body.destinationSectionHeadings.visaRequirementsHeading.trim() : undefined,
          visaRequirementsSubtitle: typeof body.destinationSectionHeadings?.visaRequirementsSubtitle === 'string' ? body.destinationSectionHeadings.visaRequirementsSubtitle.trim() : undefined,
          visaRequirementsNote: typeof body.destinationSectionHeadings?.visaRequirementsNote === 'string' ? body.destinationSectionHeadings.visaRequirementsNote.trim() : undefined,
          documentsBadge: typeof body.destinationSectionHeadings?.documentsBadge === 'string' ? body.destinationSectionHeadings.documentsBadge.trim() : undefined,
          documentsHeading: typeof body.destinationSectionHeadings?.documentsHeading === 'string' ? body.destinationSectionHeadings.documentsHeading.trim() : undefined,
          documentsSubtitle: typeof body.destinationSectionHeadings?.documentsSubtitle === 'string' ? body.destinationSectionHeadings.documentsSubtitle.trim() : undefined,
          whatsIncludedHeading: typeof body.destinationSectionHeadings?.whatsIncludedHeading === 'string' ? body.destinationSectionHeadings.whatsIncludedHeading.trim() : undefined,
          whatsIncludedSubtitle: typeof body.destinationSectionHeadings?.whatsIncludedSubtitle === 'string' ? body.destinationSectionHeadings.whatsIncludedSubtitle.trim() : undefined,
          faqsHeading: typeof body.destinationSectionHeadings?.faqsHeading === 'string' ? body.destinationSectionHeadings.faqsHeading.trim() : undefined,
        },
  startApplicationPageCopy:
    body.startApplicationPageCopy === undefined
      ? undefined
      : sanitizeStartApplicationPageCopy(body.startApplicationPageCopy),
  userProfilePageCopy:
    body.userProfilePageCopy === undefined
      ? undefined
      : sanitizeUserProfilePageCopy(body.userProfilePageCopy),
  userDashboardPageCopy:
    body.userDashboardPageCopy === undefined
      ? undefined
      : sanitizeUserDashboardPageCopy(body.userDashboardPageCopy),
  paymentSummaryPageConfig:
    body.paymentSummaryPageConfig === undefined
      ? undefined
      : sanitizePaymentSummaryPageConfig(body.paymentSummaryPageConfig),
  showPopularCountries:
    body.showPopularCountries === undefined
      ? undefined
      : body.showPopularCountries === false || body.showPopularCountries === 'false'
        ? false
        : true,
  allowedFileFormats:
    body.allowedFileFormats === undefined
      ? undefined
      : Array.isArray(body.allowedFileFormats)
        ? body.allowedFileFormats.map((s) => String(s || "").toLowerCase().trim()).filter(Boolean)
        : ["pdf", "jpg", "jpeg", "png"],
  footerBrandPrimaryText:
    body.footerBrandPrimaryText === undefined
      ? undefined
      : String(body.footerBrandPrimaryText || '').trim(),
  footerBrandAccentText:
    body.footerBrandAccentText === undefined
      ? undefined
      : String(body.footerBrandAccentText || '').trim(),
  footerDescription:
    body.footerDescription === undefined
      ? undefined
      : String(body.footerDescription || '').trim(),
  footerCopyrightText:
    body.footerCopyrightText === undefined
      ? undefined
      : String(body.footerCopyrightText || '').trim(),
  seoWebsiteTitle:
    body.seoWebsiteTitle === undefined
      ? undefined
      : String(body.seoWebsiteTitle || '').trim(),
  seoMetaDescription:
    body.seoMetaDescription === undefined
      ? undefined
      : String(body.seoMetaDescription || '').trim(),
  seoMetaKeywords:
    body.seoMetaKeywords === undefined
      ? undefined
      : String(body.seoMetaKeywords || '').trim(),
  seoHomepageTitle:
    body.seoHomepageTitle === undefined
      ? undefined
      : String(body.seoHomepageTitle || '').trim(),
  seoHomepageDescription:
    body.seoHomepageDescription === undefined
      ? undefined
      : String(body.seoHomepageDescription || '').trim(),
  seoOpenGraphTitle:
    body.seoOpenGraphTitle === undefined
      ? undefined
      : String(body.seoOpenGraphTitle || '').trim(),
  seoOpenGraphDescription:
    body.seoOpenGraphDescription === undefined
      ? undefined
      : String(body.seoOpenGraphDescription || '').trim(),
  seoTwitterTitle:
    body.seoTwitterTitle === undefined
      ? undefined
      : String(body.seoTwitterTitle || '').trim(),
  seoTwitterDescription:
    body.seoTwitterDescription === undefined
      ? undefined
      : String(body.seoTwitterDescription || '').trim(),
  seoCanonicalUrl:
    body.seoCanonicalUrl === undefined
      ? undefined
      : normalizeUrl(body.seoCanonicalUrl, DEFAULT_SITE_URL),
  seoRobotsIndex:
    body.seoRobotsIndex === undefined
      ? undefined
      : body.seoRobotsIndex === false || body.seoRobotsIndex === 'false'
        ? false
        : true,
  seoSitemapUrl:
    body.seoSitemapUrl === undefined
      ? undefined
      : normalizeUrl(body.seoSitemapUrl, `${DEFAULT_SITE_URL}/sitemap.xml`),
});

/**
 * @route   GET /api/admin/settings
 * @desc    Get global settings (Admin only)
 * @access  Private (Admin)
 */
const getSettings = async (req, res) => {
  try {
    const settings = await loadSettingsDocument();
    res.json({ success: true, settings: sanitizeSettingsForAdminResponse(settings, req.adminAccess) });
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ success: false, message: 'Server error fetching settings' });
  }
};

/**
 * @route   PUT /api/admin/settings
 * @desc    Update global settings (Admin only)
 * @access  Private (Admin)
 */
const updateSettings = async (req, res) => {
  try {
    const safePayload = normalizeSettingsUpdatePayload(req.body);
    const {
      razorpayKeyId,
      razorpayKeySecret,
      firebaseApiKey,
      firebaseAuthDomain,
      firebaseProjectId,
      googleClientId,
      googleClientSecret,
      firebaseStorageBucket,
      firebaseMessagingSenderId,
      firebaseAppId,
      sms91AuthKey,
      sms91TemplateId,
      sms91OtpLength,
      smtpEmailUser,
      smtpEmailPass,
      smtpFromEmail,
      smtpEmailService,
      enableGDriveUpload,
      enableFileUpload,
      showTravelerDetails,
      allowedFileFormats,
      customerChatEnabled,
      customerChatMode,
      customerChatLink,
      customerChatTitle,
      customerChatDescription,
      customerChatHeaderTitle,
      customerChatHeaderSubtitle,
      customerChatQuickTabs,
      frontendTheme,
      frontendThemePresets,
      frontendTypography,
      navbarLogo,
      navbarLogoHeight,
      navbarLogoOffsetX,
      footerLogo,
      footerLogoHeight,
      footerLogoOffsetX,
      footerBrandPrimaryText,
      footerBrandAccentText,
      footerDescription,
      footerShowSupportedBy,
      footerSupportedByText,
      footerSupportedByLink,
      footerCopyrightText,
      seoWebsiteTitle,
      seoMetaDescription,
      seoMetaKeywords,
      seoHomepageTitle,
      seoHomepageDescription,
      seoOpenGraphTitle,
      seoOpenGraphDescription,
      seoTwitterTitle,
      seoTwitterDescription,
      seoCanonicalUrl,
      seoRobotsIndex,
      seoSitemapUrl,
      whatsappTemplate,
      hideWhatsAppSection,
      unsplashAccessKey,
      unsplashSecretKey,
      unsplashApplicationId,
      showRequiredDocuments,
      showVisaRequirements,
      gstEnabled,
      gstRate,
      destinationWhyBookNow,
      destinationIncludedItems,
      destinationFaqs,
      destinationHowItWorks,
      destinationVisaRequirements,
      landingHeroHighlights,
      heroSearchPlaceholder,
      navbarSearchPlaceholder,
      popularCountries,
      showPopularCountries,
      destinationVisaInfo,
      destinationSectionHeadings,
      startApplicationPageCopy,
      userProfilePageCopy,
      userDashboardPageCopy,
      paymentSummaryPageConfig,
      backupEmail,
      backupFrequencyDays,
    } = safePayload;
    console.log('Admin updating settings:', {
      razorpayKeyId,
      razorpayKeySecret: razorpayKeySecret ? '***' : '',
      firebaseProjectId,
      googleClientId,
      googleClientSecret: googleClientSecret ? '***' : '',
      firebaseApiKey: firebaseApiKey ? '***' : '',
      sms91AuthKey: sms91AuthKey ? '***' : '',
      sms91TemplateId,
      unsplashAccessKey: unsplashAccessKey ? '***' : '',
      unsplashSecretKey: unsplashSecretKey ? '***' : '',
      unsplashApplicationId: unsplashApplicationId || '',
      footerBrandPrimaryText: footerBrandPrimaryText || '',
      footerBrandAccentText: footerBrandAccentText || '',
    });
    
    const settings = await loadSettingsDocument();
    const beforeSettingsSnapshot = settings.toObject ? JSON.parse(JSON.stringify(settings.toObject())) : {};
    
    if (razorpayKeyId !== undefined) settings.razorpayKeyId = String(razorpayKeyId || '').trim();
    assignSecretUnlessEmpty(settings, 'razorpayKeySecret', razorpayKeySecret);
    assignSecretUnlessEmpty(settings, 'firebaseApiKey', firebaseApiKey);
    if (firebaseAuthDomain !== undefined) settings.firebaseAuthDomain = String(firebaseAuthDomain || '').trim();
    if (firebaseProjectId !== undefined) settings.firebaseProjectId = String(firebaseProjectId || '').trim();
    if (googleClientId !== undefined) settings.googleClientId = String(googleClientId || '').trim();
    assignSecretUnlessEmpty(settings, 'googleClientSecret', googleClientSecret);
    if (firebaseStorageBucket !== undefined) settings.firebaseStorageBucket = String(firebaseStorageBucket || '').trim();
    if (firebaseMessagingSenderId !== undefined) settings.firebaseMessagingSenderId = String(firebaseMessagingSenderId || '').trim();
    assignSecretUnlessEmpty(settings, 'firebaseAppId', firebaseAppId);
    assignSecretUnlessEmpty(settings, 'sms91AuthKey', sms91AuthKey);
    assignSecretUnlessEmpty(settings, 'sms91TemplateId', sms91TemplateId);
    if (sms91OtpLength !== undefined) {
      const normalizedOtpLength = String(sms91OtpLength || '6').trim();
      settings.sms91OtpLength = ['4', '6'].includes(normalizedOtpLength) ? normalizedOtpLength : '6';
    }
    if (smtpEmailUser !== undefined) settings.smtpEmailUser = String(smtpEmailUser || '').trim();
    assignSecretUnlessEmpty(settings, 'smtpEmailPass', smtpEmailPass);
    if (smtpFromEmail !== undefined) settings.smtpFromEmail = String(smtpFromEmail || '').trim();
    if (smtpEmailService !== undefined) {
      settings.smtpEmailService = String(smtpEmailService || '').trim();
    }
    if (backupEmail !== undefined) {
      settings.backupEmail = String(backupEmail || '').trim();
    }
    if (backupFrequencyDays !== undefined) {
      const parsedDays = Number(backupFrequencyDays);
      if (Number.isFinite(parsedDays) && parsedDays >= 1 && parsedDays <= 365) {
        settings.backupFrequencyDays = Math.floor(parsedDays);
      }
    }
    if (enableGDriveUpload !== undefined) {
      settings.enableGDriveUpload = Boolean(enableGDriveUpload);
      if (settings.startApplicationPageCopy) {
        settings.startApplicationPageCopy.showGDriveUpload = Boolean(enableGDriveUpload);
      }
    }
    if (enableFileUpload !== undefined) settings.enableFileUpload = Boolean(enableFileUpload);
    if (showTravelerDetails !== undefined) settings.showTravelerDetails = Boolean(showTravelerDetails);
    if (allowedFileFormats !== undefined) {
      settings.allowedFileFormats = Array.isArray(allowedFileFormats)
        ? allowedFileFormats.map(s => String(s || '').toLowerCase().trim()).filter(Boolean)
        : ["pdf", "jpg", "jpeg", "png"];
    }
    if (customerChatEnabled !== undefined) settings.customerChatEnabled = Boolean(customerChatEnabled);
    if (customerChatMode !== undefined) settings.customerChatMode = String(customerChatMode || '').trim() || 'external_link';
    if (customerChatLink !== undefined) settings.customerChatLink = String(customerChatLink || '').trim();
    if (customerChatTitle !== undefined) settings.customerChatTitle = String(customerChatTitle || '').trim();
    if (customerChatDescription !== undefined) settings.customerChatDescription = String(customerChatDescription || '').trim();
    if (customerChatHeaderTitle !== undefined) settings.customerChatHeaderTitle = String(customerChatHeaderTitle || '').trim();
    if (customerChatHeaderSubtitle !== undefined) settings.customerChatHeaderSubtitle = String(customerChatHeaderSubtitle || '').trim();
    if (Array.isArray(customerChatQuickTabs)) {
      const allowedActions = new Set([
        'application_status',
        'required_documents',
        'refund_policy',
        'human_support',
        'custom_reply',
      ]);
      settings.customerChatQuickTabs = customerChatQuickTabs
        .map((tab) => ({
          label: String(tab?.label || '').trim(),
          actionType: allowedActions.has(String(tab?.actionType || '').trim())
            ? String(tab.actionType).trim()
            : 'custom_reply',
          replyText: String(tab?.replyText || '').trim(),
        }))
        .filter((tab) => tab.label.length > 0);
    }
    if (frontendTheme && typeof frontendTheme === 'object') {
      const sanitizeHex = (val, fallback) => {
        const s = String(val || '').trim();
        return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
      };
      const clampNum = (val, min, max, fallback) => {
        const n = Number(val);
        if (!Number.isFinite(n)) return fallback;
        return Math.min(max, Math.max(min, Math.round(n)));
      };
      const inSrc = frontendTheme.innerShadow || {};
      const outSrc = frontendTheme.outerShadow || {};
      settings.frontendTheme = {
        preset: String(frontendTheme.preset || 'custom').trim() || 'custom',
        bg: sanitizeHex(frontendTheme.bg, '#EEDFC7'),
        surfaceBg: sanitizeHex(frontendTheme.surfaceBg, '#D9CCB4'),
        ink: sanitizeHex(frontendTheme.ink, '#2D2B22'),
        muted: sanitizeHex(frontendTheme.muted, '#6E6A59'),
        accent: sanitizeHex(frontendTheme.accent, '#607938'),
        buttonText: sanitizeHex(frontendTheme.buttonText, '#FFFFFF'),
        innerShadow: {
          intensity: clampNum(inSrc.intensity, 0, 200, 100),
          feather: clampNum(inSrc.feather, 0, 24, 7),
          distance: clampNum(inSrc.distance, 0, 12, 3),
          spread: clampNum(inSrc.spread, -4, 8, 0),
        },
        outerShadow: {
          intensity: clampNum(outSrc.intensity, 0, 200, 100),
          feather: clampNum(outSrc.feather, 0, 32, 12),
          distance: clampNum(outSrc.distance, 0, 16, 4),
          spread: clampNum(outSrc.spread, -4, 10, 0),
        },
      };
    }
    if (Array.isArray(frontendThemePresets)) {
      const sanitizeHex = (val, fallback) => {
        const s = String(val || '').trim();
        return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
      };
      const clampNum = (val, min, max, fallback) => {
        const n = Number(val);
        if (!Number.isFinite(n)) return fallback;
        return Math.min(max, Math.max(min, Math.round(n)));
      };
      settings.frontendThemePresets = frontendThemePresets
        .slice(0, 24)
        .map((item, idx) => ({
          preset: String(item?.preset || `custom-${Date.now()}-${idx}`).trim(),
          name: String(item?.name || '').trim().slice(0, 48),
          bg: sanitizeHex(item?.bg, '#EEDFC7'),
          surfaceBg: sanitizeHex(item?.surfaceBg, '#D9CCB4'),
          ink: sanitizeHex(item?.ink, '#2D2B22'),
          muted: sanitizeHex(item?.muted, '#6E6A59'),
          accent: sanitizeHex(item?.accent, '#607938'),
          buttonText: sanitizeHex(item?.buttonText, '#FFFFFF'),
          innerShadow: {
            intensity: clampNum(item?.innerShadow?.intensity, 0, 200, 100),
            feather: clampNum(item?.innerShadow?.feather, 0, 24, 7),
            distance: clampNum(item?.innerShadow?.distance, 0, 12, 3),
            spread: clampNum(item?.innerShadow?.spread, -4, 8, 0),
          },
          outerShadow: {
            intensity: clampNum(item?.outerShadow?.intensity, 0, 200, 100),
            feather: clampNum(item?.outerShadow?.feather, 0, 32, 12),
            distance: clampNum(item?.outerShadow?.distance, 0, 16, 4),
            spread: clampNum(item?.outerShadow?.spread, -4, 10, 0),
          },
        }))
        .filter((item) => item.name.length > 0 && item.preset.length > 0);
    }
    if (frontendTypography && typeof frontendTypography === 'object') {
      settings.frontendTypography = sanitizeFrontendTypography(frontendTypography);
    }
    if (navbarLogo !== undefined) settings.navbarLogo = await compressBase64LogoIfNeeded(navbarLogo);
    if (navbarLogoHeight !== undefined) {
      const h = Number(navbarLogoHeight);
      if (Number.isFinite(h)) settings.navbarLogoHeight = Math.min(96, Math.max(24, Math.round(h)));
    }
    if (navbarLogoOffsetX !== undefined) {
      const ox = Number(navbarLogoOffsetX);
      if (Number.isFinite(ox)) settings.navbarLogoOffsetX = Math.min(120, Math.max(-120, Math.round(ox)));
    }
    if (footerLogo !== undefined) settings.footerLogo = await compressBase64LogoIfNeeded(footerLogo);
    if (footerLogoHeight !== undefined) {
      const h = Number(footerLogoHeight);
      if (Number.isFinite(h)) settings.footerLogoHeight = Math.min(110, Math.max(24, Math.round(h)));
    }
    if (footerLogoOffsetX !== undefined) {
      const ox = Number(footerLogoOffsetX);
      if (Number.isFinite(ox)) settings.footerLogoOffsetX = Math.min(120, Math.max(-120, Math.round(ox)));
    }
    if (footerBrandPrimaryText !== undefined) settings.footerBrandPrimaryText = String(footerBrandPrimaryText || '').trim();
    if (footerBrandAccentText !== undefined) settings.footerBrandAccentText = String(footerBrandAccentText || '').trim();
    if (footerDescription !== undefined) settings.footerDescription = String(footerDescription || '').trim();
    if (footerShowSupportedBy !== undefined) settings.footerShowSupportedBy = Boolean(footerShowSupportedBy);
    if (footerSupportedByText !== undefined) settings.footerSupportedByText = String(footerSupportedByText || '').trim();
    if (footerSupportedByLink !== undefined) settings.footerSupportedByLink = String(footerSupportedByLink || '').trim();
    if (footerCopyrightText !== undefined) settings.footerCopyrightText = String(footerCopyrightText || '').trim();
    if (seoWebsiteTitle !== undefined) settings.seoWebsiteTitle = String(seoWebsiteTitle || '').trim();
    if (seoMetaDescription !== undefined) settings.seoMetaDescription = String(seoMetaDescription || '').trim();
    if (seoMetaKeywords !== undefined) settings.seoMetaKeywords = String(seoMetaKeywords || '').trim();
    if (seoHomepageTitle !== undefined) settings.seoHomepageTitle = String(seoHomepageTitle || '').trim();
    if (seoHomepageDescription !== undefined) settings.seoHomepageDescription = String(seoHomepageDescription || '').trim();
    if (seoOpenGraphTitle !== undefined) settings.seoOpenGraphTitle = String(seoOpenGraphTitle || '').trim();
    if (seoOpenGraphDescription !== undefined) settings.seoOpenGraphDescription = String(seoOpenGraphDescription || '').trim();
    if (seoTwitterTitle !== undefined) settings.seoTwitterTitle = String(seoTwitterTitle || '').trim();
    if (seoTwitterDescription !== undefined) settings.seoTwitterDescription = String(seoTwitterDescription || '').trim();
    if (seoCanonicalUrl !== undefined) settings.seoCanonicalUrl = normalizeUrl(seoCanonicalUrl, DEFAULT_SITE_URL) || DEFAULT_SITE_URL;
    if (seoRobotsIndex !== undefined) settings.seoRobotsIndex = Boolean(seoRobotsIndex);
    if (seoSitemapUrl !== undefined) settings.seoSitemapUrl = normalizeUrl(seoSitemapUrl, `${DEFAULT_SITE_URL}/sitemap.xml`) || `${DEFAULT_SITE_URL}/sitemap.xml`;
    if (whatsappTemplate !== undefined) settings.whatsappTemplate = String(whatsappTemplate || '').trim();
    if (hideWhatsAppSection !== undefined) settings.hideWhatsAppSection = Boolean(hideWhatsAppSection);
    if (showRequiredDocuments !== undefined) settings.showRequiredDocuments = Boolean(showRequiredDocuments);
    if (showVisaRequirements !== undefined) settings.showVisaRequirements = Boolean(showVisaRequirements);
    assignSecretUnlessEmpty(settings, 'unsplashAccessKey', unsplashAccessKey);
    assignSecretUnlessEmpty(settings, 'unsplashSecretKey', unsplashSecretKey);
    if (unsplashApplicationId !== undefined) settings.unsplashApplicationId = String(unsplashApplicationId || '').trim();
    if (gstEnabled !== undefined) settings.gstEnabled = Boolean(gstEnabled);
    if (gstRate !== undefined) {
      const nextRate = Number.isFinite(Number(gstRate)) ? Number(gstRate) : 0;
      settings.gstRate = nextRate >= 0 ? nextRate : 0;
    }
 
    if (destinationWhyBookNow !== undefined) {
      settings.destinationWhyBookNow = sanitizeVisibleTextList(destinationWhyBookNow, 'text');
    }
    if (destinationIncludedItems !== undefined) {
      settings.destinationIncludedItems = sanitizeIncludedItemsList(destinationIncludedItems);
    }
    if (destinationFaqs !== undefined) {
      settings.destinationFaqs = sanitizeFaqList(destinationFaqs);
    }
    if (destinationHowItWorks !== undefined) {
      settings.destinationHowItWorks = sanitizeHowItWorksList(destinationHowItWorks);
    }
    if (destinationVisaRequirements !== undefined) {
      settings.destinationVisaRequirements = sanitizeVisibleTextList(destinationVisaRequirements, 'text');
    }
    if (landingHeroHighlights !== undefined) {
      settings.landingHeroHighlights = sanitizeLandingHeroHighlights(landingHeroHighlights);
    }
    if (heroSearchPlaceholder !== undefined) {
      settings.heroSearchPlaceholder = heroSearchPlaceholder || 'Search country';
    }
    if (navbarSearchPlaceholder !== undefined) {
      settings.navbarSearchPlaceholder = navbarSearchPlaceholder || 'Search country';
    }
    if (popularCountries !== undefined) {
      settings.popularCountries = popularCountries;
    }
    if (showPopularCountries !== undefined) {
      settings.showPopularCountries = Boolean(showPopularCountries);
    }
    if (destinationVisaInfo !== undefined) {
      const current = settings.destinationVisaInfo || {};
      settings.destinationVisaInfo = {
        badgeText: typeof destinationVisaInfo?.badgeText === 'string' ? destinationVisaInfo.badgeText.trim() : (current.badgeText || '100% Online Process'),
        title: typeof destinationVisaInfo?.title === 'string' ? destinationVisaInfo.title.trim() : (current.title || 'Visa Information'),
        subtitle: typeof destinationVisaInfo?.subtitle === 'string' ? destinationVisaInfo.subtitle.trim() : (current.subtitle || 'A 100% online visa application process that is simple, secure and hassle-free.'),
        cardOrder: Array.isArray(destinationVisaInfo?.cardOrder) && destinationVisaInfo.cardOrder.length
          ? destinationVisaInfo.cardOrder.map(s => String(s).trim()).filter(Boolean)
          : (current.cardOrder || ['lengthOfStay', 'validity', 'entry']),
      };
    }
    if (destinationSectionHeadings !== undefined) {
      const current = settings.destinationSectionHeadings || {};
      settings.destinationSectionHeadings = {
        howItWorksHeading: destinationSectionHeadings?.howItWorksHeading !== undefined && destinationSectionHeadings?.howItWorksHeading !== '' ? destinationSectionHeadings.howItWorksHeading.trim() : (current.howItWorksHeading || 'How it works'),
        whyBookNowHeading: destinationSectionHeadings?.whyBookNowHeading !== undefined && destinationSectionHeadings?.whyBookNowHeading !== '' ? destinationSectionHeadings.whyBookNowHeading.trim() : (current.whyBookNowHeading || 'Why book now'),
        whyBookNowColWeProvides: destinationSectionHeadings?.whyBookNowColWeProvides !== undefined && destinationSectionHeadings?.whyBookNowColWeProvides !== '' ? destinationSectionHeadings.whyBookNowColWeProvides.trim() : (current.whyBookNowColWeProvides || 'We Provides'),
        whyBookNowColOthers: destinationSectionHeadings?.whyBookNowColOthers !== undefined && destinationSectionHeadings?.whyBookNowColOthers !== '' ? destinationSectionHeadings.whyBookNowColOthers.trim() : (current.whyBookNowColOthers || 'Others'),
        visaRequirementsHeading: destinationSectionHeadings?.visaRequirementsHeading !== undefined && destinationSectionHeadings?.visaRequirementsHeading !== '' ? destinationSectionHeadings.visaRequirementsHeading.trim() : (current.visaRequirementsHeading || 'Visa Requirements'),
        visaRequirementsSubtitle: destinationSectionHeadings?.visaRequirementsSubtitle !== undefined && destinationSectionHeadings?.visaRequirementsSubtitle !== '' ? destinationSectionHeadings.visaRequirementsSubtitle.trim() : (current.visaRequirementsSubtitle || 'Please ensure you have the following documents ready for a smooth visa application process.'),
        visaRequirementsNote: destinationSectionHeadings?.visaRequirementsNote !== undefined && destinationSectionHeadings?.visaRequirementsNote !== '' ? destinationSectionHeadings.visaRequirementsNote.trim() : (current.visaRequirementsNote || 'Visa rules and conditions may change. Please check the latest requirements before applying.'),
        documentsBadge: destinationSectionHeadings?.documentsBadge !== undefined && destinationSectionHeadings?.documentsBadge !== '' ? destinationSectionHeadings.documentsBadge.trim() : (current.documentsBadge || 'Verified & Secure'),
        documentsHeading: destinationSectionHeadings?.documentsHeading !== undefined && destinationSectionHeadings?.documentsHeading !== '' ? destinationSectionHeadings.documentsHeading.trim() : (current.documentsHeading || 'Documents Required'),
        documentsSubtitle: destinationSectionHeadings?.documentsSubtitle !== undefined && destinationSectionHeadings?.documentsSubtitle !== '' ? destinationSectionHeadings.documentsSubtitle.trim() : (current.documentsSubtitle || 'To proceed with the application immediately'),
        whatsIncludedHeading: destinationSectionHeadings?.whatsIncludedHeading !== undefined && destinationSectionHeadings?.whatsIncludedHeading !== '' ? destinationSectionHeadings.whatsIncludedHeading.trim() : (current.whatsIncludedHeading || "What's Included"),
        whatsIncludedSubtitle: destinationSectionHeadings?.whatsIncludedSubtitle !== undefined && destinationSectionHeadings?.whatsIncludedSubtitle !== '' ? destinationSectionHeadings.whatsIncludedSubtitle.trim() : (current.whatsIncludedSubtitle || 'Everything you need for a smooth and hassle-free visa process.'),
        faqsHeading: destinationSectionHeadings?.faqsHeading !== undefined && destinationSectionHeadings?.faqsHeading !== '' ? destinationSectionHeadings.faqsHeading.trim() : (current.faqsHeading || 'Frequently Asked Questions'),
      };
    }
    if (startApplicationPageCopy !== undefined) {
      const current = settings.startApplicationPageCopy ? (settings.startApplicationPageCopy.toObject ? settings.startApplicationPageCopy.toObject() : settings.startApplicationPageCopy) : {};
      const merged = { ...START_APPLICATION_PAGE_COPY_FALLBACK, ...current };
      for (const [k, v] of Object.entries(startApplicationPageCopy)) {
        if (v !== undefined) {
          merged[k] = v;
        }
      }
      settings.startApplicationPageCopy = merged;
      if (startApplicationPageCopy.showRequiredDocs !== undefined) {
        settings.showDestinationRequiredDocs = Boolean(startApplicationPageCopy.showRequiredDocs);
      }
      if (startApplicationPageCopy.showOptionalDocs !== undefined) {
        settings.showDestinationOptionalDocs = Boolean(startApplicationPageCopy.showOptionalDocs);
      }
      if (startApplicationPageCopy.showPassportUpload !== undefined) {
        settings.enableFileUpload = Boolean(startApplicationPageCopy.showPassportUpload);
      }
      if (startApplicationPageCopy.showGDriveUpload !== undefined) {
        settings.enableGDriveUpload = Boolean(startApplicationPageCopy.showGDriveUpload);
      }
    }
    if (userProfilePageCopy !== undefined) {
      const current = settings.userProfilePageCopy
        ? settings.userProfilePageCopy.toObject
          ? settings.userProfilePageCopy.toObject()
          : settings.userProfilePageCopy
        : {};
      const merged = { ...USER_PROFILE_PAGE_COPY_FALLBACK, ...current };
      for (const [k, v] of Object.entries(userProfilePageCopy)) {
        if (v !== undefined) {
          merged[k] = v;
        }
      }
      settings.userProfilePageCopy = merged;
    }
    if (paymentSummaryPageConfig !== undefined) {
      settings.paymentSummaryPageConfig = sanitizePaymentSummaryPageConfig(paymentSummaryPageConfig);
      settings.markModified('paymentSummaryPageConfig');
    }
    if (userDashboardPageCopy !== undefined) {
      const current = settings.userDashboardPageCopy
        ? settings.userDashboardPageCopy.toObject
          ? settings.userDashboardPageCopy.toObject()
          : settings.userDashboardPageCopy
        : {};
      const merged = { ...USER_DASHBOARD_PAGE_COPY_FALLBACK, ...current };
      for (const [k, v] of Object.entries(userDashboardPageCopy)) {
        if (v !== undefined) {
          merged[k] = v;
        }
      }
      settings.userDashboardPageCopy = merged;
    }

    await settings.save();
    const afterSettingsSnapshot = settings.toObject ? settings.toObject() : settings;
    res.locals.auditMeta = buildSettingsAuditMeta(beforeSettingsSnapshot, safePayload, afterSettingsSnapshot);
    console.log('Settings updated successfully');
    res.json({
      success: true,
      settings: sanitizeSettingsForAdminResponse(settings, req.adminAccess),
      message: 'Settings updated successfully',
    });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error updating settings' });
  }
};

/**
 * @route   GET /api/config/razorpay
 * @desc    Get public Razorpay Key ID (Public/User)
 * @access  Public
 */
const getRazorpayKeyId = async (req, res) => {
  try {
    const settings = await loadSettingsDocument();
    const keyIdFromSettings = String(settings?.razorpayKeyId || '').trim();
    const keyIdFromEnv = String(process.env.RAZORPAY_KEY_ID || '').trim();
    const keyId = keyIdFromSettings || keyIdFromEnv;

    if (!keyId) {
      return res.json({ success: false, message: 'Razorpay keys not configured' });
    }
    res.json({ success: true, keyId });
  } catch (error) {
    console.error('Error fetching Razorpay Key ID:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   GET /api/config/firebase
 * @desc    Get public Firebase web config for the client app
 * @access  Public
 */
const getPaymentConfig = async (req, res) => {
  try {
    const settings = await loadSettingsDocument();
    const keyIdFromSettings = String(settings?.razorpayKeyId || '').trim();
    const keyIdFromEnv = String(process.env.RAZORPAY_KEY_ID || '').trim();
    const keyId = keyIdFromSettings || keyIdFromEnv;
    const gstEnabled = settings?.gstEnabled !== false;
    const gstRate = Number.isFinite(Number(settings?.gstRate)) ? Number(settings?.gstRate) : 18;

    res.json({ success: true, keyId, gstEnabled, gstRate });
  } catch (error) {
    console.error('Error fetching payment config:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const getFirebaseConfig = async (req, res) => {
  try {
    const settings = await loadSettingsDocument();
    const config = {
      apiKey: String(settings?.firebaseApiKey || process.env.FIREBASE_API_KEY || '').trim(),
      authDomain: String(settings?.firebaseAuthDomain || process.env.FIREBASE_AUTH_DOMAIN || '').trim(),
      projectId: String(settings?.firebaseProjectId || process.env.FIREBASE_PROJECT_ID || '').trim(),
      googleClientId: String(settings?.googleClientId || process.env.GOOGLE_CLIENT_ID || '').trim(),
      storageBucket: String(settings?.firebaseStorageBucket || process.env.FIREBASE_STORAGE_BUCKET || '').trim(),
      messagingSenderId: String(settings?.firebaseMessagingSenderId || process.env.FIREBASE_MESSAGING_SENDER_ID || '').trim(),
      appId: String(settings?.firebaseAppId || process.env.FIREBASE_APP_ID || '').trim(),
    };

    if (!config.apiKey || !config.authDomain || !config.projectId || !config.appId) {
      return res.json({ success: false, message: 'Firebase is not configured' });
    }

    res.json({ success: true, config });
  } catch (error) {
    console.error('Error fetching Firebase config:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   GET /api/config/upload-settings
 * @desc    Get public document upload settings (Public/User)
 * @access  Public
 */
const getUploadSettings = async (req, res) => {
  try {
    const settings = await loadSettingsDocument();
    const config = {
      enableGDriveUpload: settings?.enableGDriveUpload !== false,
      enableFileUpload: settings?.enableFileUpload !== false,
      showTravelerDetails: settings?.showTravelerDetails !== false,
      allowedFileFormats: Array.isArray(settings?.allowedFileFormats) && settings.allowedFileFormats.length > 0
        ? settings.allowedFileFormats
        : ["pdf", "jpg", "jpeg", "png"],
    };
    res.json({ success: true, config });
  } catch (error) {
    console.error('Error fetching upload settings:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   GET /api/config/destination-content
 * @desc    Global "Why book now?" + "What's included" + FAQs for all destination detail pages.
 *          Per-country overrides on `Country` take precedence on the client.
 * @access  Public
 */
const getDestinationPageContent = async (req, res) => {
  try {
    const settings = await loadSettingsDocument();
    const rawWhy = settings?.destinationWhyBookNow;
    const whyBookNow =
      Array.isArray(rawWhy) && rawWhy.length
        ? sanitizeVisibleTextList(rawWhy, 'text')
        : DESTINATION_WHY_BOOK_NOW_FALLBACK.map((text) => ({
            text,
            showInAllActiveCountries: true,
            selectedCountries: [],
          }));
    const rawInc = settings?.destinationIncludedItems;
    const included =
      Array.isArray(rawInc) && rawInc.length
        ? sanitizeIncludedItemsList(rawInc)
        : DESTINATION_INCLUDED_FALLBACK.map((item) => withDefaultVisibility(item));
    const rawFaqs = settings?.destinationFaqs;
    const faqs =
      Array.isArray(rawFaqs) && rawFaqs.length
        ? sanitizeFaqList(rawFaqs)
        : DESTINATION_FAQS_FALLBACK.map((item) => withDefaultVisibility(item));
    const rawHow = settings?.destinationHowItWorks;
    const howItWorks =
      Array.isArray(rawHow) && rawHow.length
        ? sanitizeHowItWorksList(rawHow)
        : DESTINATION_HOW_IT_WORKS_FALLBACK.map((item) => withDefaultVisibility(item));
    const rawVisaReq = settings?.destinationVisaRequirements;
    const visaRequirements =
      Array.isArray(rawVisaReq) && rawVisaReq.length
        ? sanitizeVisibleTextList(rawVisaReq, 'text')
        : DESTINATION_VISA_REQUIREMENTS_FALLBACK.map((text) => ({
            text,
            showInAllActiveCountries: true,
            selectedCountries: [],
          }));
    const rawLandingHighlights = settings?.landingHeroHighlights;
    const landingHeroHighlights =
      Array.isArray(rawLandingHighlights) && rawLandingHighlights.length
        ? sanitizeLandingHeroHighlights(rawLandingHighlights)
        : LANDING_HERO_HIGHLIGHTS_FALLBACK;
    const showVisaRequirements = settings?.showVisaRequirements === true;
    const showHowItWorks = settings?.showHowItWorks !== false;
    const showWhyBookNow = settings?.showWhyBookNow !== false;
    const showRequiredDocuments = settings?.showRequiredDocuments !== false;
    const showDestinationDocuments = settings?.showDestinationDocuments !== false;
    const showDestinationRequiredDocs = settings?.showDestinationRequiredDocs !== false;
    const showDestinationOptionalDocs = settings?.showDestinationOptionalDocs !== false;
    const showWhatsIncluded = settings?.showWhatsIncluded !== false;
    const showFaqs = settings?.showFaqs !== false;
    const popularCountries = Array.isArray(settings?.popularCountries) && settings.popularCountries.length > 0
      ? settings.popularCountries
      : ["USA", "UK", "EU Schengen", "Dubai", "Japan"];
    const showPopularCountries = settings?.showPopularCountries !== false;

    res.json({
      success: true,
      config: {
        whyBookNow,
        included,
        faqs,
        howItWorks,
        visaRequirements,
        showVisaRequirements,
        showHowItWorks,
        showWhyBookNow,
        showRequiredDocuments,
        showDestinationDocuments,
        showDestinationRequiredDocs,
        showDestinationOptionalDocs,
        showWhatsIncluded,
        showFaqs,
        landingHeroHighlights,
        heroSearchPlaceholder: String(settings?.heroSearchPlaceholder || '').trim() || 'Search country',
        navbarSearchPlaceholder: String(settings?.navbarSearchPlaceholder || '').trim() || 'Search country',
        popularCountries,
        showPopularCountries,
        destinationVisaInfo: settings?.destinationVisaInfo || {
          badgeText: '100% Online Process',
          title: 'Visa Information',
          subtitle: 'A 100% online visa application process that is simple, secure and hassle-free.',
          cardOrder: ['lengthOfStay', 'validity', 'entry'],
        },
        destinationSectionHeadings: {
          howItWorksHeading: settings?.destinationSectionHeadings?.howItWorksHeading || 'How it works',
          whyBookNowHeading: settings?.destinationSectionHeadings?.whyBookNowHeading || 'Why book now',
          whyBookNowColWeProvides: settings?.destinationSectionHeadings?.whyBookNowColWeProvides || 'We Provides',
          whyBookNowColOthers: settings?.destinationSectionHeadings?.whyBookNowColOthers || 'Others',
          visaRequirementsHeading: settings?.destinationSectionHeadings?.visaRequirementsHeading || 'Visa Requirements',
          visaRequirementsSubtitle: settings?.destinationSectionHeadings?.visaRequirementsSubtitle || 'Please ensure you have the following documents ready for a smooth visa application process.',
          visaRequirementsNote: settings?.destinationSectionHeadings?.visaRequirementsNote || 'Visa rules and conditions may change. Please check the latest requirements before applying.',
          documentsBadge: settings?.destinationSectionHeadings?.documentsBadge || 'Verified & Secure',
          documentsHeading: settings?.destinationSectionHeadings?.documentsHeading || 'Documents Required',
          documentsSubtitle: settings?.destinationSectionHeadings?.documentsSubtitle || 'To proceed with the application immediately',
          whatsIncludedHeading: settings?.destinationSectionHeadings?.whatsIncludedHeading || "What's Included",
          whatsIncludedSubtitle: settings?.destinationSectionHeadings?.whatsIncludedSubtitle || 'Everything you need for a smooth and hassle-free visa process.',
          faqsHeading: settings?.destinationSectionHeadings?.faqsHeading || 'Frequently Asked Questions',
        },
        startApplicationPageCopy: {
          ...START_APPLICATION_PAGE_COPY_FALLBACK,
          ...(settings?.startApplicationPageCopy ? (settings.startApplicationPageCopy.toObject ? settings.startApplicationPageCopy.toObject() : settings.startApplicationPageCopy) : {}),
        },
        userProfilePageCopy: {
          ...USER_PROFILE_PAGE_COPY_FALLBACK,
          ...(settings?.userProfilePageCopy ? (settings.userProfilePageCopy.toObject ? settings.userProfilePageCopy.toObject() : settings.userProfilePageCopy) : {}),
        },
        userDashboardPageCopy: {
          ...USER_DASHBOARD_PAGE_COPY_FALLBACK,
          ...(settings?.userDashboardPageCopy ? (settings.userDashboardPageCopy.toObject ? settings.userDashboardPageCopy.toObject() : settings.userDashboardPageCopy) : {}),
        },
        paymentSummaryPageConfig: {
          couponsEnabled:
            settings?.paymentSummaryPageConfig?.couponsEnabled !== undefined
              ? Boolean(settings.paymentSummaryPageConfig.couponsEnabled)
              : DEFAULT_PAYMENT_SUMMARY_PAGE_CONFIG.couponsEnabled,
          couponSectionLabel:
            settings?.paymentSummaryPageConfig?.couponSectionLabel ||
            DEFAULT_PAYMENT_SUMMARY_PAGE_CONFIG.couponSectionLabel,
          couponPlaceholder:
            settings?.paymentSummaryPageConfig?.couponPlaceholder ||
            DEFAULT_PAYMENT_SUMMARY_PAGE_CONFIG.couponPlaceholder,
          couponApplyButtonText:
            settings?.paymentSummaryPageConfig?.couponApplyButtonText ||
            DEFAULT_PAYMENT_SUMMARY_PAGE_CONFIG.couponApplyButtonText,
        },
      },
    });
  } catch (error) {
    console.error('Error fetching destination page content:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const getCustomerChatConfig = async (req, res) => {
  try {
    const settings = await loadSettingsDocument();
    res.json({
      success: true,
      config: {
        enabled: settings?.customerChatEnabled !== false,
        mode: String(settings?.customerChatMode || 'external_link').trim() || 'external_link',
        link: String(settings?.customerChatLink || '').trim(),
        title: String(settings?.customerChatTitle || '').trim() || 'Continue with Chat',
        description:
          String(settings?.customerChatDescription || '').trim() ||
          'Get instant support from our visa team',
        headerTitle: String(settings?.customerChatHeaderTitle || '').trim() || 'Chat with us',
        headerSubtitle:
          String(settings?.customerChatHeaderSubtitle || '').trim() ||
          'We typically reply in a few minutes',
        quickTabs:
          Array.isArray(settings?.customerChatQuickTabs) && settings.customerChatQuickTabs.length > 0
            ? settings.customerChatQuickTabs
                .map((tab) => ({
                  label: String(tab?.label || '').trim(),
                  actionType: String(tab?.actionType || 'custom_reply').trim(),
                  replyText: String(tab?.replyText || '').trim(),
                }))
                .filter((tab) => tab.label.length > 0)
            : [
                { label: 'Application Status', actionType: 'application_status', replyText: '' },
                { label: 'Require Document Needed', actionType: 'required_documents', replyText: '' },
                { label: 'Refund Related', actionType: 'refund_policy', replyText: '' },
                { label: 'Talk to Human', actionType: 'human_support', replyText: '' },
              ],
        whatsappTemplate: String(settings?.whatsappTemplate || '').trim() ||
          'Hello Visa & Voyage Team,\nI need help with my visa application.\n\nName: {{userName}}\nCountry: {{country}}\nVisa Type: {{visaType}}\nTravel Date: {{travelDate}}\nApplication ID: {{applicationId}}\n\nPlease guide me.',
        hideWhatsAppSection: settings?.hideWhatsAppSection === true,
      },
    });
  } catch (error) {
    console.error('Error fetching customer chat config:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const getFooterConfig = async (req, res) => {
  try {
    const settings = await loadSettingsDocument();
    const sections = settings?.footerSections?.length
      ? settings.footerSections
      : [{ key: 'Company', label: 'Company' }, { key: 'Services', label: 'Services' }, { key: 'Support', label: 'Support' }, { key: 'Legal', label: 'Legal' }];
    res.json({
      success: true,
      config: {
        logo: settings?.navbarLogo || settings?.footerLogo || '',
        navbarLogo: settings?.navbarLogo || settings?.footerLogo || '',
        navbarLogoHeight: Number.isFinite(Number(settings?.navbarLogoHeight)) ? Number(settings.navbarLogoHeight) : 48,
        navbarLogoOffsetX: Number.isFinite(Number(settings?.navbarLogoOffsetX)) ? Number(settings.navbarLogoOffsetX) : 0,
        footerLogo: settings?.footerLogo || settings?.navbarLogo || '',
        footerLogoHeight: Number.isFinite(Number(settings?.footerLogoHeight)) ? Number(settings.footerLogoHeight) : 52,
        footerLogoOffsetX: Number.isFinite(Number(settings?.footerLogoOffsetX)) ? Number(settings.footerLogoOffsetX) : 0,
        brandPrimaryText:
          String(settings?.footerBrandPrimaryText || '').trim() ||
          FOOTER_CONFIG_FALLBACK.brandPrimaryText,
        brandAccentText:
          String(settings?.footerBrandAccentText || '').trim() ||
          FOOTER_CONFIG_FALLBACK.brandAccentText,
        description:
          String(settings?.footerDescription || '').trim() ||
          FOOTER_CONFIG_FALLBACK.description,
        supportedByShow: settings?.footerShowSupportedBy !== undefined ? settings.footerShowSupportedBy : false,
        supportedByText: settings?.footerSupportedByText !== undefined ? settings.footerSupportedByText : '',
        supportedByLink: settings?.footerSupportedByLink !== undefined ? settings.footerSupportedByLink : '',
        copyrightText: settings?.footerCopyrightText !== undefined ? String(settings.footerCopyrightText).trim() : `© ${new Date().getFullYear()} Visa & Voyage. All Rights Reserved.`,
        sections,
      },
    });
  } catch (error) {
    console.error('Error fetching footer config:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const uploadSeoAssets = async (req, res) => {
  try {
    const settings = await loadSettingsDocument();

    if (req.files?.favicon?.[0]) {
      const faviconAssets = await saveSeoFaviconAssets(req.files.favicon[0]);
      settings.seoFaviconUrl = faviconAssets.seoFaviconUrl;
      settings.seoFavicon32Url = faviconAssets.seoFavicon32Url;
      settings.seoFavicon192Url = faviconAssets.seoFavicon192Url;
      settings.seoAppleTouchIconUrl = faviconAssets.seoAppleTouchIconUrl;
    }

    await settings.save();
    res.locals.auditMeta = {
      module: 'branding',
      sectionKey: 'seo-manager',
      sectionLabel: 'Settings → SEO Manager',
      action: 'settings.seo_assets_updated',
      summary: 'Updated Website Favicon & App Icons',
      targetType: 'Settings',
      targetId: 'global',
      severity: 'info',
      requiredPermissions: ['seo.manage', 'frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
      changes: [{ field: 'Favicon Assets', from: 'Previous', to: 'Updated Favicon Assets' }],
    };

    res.json({
      success: true,
      settings: sanitizeSettingsForAdminResponse(settings, req.adminAccess),
      seo: buildSeoPublicConfig(settings, req),
      message: 'SEO assets updated successfully',
    });
  } catch (error) {
    console.error('Error uploading SEO assets:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to upload SEO assets' });
  }
};

const getSeoConfig = async (req, res) => {
  try {
    const settings = await loadSettingsDocument();
    res.json({
      success: true,
      config: buildSeoPublicConfig(settings, req),
    });
  } catch (error) {
    console.error('Error fetching SEO config:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @route   GET /api/config/site-state
 * @desc    Public runtime site flags for the client app shell
 * @access  Public
 */
const getSiteState = async (req, res) => {
  try {
    const settings = await loadSettingsDocument();
    res.json({
      success: true,
      config: {
        maintenanceModeEnabled: settings?.maintenanceModeEnabled === true,
      },
    });
  } catch (error) {
    console.error('Error fetching site state:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const getThemeConfig = async (req, res) => {
  try {
    const settings = await loadSettingsDocument();
    const t = settings?.frontendTheme || {};
    const clampNum = (val, min, max, fallback) => {
      const n = Number(val);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, Math.round(n)));
    };
    const inSrc = t.innerShadow || {};
    const outSrc = t.outerShadow || {};
    res.json({
      success: true,
      theme: {
        preset: String(t.preset || 'deep-press').trim() || 'deep-press',
        bg: String(t.bg || '#EEDFC7').trim() || '#EEDFC7',
        surfaceBg: String(t.surfaceBg || '#D9CCB4').trim() || '#D9CCB4',
        ink: String(t.ink || '#2D2B22').trim() || '#2D2B22',
        muted: String(t.muted || '#6E6A59').trim() || '#6E6A59',
        accent: String(t.accent || '#607938').trim() || '#607938',
        buttonText: String(t.buttonText || '#FFFFFF').trim() || '#FFFFFF',
        innerShadow: {
          intensity: clampNum(inSrc.intensity, 0, 200, 100),
          feather: clampNum(inSrc.feather, 0, 24, 7),
          distance: clampNum(inSrc.distance, 0, 12, 3),
          spread: clampNum(inSrc.spread, -4, 8, 0),
        },
        outerShadow: {
          intensity: clampNum(outSrc.intensity, 0, 200, 100),
          feather: clampNum(outSrc.feather, 0, 32, 12),
          distance: clampNum(outSrc.distance, 0, 16, 4),
          spread: clampNum(outSrc.spread, -4, 10, 0),
        },
      },
      typography: sanitizeFrontendTypography(settings?.frontendTypography),
    });
  } catch (error) {
    console.error('Error fetching theme config:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = {
  getSettings,
  updateSettings,
  getRazorpayKeyId,
  getPaymentConfig,
  getFirebaseConfig,
  getUploadSettings,
  getDestinationPageContent,
  getSiteState,
  getCustomerChatConfig,
  getThemeConfig,
  getFooterConfig,
  getSeoConfig,
  uploadSeoAssets,
  getUserProfilePageCopy: async (req, res) => {
    try {
      const settings = await loadSettingsDocument();
      const userProfilePageCopy = {
        ...USER_PROFILE_PAGE_COPY_FALLBACK,
        ...(settings?.userProfilePageCopy
          ? settings.userProfilePageCopy.toObject
            ? settings.userProfilePageCopy.toObject()
            : settings.userProfilePageCopy
          : {}),
      };
      res.json({ success: true, copy: userProfilePageCopy });
    } catch (error) {
      console.error('getUserProfilePageCopy:', error);
      res.status(500).json({ success: false, message: 'Server error' });
    }
  },
  getUserDashboardPageCopy: async (req, res) => {
    try {
      const settings = await loadSettingsDocument();
      const userDashboardPageCopy = {
        ...USER_DASHBOARD_PAGE_COPY_FALLBACK,
        ...(settings?.userDashboardPageCopy
          ? settings.userDashboardPageCopy.toObject
            ? settings.userDashboardPageCopy.toObject()
            : settings.userDashboardPageCopy
          : {}),
      };
      res.json({ success: true, copy: userDashboardPageCopy });
    } catch (error) {
      console.error('getUserDashboardPageCopy:', error);
      res.status(500).json({ success: false, message: 'Server error' });
    }
  },
  getFooterSections: async (req, res) => {
    try {
      const settings = await loadSettingsDocument();
      const sections = settings?.footerSections?.length
        ? settings.footerSections
        : [{ key: 'Company', label: 'Company' }, { key: 'Services', label: 'Services' }, { key: 'Support', label: 'Support' }, { key: 'Legal', label: 'Legal' }];
      res.json({ success: true, data: sections });
    } catch (error) {
      console.error('getFooterSections:', error);
      res.status(500).json({ success: false, message: 'Server error' });
    }
  },
  updateFooterSections: async (req, res) => {
    try {
      const sections = req.body.sections;
      if (!Array.isArray(sections)) {
        return res.status(400).json({ success: false, message: 'Sections must be an array.' });
      }
      const normalized = sections.map((s) => {
        const label = String(s.label || s.key || '').trim();
        const key = String(s.key || label || '').trim();
        return key && label ? { key, label } : null;
      }).filter(Boolean);
      const settings = await loadSettingsDocument();
      const beforeSections = Array.isArray(settings.footerSections) ? JSON.parse(JSON.stringify(settings.footerSections)) : [];
      settings.footerSections = normalized;
      await settings.save();
      res.locals.auditMeta = {
        module: 'pages',
        sectionKey: 'static-pages',
        sectionLabel: 'Footer → Columns & Static Pages',
        action: 'footer.sections_updated',
        summary: 'Updated Footer Columns & Headings',
        targetType: 'Footer',
        targetId: 'global',
        severity: 'info',
        requiredPermissions: ['frontend.pages', 'frontend.branding'],
        invalidateNamespaces: ['adminFooter', 'adminSettings', 'adminPages'],
        changes: diffObjectArrays(beforeSections, normalized, 'Column', (s) => s?.label || s?.key),
      };
      res.json({ success: true, data: normalized });
    } catch (error) {
      console.error('updateFooterSections:', error);
      res.status(500).json({ success: false, message: 'Server error' });
    }
  },
};
