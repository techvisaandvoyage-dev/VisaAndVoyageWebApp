const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  // Since this is a global settings object, we'll enforce a single document
  singleton: {
    type: String,
    default: 'global',
    unique: true
  },
  razorpayKeyId: {
    type: String,
    default: ''
  },
  razorpayKeySecret: {
    type: String,
    default: ''
  },
  firebaseApiKey: {
    type: String,
    default: ''
  },
  firebaseAuthDomain: {
    type: String,
    default: ''
  },
  firebaseProjectId: {
    type: String,
    default: ''
  },
  googleClientId: {
    type: String,
    default: ''
  },
  googleClientSecret: {
    type: String,
    default: ''
  },
  firebaseStorageBucket: {
    type: String,
    default: ''
  },
  firebaseMessagingSenderId: {
    type: String,
    default: ''
  },
  firebaseAppId: {
    type: String,
    default: ''
  },
  firebaseServiceAccountJson: {
    type: String,
    default: ''
  },
  sms91AuthKey: {
    type: String,
    default: ''
  },
  smsOtpEnabled: { type: Boolean, default: false },
  smsOtpProvider: { type: String, default: 'MSG91' },
  sms91TemplateId: {
    type: String,
    default: ''
  },
  sms91OtpLength: {
    type: String,
    default: '6'
  },
  whatsappOtpEnabled: { type: Boolean, default: false },
  whatsappOtpProvider: { type: String, default: 'MSG91 WhatsApp' },
  whatsappOtpAuthKey: { type: String, default: '' },
  whatsappOtpTemplateId: { type: String, default: '' },
  whatsappBusinessNumber: { type: String, default: '' },
  whatsappOtpLength: { type: String, default: '6' },
  emailOtpEnabled: { type: Boolean, default: true },
  emailOtpProvider: { type: String, default: 'Custom SMTP' },
  emailOtpApiKey: { type: String, default: '' },
  emailOtpSenderEmail: { type: String, default: '' },
  emailOtpSenderName: { type: String, default: '' },
  emailOtpTemplateId: { type: String, default: '' },
  emailOtpLength: { type: String, default: '6' },
  otpPrimaryChannel: { type: String, default: 'sms' },
  otpFallbackChannel1: { type: String, default: 'email' },
  otpFallbackChannel2: { type: String, default: 'none' },
  otpTestingEnabled: { type: Boolean, default: false },
  otpTestingAutofillEnabled: { type: Boolean, default: true },
  authorizedAdminEmails: {
    type: [String],
    default: [
      'yashrajsingh28359@gmail.com',
      'gauravajm@gmail.com',
      'merakimovies@gmail.com',
      'tech.visaandvoyage@gmail.com',
    ],
  },
  authPasswordEnabled: { type: Boolean, default: true },
  authGoogleEnabled: { type: Boolean, default: true },
  authFacebookEnabled: { type: Boolean, default: false },
  authPhoneOtpEnabled: { type: Boolean, default: true },
  authSmsOtpEnabled: { type: Boolean, default: false },
  authEmailOtpEnabled: { type: Boolean, default: true },
  countryCodeSettings: {
    defaultCountryCode: { type: String, default: '+91' },
    defaultCountryName: { type: String, default: 'India' },
    enabledCountries: {
      type: [mongoose.Schema.Types.Mixed],
      default: [
        {
          name: 'India',
          code: '+91',
          flag: '🇮🇳',
          active: true,
          locked: true,
        },
      ],
    },
  },
  /** Nodemailer — used for signup, login, and forgot-password OTP when set (overrides EMAIL_* env). */
  smtpEmailUser: {
    type: String,
    default: ''
  },
  smtpEmailPass: {
    type: String,
    default: ''
  },
  smtpFromEmail: {
    type: String,
    default: ''
  },
  smtpEmailService: {
    type: String,
    default: ''
  },
  enableGDriveUpload: {
    type: Boolean,
    default: true
  },
  enableFileUpload: {
    type: Boolean,
    default: true
  },
  showTravelerDetails: {
    type: Boolean,
    default: true
  },
  allowedFileFormats: {
    type: [String],
    default: ["pdf", "jpg", "jpeg", "png"]
  },
  customerChatEnabled: {
    type: Boolean,
    default: true
  },
  customerChatMode: {
    type: String,
    default: 'external_link'
  },
  customerChatLink: {
    type: String,
    default: ''
  },
  customerChatTitle: {
    type: String,
    default: 'Continue with Chat'
  },
  customerChatDescription: {
    type: String,
    default: 'Get instant support from our visa team'
  },
  customerChatHeaderTitle: {
    type: String,
    default: 'Chat with us'
  },
  customerChatHeaderSubtitle: {
    type: String,
    default: 'We typically reply in a few minutes'
  },
  frontendTheme: {
    preset: { type: String, default: 'deep-press' },
    bg: { type: String, default: '#EEDFC7' },
    surfaceBg: { type: String, default: '#D9CCB4' },
    ink: { type: String, default: '#2D2B22' },
    muted: { type: String, default: '#6E6A59' },
    accent: { type: String, default: '#607938' },
    buttonText: { type: String, default: '#FFFFFF' },
    innerShadow: {
      intensity: { type: Number, default: 100 },
      feather: { type: Number, default: 7 },
      distance: { type: Number, default: 3 },
      spread: { type: Number, default: 0 },
    },
    outerShadow: {
      intensity: { type: Number, default: 100 },
      feather: { type: Number, default: 12 },
      distance: { type: Number, default: 4 },
      spread: { type: Number, default: 0 },
    },
  },
  frontendThemePresets: {
    type: [
      {
        preset: { type: String, required: true },
        name: { type: String, required: true },
        bg: { type: String, default: '#EEDFC7' },
        surfaceBg: { type: String, default: '#D9CCB4' },
        ink: { type: String, default: '#2D2B22' },
        muted: { type: String, default: '#6E6A59' },
        accent: { type: String, default: '#607938' },
        buttonText: { type: String, default: '#FFFFFF' },
        innerShadow: {
          intensity: { type: Number, default: 100 },
          feather: { type: Number, default: 7 },
          distance: { type: Number, default: 3 },
          spread: { type: Number, default: 0 },
        },
        outerShadow: {
          intensity: { type: Number, default: 100 },
          feather: { type: Number, default: 12 },
          distance: { type: Number, default: 4 },
          spread: { type: Number, default: 0 },
        },
      },
    ],
    default: [],
  },
  frontendTypography: {
    preset: { type: String, default: 'default' },
    mobileScale: { type: Number, default: 100 },
    baseBodySize: { type: Number, default: 16 },
    navButtonSize: { type: Number, default: 14 },
    navSearchInputSize: { type: Number, default: 15 },
    navDropdownItemSize: { type: Number, default: 14 },
    heroSearchInputSize: { type: Number, default: 20 },
    highlightTitleSize: { type: Number, default: 16 },
    highlightBodySize: { type: Number, default: 14 },
    countryCardTitleSize: { type: Number, default: 30 },
    countryCardStatLabelSize: { type: Number, default: 11 },
    countryCardStatValueSize: { type: Number, default: 14 },
    countryCardHoverDocSize: { type: Number, default: 12 },
    countryCardsMoreBtnSize: { type: Number, default: 15 },
    primaryButtonSize: { type: Number, default: 15 },
    countryTabSize: { type: Number, default: 15 },
    countryHeroChipSize: { type: Number, default: 13 },
    countryHeroTitleSize: { type: Number, default: 52 },
    countryHeroMetaLabelSize: { type: Number, default: 12 },
    countryHeroMetaValueSize: { type: Number, default: 18 },
    countrySectionHeadingSize: { type: Number, default: 34 },
    countrySectionBodySize: { type: Number, default: 15 },
    countryCardItemTitleSize: { type: Number, default: 17 },
    countryPriceCardTitleSize: { type: Number, default: 20 },
    countryPriceTotalSize: { type: Number, default: 38 },
    countryPriceLineSize: { type: Number, default: 15 },
    appPageTitleSize: { type: Number, default: 34 },
    appSectionHeadingSize: { type: Number, default: 18 },
    appFormLabelSize: { type: Number, default: 12 },
    appFormInputSize: { type: Number, default: 15 },
    summaryTotalSize: { type: Number, default: 34 },
    appButtonSize: { type: Number, default: 15 },
    paySummaryHeadingSize: { type: Number, default: 24 },
    paySummaryCardTitleSize: { type: Number, default: 16 },
    paySummaryAmountSize: { type: Number, default: 30 },
    paySummaryBodySize: { type: Number, default: 14 },
    paySummaryInputSize: { type: Number, default: 12 },
    paySummaryButtonSize: { type: Number, default: 15 },
    testimonialHeadingSize: { type: Number, default: 32 },
    testimonialBodySize: { type: Number, default: 15 },
    blogHeroBadgeSize: { type: Number, default: 11 },
    blogHeroTitleSize: { type: Number, default: 48 },
    blogHeroSubtitleSize: { type: Number, default: 16 },
    blogSearchInputSize: { type: Number, default: 14 },
    blogCategoryTabSize: { type: Number, default: 15 },
    blogGridHeadingSize: { type: Number, default: 24 },
    blogCardTitleSize: { type: Number, default: 18 },
    blogCardDescSize: { type: Number, default: 14 },
    blogCardMetaSize: { type: Number, default: 12 },
    insideBlogHeroTitleSize: { type: Number, default: 48 },
    insideBlogHeroSummarySize: { type: Number, default: 18 },
    insideBlogMetaSize: { type: Number, default: 14 },
    insideBlogH2Size: { type: Number, default: 24 },
    insideBlogH3Size: { type: Number, default: 20 },
    blogProseBodySize: { type: Number, default: 17 },
    insideBlogSidebarHeadingSize: { type: Number, default: 16 },
    insideBlogSidebarBodySize: { type: Number, default: 14 },
    insideBlogCommentsHeadingSize: { type: Number, default: 24 },
    dashboardHeadingSize: { type: Number, default: 34 },
    dashboardTabSize: { type: Number, default: 15 },
    dashboardCardTitleSize: { type: Number, default: 20 },
    dashboardCardBodySize: { type: Number, default: 14 },
    dashboardBadgeSize: { type: Number, default: 12 },
    dashboardProgressLabelSize: { type: Number, default: 12 },
    authHeadingSize: { type: Number, default: 32 },
    authButtonSize: { type: Number, default: 15 },
    authBodyTextSize: { type: Number, default: 15 },
    notifHeaderSize: { type: Number, default: 16 },
    notifItemTitleSize: { type: Number, default: 14 },
    notifItemBodySize: { type: Number, default: 12 },
    notifMetaSize: { type: Number, default: 11 },
    profileNameSize: { type: Number, default: 20 },
    profileTabSize: { type: Number, default: 14 },
    profileSectionTitleSize: { type: Number, default: 21 },
    profileLabelSize: { type: Number, default: 14 },
    profileInputSize: { type: Number, default: 14 },
    appDetailsSidebarTitleSize: { type: Number, default: 24 },
    appDetailsSidebarAmountSize: { type: Number, default: 34 },
    appDetailsSidebarRowSize: { type: Number, default: 13 },
    appDetailsSectionHeadingSize: { type: Number, default: 20 },
    appDetailsProgressLabelSize: { type: Number, default: 13 },
    appDetailsTravelerNameSize: { type: Number, default: 16 },
    appDetailsBodyTextSize: { type: Number, default: 13 },
    appDetailsButtonSize: { type: Number, default: 14 },
    footerDescriptionSize: { type: Number, default: 15 },
    footerColumnHeadingSize: { type: Number, default: 16 },
    footerLinkSize: { type: Number, default: 15 },
    footerBottomSize: { type: Number, default: 15 },
  },
  customerChatQuickTabs: {
    type: [
      {
        label: { type: String, default: '' },
        actionType: { type: String, default: 'custom_reply' },
        replyText: { type: String, default: '' },
      }
    ],
    default: [
      { label: 'Application Status', actionType: 'application_status', replyText: '' },
      { label: 'Require Document Needed', actionType: 'required_documents', replyText: '' },
      { label: 'Refund Related', actionType: 'refund_policy', replyText: '' },
      { label: 'Talk to Human', actionType: 'human_support', replyText: '' },
    ]
  },
  navbarLogo: {
    type: String,
    default: ''
  },
  navbarLogoHeight: {
    type: Number,
    default: 48
  },
  navbarLogoOffsetX: {
    type: Number,
    default: 0
  },
  footerLogo: {
    type: String,
    default: ''
  },
  footerLogoHeight: {
    type: Number,
    default: 52
  },
  footerLogoOffsetX: {
    type: Number,
    default: 0
  },
  // Deprecated fields: footerBrandPrimaryText and footerBrandAccentText
  footerBrandPrimaryText: {
    type: String,
    default: ''
  },
  footerBrandAccentText: {
    type: String,
    default: ''
  },
  footerDescription: {
    type: String,
    default: ''
  },
  footerShowSupportedBy: {
    type: Boolean,
    default: true
  },
  footerSupportedByText: {
    type: String,
    default: 'Supported by Krishna Agarwal & Associates'
  },
  footerSupportedByLink: {
    type: String,
    default: 'https://krishnaagarwalassociates.co.in/'
  },
  footerCopyrightText: {
    type: String,
    default: '© 2026 Visa & Voyage. All Rights Reserved.'
  },
  footerSections: {
    type: [
      {
        key: { type: String, required: true, trim: true },
        label: { type: String, required: true, trim: true },
      },
    ],
    default: [
      { key: 'Company', label: 'Company' },
      { key: 'Services', label: 'Services' },
      { key: 'Support', label: 'Support' },
      { key: 'Legal', label: 'Legal' },
    ],
  },
  seoWebsiteTitle: {
    type: String,
    default: 'Visa & Voyage'
  },
  seoMetaDescription: {
    type: String,
    default: ''
  },
  seoMetaKeywords: {
    type: String,
    default: ''
  },
  seoHomepageTitle: {
    type: String,
    default: ''
  },
  seoHomepageDescription: {
    type: String,
    default: ''
  },
  seoOpenGraphTitle: {
    type: String,
    default: ''
  },
  seoOpenGraphDescription: {
    type: String,
    default: ''
  },
  seoTwitterTitle: {
    type: String,
    default: ''
  },
  seoTwitterDescription: {
    type: String,
    default: ''
  },
  seoCanonicalUrl: {
    type: String,
    default: 'https://visavo.in'
  },
  seoLogoUrl: {
    type: String,
    default: ''
  },
  seoFaviconUrl: {
    type: String,
    default: ''
  },
  seoFavicon32Url: {
    type: String,
    default: ''
  },
  seoFavicon192Url: {
    type: String,
    default: ''
  },
  seoAppleTouchIconUrl: {
    type: String,
    default: ''
  },
  seoRobotsIndex: {
    type: Boolean,
    default: true
  },
  seoSitemapUrl: {
    type: String,
    default: 'https://visavo.in/sitemap.xml'
  },
  whatsappTemplate: {
    type: String,
    default: 'Hello Visa & Voyage Team,\nI need help with my visa application.\n\nName: {{userName}}\nCountry: {{country}}\nVisa Type: {{visaType}}\nTravel Date: {{travelDate}}\nApplication ID: {{applicationId}}\n\nPlease guide me.'
  },
  hideWhatsAppSection: {
    type: Boolean,
    default: false
  },
  /** Unsplash — used by `node fetchCountryImages.js` (Access Key required; secret/app id optional / reference). */
  unsplashAccessKey: {
    type: String,
    default: ''
  },
  unsplashSecretKey: {
    type: String,
    default: ''
  },
  unsplashApplicationId: {
    type: String,
    default: ''
  },
  /** Shown on every destination detail page — "Why book now?" bullets (global default). */
  destinationWhyBookNow: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },
  /** Shown on every destination detail page — "What's included" items (global default). */
  destinationIncludedItems: {
    type: [{
      title: { type: String, trim: true, default: '' },
      description: { type: String, trim: true, default: '' },
      icon: { type: String, trim: true, default: '' },
      color: { type: String, trim: true, default: 'blue' },
      showInAllActiveCountries: { type: Boolean, default: true },
      selectedCountries: [{ type: String, trim: true }],
    }],
    default: []
  },
  /** Shown on every destination detail page — FAQ list (global default). */
  destinationFaqs: {
    type: [{
      question: { type: String, trim: true, default: '' },
      answer: { type: String, trim: true, default: '' },
      showInAllActiveCountries: { type: Boolean, default: true },
      selectedCountries: [{ type: String, trim: true }],
    }],
    default: []
  },
  /** Shown on every destination detail page — numbered "How it works" steps (global default). */
  destinationHowItWorks: {
    type: [{
      title: { type: String, trim: true, default: '' },
      description: { type: String, trim: true, default: '' },
      showInAllActiveCountries: { type: Boolean, default: true },
      selectedCountries: [{ type: String, trim: true }],
    }],
    default: []
  },
  /** Shown on every destination detail page — generic visa requirement bullets (global default). */
  destinationVisaRequirements: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },
  /** Shown on every destination detail page — Info header badge, title, subtitle, and card order. */
  destinationVisaInfo: {
    badgeText: { type: String, default: "100% Online Process", trim: true },
    title: { type: String, default: "Visa Information", trim: true },
    subtitle: { type: String, default: "A 100% online visa application process that is simple, secure and hassle-free.", trim: true },
    cardOrder: { type: [String], default: ["lengthOfStay", "validity", "entry"] },
  },
  /** Custom headings, subtitles, and badges for each destination page section. */
  destinationSectionHeadings: {
    howItWorksHeading: { type: String, default: "How it works", trim: true },
    whyBookNowHeading: { type: String, default: "Why book now", trim: true },
    whyBookNowColWeProvides: { type: String, default: "We Provides", trim: true },
    whyBookNowColOthers: { type: String, default: "Others", trim: true },
    visaRequirementsHeading: { type: String, default: "Visa Requirements", trim: true },
    visaRequirementsSubtitle: { type: String, default: "Please ensure you have the following documents ready for a smooth visa application process.", trim: true },
    visaRequirementsNote: { type: String, default: "Visa rules and conditions may change. Please check the latest requirements before applying.", trim: true },
    documentsBadge: { type: String, default: "Verified & Secure", trim: true },
    documentsHeading: { type: String, default: "Documents Required", trim: true },
    documentsSubtitle: { type: String, default: "To proceed with the application immediately", trim: true },
    whatsIncludedHeading: { type: String, default: "What's Included", trim: true },
    whatsIncludedSubtitle: { type: String, default: "Everything you need for a smooth and hassle-free visa process.", trim: true },
    faqsHeading: { type: String, default: "Frequently Asked Questions", trim: true },
  },
  /** Custom copy, labels, and placeholders for the Start Application page tabs. */
  startApplicationPageCopy: {
    // Calendar Manager (Tab: calendar-manager)
    calendarHeading: { type: String, default: "Select Travel Date", trim: true },
    departureLabel: { type: String, default: "DEPARTURE", trim: true },
    departurePlaceholder: { type: String, default: "Select start date", trim: true },
    returnLabel: { type: String, default: "RETURN", trim: true },
    returnPlaceholder: { type: String, default: "Select end date", trim: true },
    dateWarningText: { type: String, default: "Select both travel dates to continue.", trim: true },

    // Traveler Form Manager (Tab: traveler-form-manager)
    backButtonText: { type: String, default: "Back", trim: true },
    badgeText: { type: String, default: "TRAVEL DETAILS", trim: true },
    title: { type: String, default: "Start your application", trim: true },
    subtitle: { type: String, default: "Fill travel details below to continue with your {country} visa process.", trim: true },
    visaTypeCardTitle: { type: String, default: "Type of Visa", trim: true },
    visaTypeLabel: { type: String, default: "Type of Visa", trim: true },
    travelerSectionHeading: { type: String, default: "Who is travelling?", trim: true },
    stepperHeading: { type: String, default: "How many people are applying?", trim: true },
    travelerPrefix: { type: String, default: "Traveler", trim: true },
    nameOnlyTag: { type: String, default: "Name only", trim: true },
    fullNameLabel: { type: String, default: "Full name (as on passport)", trim: true },
    fullNamePlaceholder: { type: String, default: "Enter name", trim: true },
    nameRequiredError: { type: String, default: "Traveler name is required.", trim: true },
    addTravelerButtonText: { type: String, default: "Add traveler", trim: true },
    proceedButtonText: { type: String, default: "Proceed to Summary", trim: true },
    applyForTitle: { type: String, default: "Apply for {country}", trim: true },
    travelSummaryBadge: { type: String, default: "Travel Summary", trim: true },
    travellerDetailsSubtitle: { type: String, default: "TRAVELLER DETAILS", trim: true },
    travellersCountLabel: { type: String, default: "TRAVELLERS", trim: true },
    amountToPayLabel: { type: String, default: "AMOUNT TO BE PAID NOW", trim: true },
    summaryVisaTypeLabel: { type: String, default: "VISA TYPE", trim: true },
    summaryTravelDatesLabel: { type: String, default: "TRAVEL DATES", trim: true },
    summaryTravelerNamesLabel: { type: String, default: "TRAVELER NAMES", trim: true },
    summaryAddedInFormBadge: { type: String, default: "Added in form", trim: true },
    summaryGovFeeLabel: { type: String, default: "Government Fee", trim: true },
    summaryServiceFeeLabel: { type: String, default: "Our Service Fee", trim: true },
    summaryTotalToPayLabel: { type: String, default: "Total to pay", trim: true },
    summarySecurityNote: { type: String, default: "Your payment is safe and fully encrypted.", trim: true },
    summaryDocNoticeTitle: {
      type: String,
      default: "No worries — you can upload your documents anytime later.",
      trim: true,
    },
    summaryDocNoticeDescription: {
      type: String,
      default: "After payment, your application will remain available in My Dashboard → Open Your Application → Upload Documents, where you can upload documents for each traveler whenever it’s convenient for you.",
      trim: true,
    },

    // Document Uploads (Tab: upload-methods)
    driveCardTitle: { type: String, default: "Document Drive Link (for all travelers)", trim: true },
    driveCardBadge: { type: String, default: "Optional", trim: true },
    driveCardTooltip: { type: String, default: "You can continue to payment now and share the Google Drive link later from your application dashboard.", trim: true },
    driveCardDescription: { type: String, default: "Upload all required and optional documents to Google Drive and share the folder link here. This link will be applicable for all travelers.", trim: true },
    driveInputLabel: { type: String, default: "Google Drive Link", trim: true },
    driveInputPlaceholder: { type: String, default: "https://drive.google.com/your-folder-link", trim: true },
    driveGuideTitle: { type: String, default: "How to Share Folder Link", trim: true },
    driveGuideStep1: { type: String, default: "Upload all required documents to your Google Drive folder.", trim: true },
    driveGuideStep2: { type: String, default: "Right-click the folder and select Share > Share.", trim: true },
    driveGuideStep3: { type: String, default: "Under General access, change Restricted to Anyone with the link.", trim: true },
    driveGuideStep4: { type: String, default: "Make sure the role is set to Viewer.", trim: true },
    driveGuideStep5: { type: String, default: "Click Copy link and paste it in the field below.", trim: true },

    // Documents (Tab: application-documents)
    // 1. Required Documents section
    showRequiredDocs: { type: Boolean, default: true },
    requiredDocsHeading: { type: String, default: "Documents Required", trim: true },
    requiredDocsDescription: { type: String, default: "These are the country documents required for this application.", trim: true },

    // 2. Normal Document Upload / Passport section
    showPassportUpload: { type: Boolean, default: true },
    passportUploadLabel: { type: String, default: "Passport Upload", trim: true },
    uploadButtonText: { type: String, default: "Upload", trim: true },
    previewButtonText: { type: String, default: "Preview", trim: true },
    replaceButtonText: { type: String, default: "Replace File", trim: true },
    removeButtonText: { type: String, default: "Remove", trim: true },
    passportUploadedText: { type: String, default: "Passport uploaded", trim: true },

    // 3. Optional Documents section
    showOptionalDocs: { type: Boolean, default: true },
    optionalDocsHeading: { type: String, default: "Optional Documents", trim: true },
    optionalDocsDescription: { type: String, default: "You can also attach other documents in the same Drive link.", trim: true },

    // 4. Google Drive Upload section
    showGDriveUpload: { type: Boolean, default: true },
  },

  /**
   * Editable copy and labels for the User Profile Page (Navbar > Profile)
   */
  userProfilePageCopy: {
    // Header & Action Buttons
    backToDashboardText: { type: String, default: "Back to Dashboard", trim: true },
    profileActiveBadgeText: { type: String, default: "Profile Active", trim: true },
    profileOverviewTabText: { type: String, default: "Profile & Overview", trim: true },
    securityPrivacyTabText: { type: String, default: "Security & Privacy", trim: true },
    editProfileButtonText: { type: String, default: "Edit Profile", trim: true },
    saveChangesButtonText: { type: String, default: "Save Changes", trim: true },
    cancelButtonText: { type: String, default: "Cancel", trim: true },
    noEmailText: { type: String, default: "No email added", trim: true },
    notAddedPhoneText: { type: String, default: "Not added", trim: true },

    // Personal Information Section
    personalInfoTitle: { type: String, default: "Personal Information", trim: true },
    fullNameLabel: { type: String, default: "Full Name", trim: true },
    fullNamePlaceholder: { type: String, default: "Enter your full name", trim: true },
    emailAddressLabel: { type: String, default: "Email Address", trim: true },
    emailPlaceholder: { type: String, default: "Enter email address", trim: true },
    emailHelperText: { type: String, default: "Email cannot be changed", trim: true },
    mobileNumberLabel: { type: String, default: "Mobile Number", trim: true },
    phonePlaceholder: { type: String, default: "Enter phone number", trim: true },
    phoneHelperText: { type: String, default: "Use OTP verification to add or change your mobile number.", trim: true },
    phoneOtpSelectHelperText: { type: String, default: "Choose a country code and enter a 10-digit mobile number.", trim: true },
    phoneOtpEnterHelperText: { type: String, default: "Enter the OTP sent to this mobile number.", trim: true },
    phoneOtpConfirmPrompt: { type: String, default: "Send an OTP to confirm this mobile number.", trim: true },
    phoneCountrySearchPlaceholder: { type: String, default: "Search country", trim: true },
    ageLabel: { type: String, default: "Age", trim: true },
    agePlaceholder: { type: String, default: "Enter your age", trim: true },
    genderLabel: { type: String, default: "Gender", trim: true },
    genderPlaceholder: { type: String, default: "Select gender", trim: true },
    genderOptionMale: { type: String, default: "Male", trim: true },
    genderOptionFemale: { type: String, default: "Female", trim: true },
    genderOptionOther: { type: String, default: "Other", trim: true },
    addPhoneButtonText: { type: String, default: "Add mobile no.", trim: true },
    changePhoneButtonText: { type: String, default: "Change mobile no.", trim: true },
    sendOtpButtonText: { type: String, default: "Send OTP", trim: true },
    phoneResendOtpText: { type: String, default: "Resend OTP", trim: true },
    phoneVerifySaveButtonText: { type: String, default: "Verify & Save", trim: true },

    // Account Overview Section
    accountOverviewTitle: { type: String, default: "Account Overview", trim: true },
    memberSinceLabel: { type: String, default: "Member Since", trim: true },
    accountEmailLabel: { type: String, default: "Email Address", trim: true },
    accountPhoneLabel: { type: String, default: "Phone Number", trim: true },
    accountStatusLabel: { type: String, default: "Account Status", trim: true },
    accountStatusValue: { type: String, default: "Active", trim: true },
      badgeAddedText: { type: String, default: "Added", trim: true },
      badgeEmailAddedText: { type: String, default: "Added", trim: true },
      badgePhoneAddedText: { type: String, default: "Added", trim: true },
      badgeAddEmailText: { type: String, default: "Add email", trim: true },
      badgeAddPhoneText: { type: String, default: "Add phone", trim: true },

      // Security Section
      securityTitle: { type: String, default: "Security", trim: true },
      securityDescription: { type: String, default: "Keep your account secure with a strong password.", trim: true },
      createPasswordDescription: { type: String, default: "Create a password so this account can also sign in with email and password.", trim: true },
      changePasswordButtonText: { type: String, default: "Change Password", trim: true },
      createPasswordButtonText: { type: String, default: "Create Password", trim: true },
      currentPasswordFieldLabel: { type: String, default: "Current Password", trim: true },
      createPasswordFieldLabel: { type: String, default: "Create Password", trim: true },
      newPasswordFieldLabel: { type: String, default: "New Password", trim: true },
      reenterPasswordFieldLabel: { type: String, default: "Re-enter Password", trim: true },
      confirmNewPasswordFieldLabel: { type: String, default: "Confirm New Password", trim: true },
      passwordRulesHelperText: { type: String, default: "Min 8 chars, 1 uppercase, 1 lowercase, 1 digit, 1 special char", trim: true },
      securityCancelButtonText: { type: String, default: "Cancel", trim: true },
      createPasswordSubmitText: { type: String, default: "Create Password", trim: true },
      updatePasswordSubmitText: { type: String, default: "Update Password", trim: true },

      // Account Deletion Section
      deletionTitle: { type: String, default: "Account Deletion", trim: true },
      deletionDescription: { type: String, default: "Permanently delete your account and all associated profile data.", trim: true },
      deleteAccountButtonText: { type: String, default: "Delete Account", trim: true },
      deleteModalTitle: { type: String, default: "Verify Your Identity", trim: true },
      deleteModalSubtitle: { type: String, default: "For your security, please verify your identity before permanently deleting your account.", trim: true },
      deleteConfirmTitle: { type: String, default: "Are you sure?", trim: true },
      deleteConfirmSubtitle: { type: String, default: "This action cannot be undone. All your profile data, applications, and history will be permanently deleted.", trim: true },
    },

  /**
   * Editable copy and labels for the User Dashboard Page (Navbar > Dashboard)
   */
  userDashboardPageCopy: {
    // Header & Actions
    backToHomepageText: { type: String, default: "Back to Homepage", trim: true },
    heroHeading: { type: String, default: "Your visa applications", trim: true },
    overviewSubtitle: { type: String, default: "Here's an overview of your visa applications.", trim: true },
    myProfileButtonText: { type: String, default: "My Profile", trim: true },
    newApplicationButtonText: { type: String, default: "New Application", trim: true },
    signOutButtonText: { type: String, default: "Sign Out", trim: true },

    // Your Account Card
    yourAccountTitle: { type: String, default: "YOUR ACCOUNT", trim: true },
    emailLabel: { type: String, default: "Email", trim: true },
    phoneLabel: { type: String, default: "Phone", trim: true },
    emptyAccountPlaceholder: { type: String, default: "—", trim: true },

    // Summary Statistics Cards & Status Tabs
    totalApplicationsLabel: { type: String, default: "Total Applications", trim: true },
    approvedLabel: { type: String, default: "Approved", trim: true },
    underReviewLabel: { type: String, default: "Under Review", trim: true },
    pendingActionLabel: { type: String, default: "Pending Action", trim: true },

    // Urgent Action & All Caught Up Banner
    urgentNeedActionSingleText: { type: String, default: "application needs your action", trim: true },
    urgentNeedActionPluralText: { type: String, default: "applications need your action", trim: true },
    urgentMostUrgentPrefix: { type: String, default: "Most urgent:", trim: true },
    urgentTravelPrefix: { type: String, default: "travel", trim: true },
    urgentPayButtonPrefix: { type: String, default: "Pay", trim: true },
    urgentUploadDocsButtonText: { type: String, default: "Upload docs", trim: true },
    allCaughtUpTitle: { type: String, default: "You are all caught up", trim: true },
    allCaughtUpSubtitle: { type: String, default: "No pending payments or missing documents right now.", trim: true },

    // Received Visa Files Section
    receivedVisaFilesTitle: { type: String, default: "Received Visa Files", trim: true },
    receivedVisaFilesEmptyText: { type: String, default: "Approved visa files sent by admin will appear here.", trim: true },
    openFileButtonText: { type: String, default: "Open File", trim: true },
    sentOnPrefix: { type: String, default: "Sent on", trim: true },

    // My Applications Section & Filters
    myApplicationsTitle: { type: String, default: "My Applications", trim: true },
    searchCountryPlaceholder: { type: String, default: "Search country...", trim: true },
    travelDateRangePlaceholder: { type: String, default: "Travel date range", trim: true },
    sortTravelDateLabel: { type: String, default: "Travel date", trim: true },
    sortRecentlyAppliedLabel: { type: String, default: "Recently applied", trim: true },
    allStatusFilterLabel: { type: String, default: "All Status", trim: true },
    docPendingFilterLabel: { type: String, default: "Doc Pending", trim: true },
    uploadDriveLinkFilterLabel: { type: String, default: "Upload Drive Link", trim: true },
    underReviewFilterLabel: { type: String, default: "Under Review", trim: true },
    approvedFilterLabel: { type: String, default: "Approved", trim: true },
    rejectedFilterLabel: { type: String, default: "Rejected", trim: true },
    noApplicationsFoundText: { type: String, default: "No applications found.", trim: true },
    startNewApplicationButtonText: { type: String, default: "Start New Application", trim: true },

    // Application Card & Progress Bar
    pendingPaymentChipText: { type: String, default: "Pending payment", trim: true },
    documentsPendingChipText: { type: String, default: "Documents pending", trim: true },
    appIdLabel: { type: String, default: "App ID:", trim: true },
    appliedLabel: { type: String, default: "Applied:", trim: true },
    travelLabel: { type: String, default: "Travel:", trim: true },
    documentsUploadedText: { type: String, default: "Documents uploaded", trim: true },
    noDocumentsText: { type: String, default: "No documents", trim: true },
    passportUploadedText: { type: String, default: "Passport uploaded", trim: true },
    noPassportText: { type: String, default: "No passport", trim: true },
    driveLinkAddedText: { type: String, default: "Drive link added", trim: true },
    noDriveLinkText: { type: String, default: "No drive link", trim: true },
    govFeeLabel: { type: String, default: "Government Fee", trim: true },
    serviceFeeLabel: { type: String, default: "Our Service Fee", trim: true },
    gstLabel: { type: String, default: "GST", trim: true },
    totalAmountLabel: { type: String, default: "Total Amount", trim: true },
    travelDatePassedText: { type: String, default: "Travel date passed", trim: true },
    uploadDocumentsButtonText: { type: String, default: "Upload documents", trim: true },
    downloadVisaButtonText: { type: String, default: "Download visa", trim: true },
    viewButtonText: { type: String, default: "View", trim: true },
    expiredDateSubtitle: { type: String, default: "Update your travel date before completing payment.", trim: true },
    updateTravelDateButtonText: { type: String, default: "Update travel date", trim: true },
    stepAppliedLabel: { type: String, default: "Applied", trim: true },
    stepPaymentLabel: { type: String, default: "Payment", trim: true },
    stepDocumentsLabel: { type: String, default: "Documents", trim: true },
    stepReviewLabel: { type: String, default: "Review", trim: true },
    stepVisaLabel: { type: String, default: "Visa", trim: true },

    // Application Details Page Specific Copy (common fields above auto-sync with this page)
    detailsBackToAppsText: { type: String, default: "Back to applications", trim: true },
    detailsEyebrowText: { type: String, default: "Application Details", trim: true },
    detailsPendingUploadDocText: { type: String, default: "Pending Upload Doc", trim: true },
    detailsDestinationLabel: { type: String, default: "Destination", trim: true },
    detailsVisaTypeLabel: { type: String, default: "Visa Type", trim: true },
    detailsAppIdLabel: { type: String, default: "Application ID", trim: true },
    detailsAppliedOnLabel: { type: String, default: "Applied On", trim: true },
    detailsTravelDateLabel: { type: String, default: "Travel Date", trim: true },
    detailsReturnDateLabel: { type: String, default: "Return Date", trim: true },
    detailsNotSpecifiedText: { type: String, default: "Not specified", trim: true },
    detailsPaymentStatusLabel: { type: String, default: "Payment Status", trim: true },
    detailsPaymentCompletedText: { type: String, default: "Completed", trim: true },
    detailsTransactionIdLabel: { type: String, default: "Transaction ID", trim: true },
    detailsPaymentMethodLabel: { type: String, default: "Payment Method", trim: true },
    detailsTravellersLabel: { type: String, default: "Travellers", trim: true },
    detailsAmountPaidLabel: { type: String, default: "Amount paid", trim: true },
    detailsAmountDueLabel: { type: String, default: "Amount due", trim: true },
    detailsDownloadReceiptText: { type: String, default: "Download receipt", trim: true },
    detailsOpenVisaFileText: { type: String, default: "Open Visa File", trim: true },
    detailsTermsPrefixText: { type: String, default: "I agree to the", trim: true },
    detailsTermsLinkText: { type: String, default: "Terms & Conditions", trim: true },
    detailsTermsSuffixText: { type: String, default: "and understand that the amount above covers service charges only.", trim: true },
    detailsProceedToPaymentText: { type: String, default: "Proceed to Payment", trim: true },
    detailsVisaBannerEyebrow: { type: String, default: "Visa Approved & Received", trim: true },
    detailsVisaBannerTitle: { type: String, default: "Your approved visa is ready", trim: true },
    detailsPreviewButtonText: { type: String, default: "Preview", trim: true },
    detailsProgressTitle: { type: String, default: "Application progress", trim: true },
    detailsTravelerTitle: { type: String, default: "Traveler Details", trim: true },
    detailsPassportsUploadedSuffix: { type: String, default: "passports uploaded", trim: true },
    detailsAddTravelerText: { type: String, default: "Add traveler", trim: true },
    detailsTravelerVisaApprovedText: { type: String, default: "Visa Approved", trim: true },
    detailsTravelerSubmittedText: { type: String, default: "Submitted", trim: true },
    detailsTravelerDocsSubmittedText: { type: String, default: "Docs submitted", trim: true },
    detailsUploadPassportText: { type: String, default: "Upload passport", trim: true },
    detailsRemoveButtonText: { type: String, default: "Remove", trim: true },
    detailsReuploadButtonText: { type: String, default: "Re-upload", trim: true },
    detailsUploadDocsPrefix: { type: String, default: "Upload docs", trim: true },
    detailsDocsReadyPrefix: { type: String, default: "Docs ready", trim: true },
    detailsHideDocsPrefix: { type: String, default: "Hide docs", trim: true },
    detailsReplaceButtonText: { type: String, default: "Replace", trim: true },
    detailsDriveTitle: { type: String, default: "Documents & Google Drive", trim: true },
    detailsDriveSubtitle: { type: String, default: "One shared folder for all travelers", trim: true },
    detailsDriveSubtitlePrefix: { type: String, default: "One shared Drive folder for all", trim: true },
    detailsChecklistTitle: { type: String, default: "Documents Checklist", trim: true },
    detailsChecklistSubtitle: { type: String, default: "Required & optional documents for all travelers", trim: true },
    detailsDriveAlertHighlight: { type: String, default: "Documents are not uploaded on this page.", trim: true },
    detailsDriveAlertBody: { type: String, default: "Add them to your Google Drive folder, then", trim: true },
    detailsDriveAlertBold: { type: String, default: "upload the folder link in Step 2 below.", trim: true },
    detailsDriveGoToStep2Text: { type: String, default: "Go to step 2", trim: true },
    detailsDriveLinkSavedChip: { type: String, default: "Link saved", trim: true },
    detailsDriveLinkNeededChip: { type: String, default: "Link needed", trim: true },
    detailsDriveStep1Title: { type: String, default: "Add these documents to your Drive folder", trim: true },
    detailsDriveStep1Subtitle: { type: String, default: "Create one folder in your Google Drive and add these files in it for every traveler. Name files like Aarav_BirthCertificate.pdf.", trim: true },
    detailsDriveSameFolderNote: { type: String, default: "Required and optional documents go in the same Drive folder.", trim: true },
    detailsDriveTipText: { type: String, default: "Tip: name files with the traveler's name (for example Aarav_Aadhaar.pdf) and set sharing to \"Anyone with the link can view\".", trim: true },
    detailsDriveStep2Title: { type: String, default: "Upload your Drive folder link here", trim: true },
    detailsDriveStep2Subtitle: { type: String, default: "Paste the link of your Drive folder in the box below. First make sure the folder is shared with this setting:", trim: true },
    detailsDriveSetSharingLabel: { type: String, default: "Set sharing to", trim: true },
    detailsDriveSharingAccessBadge: { type: String, default: "Anyone with the link", trim: true },
    detailsDriveSharingRoleBadge: { type: String, default: "Viewer", trim: true },
    detailsSavedLabel: { type: String, default: "Saved", trim: true },
    detailsActionNeededLabel: { type: String, default: "Action needed", trim: true },
    detailsDriveSavedConfirmText: { type: String, default: "Google Drive link saved", trim: true },
    detailsDriveInputPlaceholder: { type: String, default: "https://drive.google.com/drive/folders/…", trim: true },
    detailsPasteButtonText: { type: String, default: "Paste", trim: true },
    detailsSaveLinkButtonText: { type: String, default: "Save link", trim: true },
    detailsUpdateLinkButtonText: { type: String, default: "Update link", trim: true },
    detailsDriveDashboardLaterNote: { type: String, default: "You can also add this link later from your application dashboard.", trim: true },
    detailsDriveGuideTitle: { type: String, default: "How to share your documents", trim: true },
    detailsDriveGuideStep1: { type: String, default: "Create one folder in your Google Drive.", trim: true },
    detailsDriveGuideStep2: { type: String, default: "Upload every document listed in step 1 for each traveler, with the traveler's name in the file name.", trim: true },
    detailsDriveGuideStep3: { type: String, default: "Right-click the folder, choose Share, and select Anyone with the link.", trim: true },
    detailsDriveGuideStep4: { type: String, default: "Set the role to Viewer, click Copy link and paste it in step 2.", trim: true },
    detailsDriveGuideGeneralAccessLabel: { type: String, default: "General access", trim: true },
    detailsDriveGuideRestrictedLabel: { type: String, default: "Restricted", trim: true },
    detailsDriveGuideFooterNote: { type: String, default: "Use the link of the folder, not of a single file.", trim: true },
    detailsFurtherInfoTitle: { type: String, default: "Further information", trim: true },
    detailsMessageLabel: { type: String, default: "Message for our team (optional)", trim: true },
    detailsMessagePlaceholder: { type: String, default: "Special requests, travel context, document explanations", trim: true },
    detailsSaveMessageButtonText: { type: String, default: "Save message", trim: true },
    detailsSavedMessageTitle: { type: String, default: "Saved message for our team", trim: true },
  },
    /** Shown on the landing page under the hero search bar as four editable highlight cards. */
    landingHeroHighlights: {
      type: [{
        icon: { type: String, trim: true, default: '' },
        title: { type: String, trim: true, default: '' },
        body: { type: String, trim: true, default: '' },
      }],
      default: []
  },
  /** Placeholder text shown inside the Landing Page hero search bar and Website Navbar search bar. */
  heroSearchPlaceholder: { type: String, trim: true, default: 'Search country' },
  navbarSearchPlaceholder: { type: String, trim: true, default: 'Search country' },
  /** Shown under the landing page hero search bar as popular tag buttons. */
  popularCountries: {
    type: [String],
    default: ["USA", "UK", "EU Schengen", "Dubai", "Japan"]
  },

  /**
   * Universal "Visa Type" applied to every country whose `useGlobalVisaType` flag is
   * true. Admin changes this from Admin → Controls → Universal visa type control.
   * Empty string means "no global set — fall back to the per-country `visaType`".
  */
  globalVisaType: { type: String, default: '', trim: true },
  visaTypeScopeValues: {
    all: { type: String, default: '', trim: true },
    single: { type: String, default: '', trim: true },
    some: { type: String, default: '', trim: true },
  },
  visaTypeScopeTargets: {
    singleCountryId: { type: String, trim: true, default: '' },
    someCountryIds: [{ type: String, trim: true }],
  },
  visaTypeSingleCountryOverrides: {
    type: [
      {
        countryId: { type: String, trim: true, required: true },
        visaType: { type: String, trim: true, required: true },
      },
    ],
    default: [],
  },
  /** Universal "Validity" applied the same way. */
  globalValidity: { type: String, default: '', trim: true },
  validityScopeValues: {
    all: { type: String, default: '', trim: true },
    single: { type: String, default: '', trim: true },
    some: { type: String, default: '', trim: true },
  },
  validityScopeTargets: {
    singleCountryId: { type: String, trim: true, default: '' },
    someCountryIds: [{ type: String, trim: true }],
  },
  validitySingleCountryOverrides: {
    type: [
      {
        countryId: { type: String, trim: true, required: true },
        validity: { type: String, trim: true, required: true },
      },
    ],
    default: [],
  },
  /** Universal "Length of Stay" applied the same way. */
  globalLengthOfStay: { type: String, default: '', trim: true },
  lengthOfStayScopeValues: {
    all: { type: String, default: '', trim: true },
    single: { type: String, default: '', trim: true },
    some: { type: String, default: '', trim: true },
  },
  lengthOfStayScopeTargets: {
    singleCountryId: { type: String, trim: true, default: '' },
    someCountryIds: [{ type: String, trim: true }],
  },
  lengthOfStaySingleCountryOverrides: {
    type: [
      {
        countryId: { type: String, trim: true, required: true },
        lengthOfStay: { type: String, trim: true, required: true },
      },
    ],
    default: [],
  },
  /** Universal "Entry" / entry type applied the same way. */
  globalEntryType: { type: String, default: '', trim: true },
  entryTypeScopeValues: {
    all: { type: String, default: '', trim: true },
    single: { type: String, default: '', trim: true },
    some: { type: String, default: '', trim: true },
  },
  entryTypeScopeTargets: {
    singleCountryId: { type: String, trim: true, default: '' },
    someCountryIds: [{ type: String, trim: true }],
  },
  entryTypeSingleCountryOverrides: {
    type: [
      {
        countryId: { type: String, trim: true, required: true },
        entryType: { type: String, trim: true, required: true },
      },
    ],
    default: [],
  },
  /** Universal "Processing Days" (free text e.g. "5-10", "2-3 weeks") applied the same way. */
  globalProcessingDays: { type: String, default: '', trim: true },
  processingDaysScopeValues: {
    all: { type: String, default: '', trim: true },
    single: { type: String, default: '', trim: true },
    some: { type: String, default: '', trim: true },
  },
  processingDaysScopeTargets: {
    singleCountryId: { type: String, trim: true, default: '' },
    someCountryIds: [{ type: String, trim: true }],
  },
  processingDaysSingleCountryOverrides: {
    type: [
      {
        countryId: { type: String, trim: true, required: true },
        processingDays: { type: String, trim: true, required: true },
      },
    ],
    default: [],
  },
  globalBasePrice: { type: Number, default: null },
  globalGovernmentFee: { type: Number, default: null },
  globalBasePriceVisibility: {
    applyToAllActiveCountries: { type: Boolean, default: true },
    selectedCountries: [{ type: String, trim: true }],
  },
  serviceFeeScopeValues: {
    all: { type: Number, default: null },
    single: { type: Number, default: null },
    some: { type: Number, default: null },
  },
  serviceFeeScopeTargets: {
    singleCountryId: { type: String, trim: true, default: '' },
    someCountryIds: [{ type: String, trim: true }],
  },
  governmentFeeCountryOverrides: {
    type: [{
      countryId: { type: String, trim: true, required: true },
      amount: { type: Number, min: 0, required: true },
      updatedAt: { type: Date, default: Date.now },
    }],
    default: []
  },
  serviceFeeCountryOverrides: {
    type: [{
      countryId: { type: String, trim: true, required: true },
      amount: { type: Number, min: 0, required: true },
      updatedAt: { type: Date, default: Date.now },
    }],
    default: []
  },
  globalGovernmentFeeVisibility: {
    applyToAllActiveCountries: { type: Boolean, default: true },
    selectedCountries: [{ type: String, trim: true }],
  },
  governmentFeeScopeValues: {
    all: { type: Number, default: null },
    single: { type: Number, default: null },
    some: { type: Number, default: null },
  },
  governmentFeeScopeTargets: {
    singleCountryId: { type: String, trim: true, default: '' },
    someCountryIds: [{ type: String, trim: true }],
  },
  globalEntryTypeVisibility: {
    applyToAllActiveCountries: { type: Boolean, default: true },
    selectedCountries: [{ type: String, trim: true }],
  },
  globalProcessingDaysVisibility: {
    applyToAllActiveCountries: { type: Boolean, default: true },
    selectedCountries: [{ type: String, trim: true }],
  },

  /**
   * Universal "Required Documents" — applied to every country whose
   * `useGlobalRequiredDocuments` flag is true. Stored as an ordered list of
   * doc keys; the labels come from the merged catalog (built-in + custom).
   */
  globalRequiredDocuments: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },

  /**
   * Universal optional/supporting documents. Uses the same country visibility
   * metadata as `globalRequiredDocuments`, but does not affect required upload
   * completion.
   */
  globalOptionalDocuments: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },
  globalOptionalDocumentsConfigured: { type: Boolean, default: false },
  requiredDocumentsHeading: { type: String, trim: true, default: 'Documents Required' },
  requiredDocumentsDescription: {
    type: String,
    trim: true,
    default: 'These are the country documents required for this application.'
  },
  optionalDocumentsHeading: { type: String, trim: true, default: 'Optional Documents' },
  optionalDocumentsDescription: {
    type: String,
    trim: true,
    default: 'You can also attach other documents in the same Drive link.'
  },

  /**
   * Admin-added document types extending the built-in catalog. Each entry is
   * `{ key, label }`. Keys are auto-prefixed with `custom_` on the server so
   * built-ins can never be accidentally overwritten.
   */
  customDocuments: {
    type: [{
      key: { type: String, trim: true, required: true },
      label: { type: String, trim: true, required: true },
      description: { type: String, trim: true, default: '' },
      icon: { type: String, trim: true, default: '' },
    }],
    default: []
  },

  /**
   * Per-key overrides for the built-in document catalog. This lets admins
   * change the public/admin-facing document name, helper description, and icon
   * without changing the stable key already referenced by countries/apps.
   */
  documentCatalogOverrides: {
    type: [{
      key: { type: String, trim: true, required: true },
      label: { type: String, trim: true, default: '' },
      description: { type: String, trim: true, default: '' },
      icon: { type: String, trim: true, default: '' },
      deleted: { type: Boolean, default: false },
    }],
    default: []
  },

  /**
   * Display toggles — when an admin turns a field off, every public country card and
   * the country details page hides that field. Stored on Settings so the toggle is
   * the same across all countries (admins can still override the underlying *value*
   * per country independently via Country Manager).
   */
  showVisaType: { type: Boolean, default: true },
  showValidity: { type: Boolean, default: true },
  showLengthOfStay: { type: Boolean, default: true },
  showEntryType: { type: Boolean, default: true },
  showProcessingDays: { type: Boolean, default: true },
  showRequiredDocuments: { type: Boolean, default: true },
  showVisaRequirements: { type: Boolean, default: false },
  showHowItWorks: { type: Boolean, default: true },
  showWhyBookNow: { type: Boolean, default: true },
  showDestinationDocuments: { type: Boolean, default: true },
  showWhatsIncluded: { type: Boolean, default: true },
  showFaqs: { type: Boolean, default: true },
  showDestinationRequiredDocs: { type: Boolean, default: true },
  showDestinationOptionalDocs: { type: Boolean, default: true },
  maintenanceModeEnabled: { type: Boolean, default: false },
  showPopularCountries: { type: Boolean, default: true },

  /** Global GST toggles applied to every user payment calculation. */
  gstEnabled: { type: Boolean, default: true },
  gstRate: { type: Number, default: 18 },

  /** Automated Database Backup & 15-Day Email Scheduler settings */
  backupEmail: { type: String, trim: true, default: '' },
  backupFrequencyDays: { type: Number, default: 15, min: 1, max: 365 },
  lastBackupSentAt: { type: Date, default: null },

  /** Reusable Custom Admin Role Presets (created in Admin -> Team Access & Admin Roles) */
  customAdminRolePresets: {
    type: [{
      key: { type: String, trim: true, required: true },
      label: { type: String, trim: true, required: true },
      shortLabel: { type: String, trim: true, default: '' },
      description: { type: String, trim: true, default: '' },
      badgeColor: { type: String, trim: true, default: 'sky' },
      permissions: { type: [String], default: [] },
      createdBy: { type: String, trim: true, lowercase: true, default: '' },
      createdAt: { type: Date, default: Date.now },
    }],
    default: [],
  },

  /** Payment Summary Page & Coupon Controls (managed under Admin -> Cards -> Payment Summary Page). */
  paymentSummaryPageConfig: {
    couponsEnabled: { type: Boolean, default: true },
    couponSectionLabel: { type: String, trim: true, default: 'Have a coupon code?' },
    couponPlaceholder: { type: String, trim: true, default: 'Enter coupon code' },
    couponApplyButtonText: { type: String, trim: true, default: 'Apply' },
    coupons: {
      type: [{
        id: { type: String, trim: true, required: true },
        code: { type: String, trim: true, uppercase: true, required: true },
        discountType: { type: String, enum: ['percentage', 'flat'], default: 'percentage' },
        discountValue: { type: Number, default: 0 },
        maxDiscount: { type: Number, default: 0 },
        minOrderAmount: { type: Number, default: 0 },
        applyOn: { type: String, enum: ['total', 'service_fee'], default: 'total' },
        active: { type: Boolean, default: true },
        description: { type: String, trim: true, default: '' },
      }],
      default: [],
    },
  },
}, {
  timestamps: true
});

module.exports = mongoose.model('Settings', settingsSchema);
