const SECRET_KEY_RE = /(secret|password|pass|authkey|apikey|token)/i;

const HUMAN_LABELS = {
  heroSearchPlaceholder: 'Hero Search Placeholder',
  navbarSearchPlaceholder: 'Navbar Search Placeholder',
  landingHeroHighlights: 'Landing Highlights',
  showPopularCountries: 'Show Popular Filter',
  popularCountries: 'Popular Countries Filter',
  navbarLogo: 'Navbar Logo Image',
  navbarLogoHeight: 'Navbar Logo Height',
  navbarLogoOffsetX: 'Navbar Logo Horizontal Offset',
  footerLogo: 'Footer Logo Image',
  footerLogoHeight: 'Footer Logo Height',
  footerLogoOffsetX: 'Footer Logo Horizontal Offset',
  footerBrandPrimaryText: 'Brand Primary Text',
  footerBrandAccentText: 'Brand Accent Text',
  footerDescription: 'Footer Description',
  footerShowSupportedBy: 'Supported By Toggle',
  footerSupportedByText: 'Supported By Text',
  footerSupportedByLink: 'Supported By Link',
  footerCopyrightText: 'Copyright Text',
  customerChatEnabled: 'Chat Widget Enabled',
  customerChatMode: 'Chat Mode',
  customerChatLink: 'Chat External Link',
  customerChatTitle: 'Chat Widget Title',
  customerChatDescription: 'Chat Widget Description',
  customerChatHeaderTitle: 'Chat Header Title',
  customerChatHeaderSubtitle: 'Chat Header Subtitle',
  customerChatQuickTabs: 'Chat Quick Tabs',
  whatsappTemplate: 'WhatsApp Message Template',
  hideWhatsAppSection: 'Hide WhatsApp Section',
  seoWebsiteTitle: 'Website Title',
  seoMetaDescription: 'Meta Description',
  seoMetaKeywords: 'Meta Keywords',
  seoHomepageTitle: 'Homepage Title',
  seoHomepageDescription: 'Homepage Description',
  seoOpenGraphTitle: 'OpenGraph Title',
  seoOpenGraphDescription: 'OpenGraph Description',
  seoTwitterTitle: 'Twitter Card Title',
  seoTwitterDescription: 'Twitter Description',
  seoCanonicalUrl: 'Canonical URL',
  seoRobotsIndex: 'Search Indexing (Robots)',
  seoSitemapUrl: 'Sitemap URL',
  maintenanceModeEnabled: 'Maintenance Mode',
  enableGDriveUpload: 'Google Drive Upload',
  enableFileUpload: 'File Upload',
  showTravelerDetails: 'Show Traveler Details',
  allowedFileFormats: 'Allowed File Formats',
  showRequiredDocuments: 'Show Required Documents',
  showVisaRequirements: 'Show Visa Requirements',
  gstEnabled: 'Global GST',
  gstRate: 'GST Rate',
  razorpayKeyId: 'Razorpay Key ID',
  backupEmail: 'Backup Email',
  backupFrequencyDays: 'Backup Frequency (Days)',
};

const humanizeKey = (key = '') => {
  const clean = String(key || '').trim();
  if (!clean) return 'Field';
  if (HUMAN_LABELS[clean]) return HUMAN_LABELS[clean];
  return clean
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
};

const formatAuditVal = (val, key = '') => {
  if (SECRET_KEY_RE.test(key)) {
    return val ? '••••Configured' : 'Empty';
  }
  if (val === undefined || val === null || val === '') return 'Empty';
  if (typeof val === 'boolean') return val ? 'Enabled' : 'Disabled';
  if (typeof val === 'number') {
    return /size|height|width|offset|scale|distance|feather|spread/i.test(key)
      ? `${val}px`
      : /rate|percent|intensity/i.test(key)
      ? `${val}%`
      : String(val);
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return '0 items';
    if (val.every((v) => typeof v === 'string' || typeof v === 'number')) {
      const joined = val.join(', ');
      return joined.length > 48 ? `${joined.slice(0, 45)}… (${val.length})` : joined;
    }
    return `${val.length} items`;
  }
  if (typeof val === 'object') {
    return JSON.stringify(val).slice(0, 45);
  }
  const str = String(val).trim();
  if (/^data:image\//i.test(str)) return 'Uploaded Image';
  if (str.length > 48) return `${str.slice(0, 45)}…`;
  return str;
};

const valuesEqual = (a, b) => {
  if (a === b) return true;
  if ((a === undefined || a === null || a === '') && (b === undefined || b === null || b === '')) {
    return true;
  }
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return String(a) === String(b);
  }
};

const diffFlatObjects = (beforeObj = {}, afterObj = {}, candidateKeys = null, labelMap = {}, maxChanges = 8) => {
  const b = beforeObj && typeof beforeObj === 'object' ? beforeObj : {};
  const a = afterObj && typeof afterObj === 'object' ? afterObj : {};
  const keys = Array.isArray(candidateKeys) && candidateKeys.length > 0
    ? candidateKeys
    : Array.from(new Set([...Object.keys(b), ...Object.keys(a)]));

  const changes = [];
  for (const key of keys) {
    if (key.startsWith('_') || key === 'createdAt' || key === 'updatedAt') continue;
    const prevVal = b[key];
    const nextVal = a[key];
    if (valuesEqual(prevVal, nextVal)) continue;
    const label = labelMap[key] || humanizeKey(key);
    changes.push({
      field: label,
      from: formatAuditVal(prevVal, key),
      to: formatAuditVal(nextVal, key),
    });
    if (changes.length >= maxChanges) break;
  }
  return changes;
};

const diffObjectArrays = (beforeArr = [], afterArr = [], prefix = 'Item', labelSelector = (it, i) => it?.title || it?.label || it?.question || it?.code || `#${i + 1}`, maxChanges = 6) => {
  const prev = Array.isArray(beforeArr) ? beforeArr : [];
  const next = Array.isArray(afterArr) ? afterArr : [];
  const changes = [];

  if (prev.length !== next.length) {
    changes.push({
      field: `${prefix} Count`,
      from: `${prev.length} items`,
      to: `${next.length} items`,
    });
  }

  const maxLen = Math.max(prev.length, next.length);
  for (let i = 0; i < maxLen && changes.length < maxChanges; i++) {
    const pItem = prev[i];
    const nItem = next[i];
    if (!pItem && nItem) {
      changes.push({
        field: `Added ${prefix}`,
        from: 'None',
        to: formatAuditVal(labelSelector(nItem, i)),
      });
    } else if (pItem && !nItem) {
      changes.push({
        field: `Removed ${prefix}`,
        from: formatAuditVal(labelSelector(pItem, i)),
        to: 'Removed',
      });
    } else if (pItem && nItem && !valuesEqual(pItem, nItem)) {
      const subKeys = Object.keys({ ...pItem, ...nItem }).filter((k) => !k.startsWith('_'));
      const itemLabel = labelSelector(nItem, i);
      for (const sk of subKeys) {
        if (!valuesEqual(pItem[sk], nItem[sk])) {
          changes.push({
            field: `${prefix} "${String(itemLabel).slice(0, 20)}" ${humanizeKey(sk)}`,
            from: formatAuditVal(pItem[sk], sk),
            to: formatAuditVal(nItem[sk], sk),
          });
          break;
        }
      }
    }
  }
  return changes.slice(0, maxChanges);
};

const detectTypographySection = (changedKeys = []) => {
  const k = changedKeys[0] || '';
  if (/^(nav|navbar)/i.test(k)) return { sectionKey: 'navbar-font-size', sectionLabel: 'Header → Navbar Font Size' };
  if (/^(hero|highlight|baseBody|mobileScale)/i.test(k)) return { sectionKey: 'hero-font-size', sectionLabel: 'Body → Hero (Font & Preview)' };
  if (/^(countryCard|primaryButton)/i.test(k)) return { sectionKey: 'cards-font-size', sectionLabel: 'Body → Cards (Font & Preview)' };
  if (/^(countryTab|countryHero|countrySection|countryCardItem|countryPrice)/i.test(k)) {
    return { sectionKey: 'info-page-font-size', sectionLabel: 'Body → Visa Info (Font & Preview)' };
  }
  if (/^(app|summaryTotal)/i.test(k)) return { sectionKey: 'start-app-font-size', sectionLabel: 'Body → Start Application (Font & Preview)' };
  if (/^paySummary/i.test(k)) return { sectionKey: 'payment-summary-font-size', sectionLabel: 'Body → Payment Summary (Font & Preview)' };
  if (/^(blog|insideBlog)/i.test(k)) return { sectionKey: 'blog-manager', sectionLabel: 'Header → Blogs (Typography)' };
  if (/^notif/i.test(k)) return { sectionKey: 'user-notification-setting', sectionLabel: 'Header → User Notification Setting' };
  if (/^profile/i.test(k)) return { sectionKey: 'profile-manager', sectionLabel: 'Header → Profile (Typography)' };
  if (/^dashboard/i.test(k)) return { sectionKey: 'dashboard-manager', sectionLabel: 'Header → Dashboard (Typography)' };
  if (/^auth/i.test(k)) return { sectionKey: 'register-page', sectionLabel: 'Header → Login/Signup (Typography)' };
  if (/^footer/i.test(k)) return { sectionKey: 'footer-font-size', sectionLabel: 'Footer → Font Size' };
  return { sectionKey: 'hero-font-size', sectionLabel: 'Website Typography Settings' };
};

const detectStartAppSection = (changedKeys = []) => {
  const joined = changedKeys.join(',').toLowerCase();
  if (/calendar|travel|arrival|return|date|month|year/.test(joined)) {
    return { sectionKey: 'calendar-manager', sectionLabel: 'Body → Start Application → Calendar' };
  }
  if (/traveler|passport|email|phone|gender|dob|nationality|passenger/.test(joined)) {
    return { sectionKey: 'traveler-form-manager', sectionLabel: 'Body → Start Application → Traveler Form' };
  }
  return { sectionKey: 'upload-methods', sectionLabel: 'Body → Start Application → Document Uploads' };
};

const detectDestHeadingsSection = (changedKeys = []) => {
  const k = changedKeys[0] || '';
  if (/howItWorks/i.test(k)) return { sectionKey: 'how-it-works', sectionLabel: 'Body → Visa Info → How It Works' };
  if (/whyBookNow/i.test(k)) return { sectionKey: 'why-book-now', sectionLabel: 'Body → Visa Info → Why Book Now?' };
  if (/visaRequirements|documents/i.test(k)) return { sectionKey: 'documents', sectionLabel: 'Body → Visa Info → Documents Required' };
  if (/whatsIncluded/i.test(k)) return { sectionKey: 'whats-included', sectionLabel: 'Body → Visa Info → What\'s Included' };
  if (/faqs/i.test(k)) return { sectionKey: 'faqs', sectionLabel: 'Body → Visa Info → FAQs' };
  return { sectionKey: 'info-section', sectionLabel: 'Body → Visa Info → Info Section' };
};

/**
 * Inspect Settings before/after snapshots for `PUT /api/admin/settings` and emit exact section routing + field diffs.
 */
const buildSettingsAuditMeta = (beforeDoc = {}, payload = {}, afterDoc = {}) => {
  const keys = Object.keys(payload || {});
  const changes = [];
  let sectionKey = 'adminSettings';
  let sectionLabel = 'Settings → Website & Display';
  let module = 'branding';
  let action = 'settings.updated';
  let summary = 'Updated Website Settings';
  let requiredPermissions = ['frontend.branding'];
  let invalidateNamespaces = ['adminSettings'];

  if (keys.some((k) => k === 'heroSearchPlaceholder' || k === 'navbarSearchPlaceholder')) {
    sectionKey = 'searchbar';
    sectionLabel = 'Body → Hero → Searchbar';
    action = 'settings.searchbar_updated';
    changes.push(...diffFlatObjects(beforeDoc, afterDoc, ['heroSearchPlaceholder', 'navbarSearchPlaceholder']));
    summary = 'Updated Searchbar Placeholder Settings';
  } else if (keys.some((k) => k === 'popularCountries' || k === 'showPopularCountries')) {
    sectionKey = 'filter';
    sectionLabel = 'Body → Hero → Filter';
    action = 'settings.filter_updated';
    changes.push(...diffFlatObjects(beforeDoc, afterDoc, ['showPopularCountries', 'popularCountries']));
    summary = 'Updated Hero Filter & Popular Countries';
  } else if (keys.includes('landingHeroHighlights')) {
    sectionKey = 'landing-highlights';
    sectionLabel = 'Body → Hero → Landing Highlights';
    action = 'settings.highlights_updated';
    changes.push(...diffObjectArrays(beforeDoc.landingHeroHighlights, afterDoc.landingHeroHighlights, 'Highlight'));
    summary = 'Updated Landing Page Hero Highlights';
  } else if (keys.some((k) => k.startsWith('navbarLogo'))) {
    sectionKey = 'site-logo';
    sectionLabel = 'Header → Navbar → Logo';
    action = 'settings.logo_updated';
    changes.push(...diffFlatObjects(beforeDoc, afterDoc, ['navbarLogo', 'navbarLogoHeight', 'navbarLogoOffsetX']));
    summary = 'Updated Navbar Logo & Position';
  } else if (keys.includes('frontendTypography')) {
    const bTypo = beforeDoc.frontendTypography || {};
    const aTypo = afterDoc.frontendTypography || {};
    const typoChanges = diffFlatObjects(bTypo, aTypo, null, {}, 8);
    const changedRawKeys = Object.keys({ ...bTypo, ...aTypo }).filter(
      (k) => !k.startsWith('_') && !valuesEqual(bTypo[k], aTypo[k])
    );
    const sec = detectTypographySection(changedRawKeys);
    sectionKey = sec.sectionKey;
    sectionLabel = sec.sectionLabel;
    action = 'settings.typography_updated';
    changes.push(...typoChanges);
    summary = `Updated ${sec.sectionLabel.split('→').pop().trim()}`;
    requiredPermissions = ['frontend.branding', 'blogs.manage'];
  } else if (keys.includes('userProfilePageCopy')) {
    sectionKey = 'profile-manager';
    sectionLabel = 'Header → Profile Page';
    action = 'settings.profile_copy_updated';
    changes.push(...diffFlatObjects(beforeDoc.userProfilePageCopy, afterDoc.userProfilePageCopy, null, {}, 8));
    summary = 'Updated Profile Page Copy & Labels';
  } else if (keys.includes('userDashboardPageCopy')) {
    sectionKey = 'dashboard-manager';
    sectionLabel = 'Header → Dashboard Page';
    action = 'settings.dashboard_copy_updated';
    changes.push(...diffFlatObjects(beforeDoc.userDashboardPageCopy, afterDoc.userDashboardPageCopy, null, {}, 8));
    summary = 'Updated User Dashboard Copy & Labels';
  } else if (keys.includes('destinationHowItWorks')) {
    sectionKey = 'how-it-works';
    sectionLabel = 'Body → Visa Info → How It Works';
    action = 'settings.visa_info_updated';
    if (keys.includes('destinationSectionHeadings')) {
      changes.push(...diffFlatObjects(beforeDoc.destinationSectionHeadings, afterDoc.destinationSectionHeadings, ['howItWorksHeading', 'howItWorksSubtitle'], {}, 4));
    }
    changes.push(...diffObjectArrays(beforeDoc.destinationHowItWorks, afterDoc.destinationHowItWorks, 'Step'));
    summary = 'Updated Visa Info "How It Works" Section';
    requiredPermissions = ['visa_info.edit', 'frontend.branding'];
  } else if (keys.includes('destinationWhyBookNow')) {
    sectionKey = 'why-book-now';
    sectionLabel = 'Body → Visa Info → Why Book Now?';
    action = 'settings.visa_info_updated';
    if (keys.includes('destinationSectionHeadings')) {
      changes.push(...diffFlatObjects(beforeDoc.destinationSectionHeadings, afterDoc.destinationSectionHeadings, ['whyBookNowHeading', 'whyBookNowBadge', 'whyBookNowSubtitle'], {}, 4));
    }
    changes.push(...diffObjectArrays(beforeDoc.destinationWhyBookNow, afterDoc.destinationWhyBookNow, 'Reason'));
    summary = 'Updated "Why Book Now?" Section';
    requiredPermissions = ['visa_info.edit', 'frontend.branding'];
  } else if (keys.includes('destinationIncludedItems')) {
    sectionKey = 'whats-included';
    sectionLabel = 'Body → Visa Info → What\'s Included';
    action = 'settings.visa_info_updated';
    if (keys.includes('destinationSectionHeadings')) {
      changes.push(...diffFlatObjects(beforeDoc.destinationSectionHeadings, afterDoc.destinationSectionHeadings, ['whatsIncludedHeading', 'whatsIncludedSubtitle'], {}, 4));
    }
    changes.push(...diffObjectArrays(beforeDoc.destinationIncludedItems, afterDoc.destinationIncludedItems, 'Item'));
    summary = 'Updated "What\'s Included" Section';
    requiredPermissions = ['visa_info.edit', 'frontend.branding'];
  } else if (keys.includes('destinationFaqs')) {
    sectionKey = 'faqs';
    sectionLabel = 'Body → Visa Info → FAQs';
    action = 'settings.visa_info_updated';
    if (keys.includes('destinationSectionHeadings')) {
      changes.push(...diffFlatObjects(beforeDoc.destinationSectionHeadings, afterDoc.destinationSectionHeadings, ['faqsHeading', 'faqsSubtitle'], {}, 4));
    }
    changes.push(...diffObjectArrays(beforeDoc.destinationFaqs, afterDoc.destinationFaqs, 'FAQ'));
    summary = 'Updated Visa Info FAQs';
    requiredPermissions = ['visa_info.edit', 'frontend.branding'];
  } else if (keys.includes('destinationVisaRequirements') || keys.includes('showRequiredDocuments') || keys.includes('showVisaRequirements')) {
    sectionKey = 'documents';
    sectionLabel = 'Body → Visa Info → Documents Required';
    action = 'settings.visa_info_updated';
    changes.push(...diffFlatObjects(beforeDoc, afterDoc, ['showRequiredDocuments', 'showVisaRequirements']));
    if (keys.includes('destinationVisaRequirements')) {
      changes.push(...diffObjectArrays(beforeDoc.destinationVisaRequirements, afterDoc.destinationVisaRequirements, 'Requirement'));
    }
    summary = 'Updated Visa Info Documents Section';
    requiredPermissions = ['visa_info.edit', 'frontend.branding'];
  } else if (keys.includes('destinationSectionHeadings') || keys.includes('destinationVisaInfo')) {
    const bHead = beforeDoc.destinationSectionHeadings || {};
    const aHead = afterDoc.destinationSectionHeadings || {};
    const changedHeadKeys = Object.keys({ ...bHead, ...aHead }).filter(
      (k) => !k.startsWith('_') && !valuesEqual(bHead[k], aHead[k])
    );
    const sec = keys.includes('destinationSectionHeadings')
      ? detectDestHeadingsSection(changedHeadKeys)
      : { sectionKey: 'info-section', sectionLabel: 'Body → Visa Info → Info Section' };
    sectionKey = sec.sectionKey;
    sectionLabel = sec.sectionLabel;
    action = 'settings.visa_info_updated';
    changes.push(...diffFlatObjects(bHead, aHead, null, {}, 8));
    if (keys.includes('destinationVisaInfo')) {
      changes.push(...diffFlatObjects(beforeDoc.destinationVisaInfo, afterDoc.destinationVisaInfo, null, {}, 8));
    }
    summary = `Updated ${sectionLabel.split('→').pop().trim()}`;
    requiredPermissions = ['visa_info.edit', 'frontend.branding'];
  } else if (keys.some((k) => ['enableGDriveUpload', 'enableFileUpload', 'allowedFileFormats', 'showTravelerDetails', 'startApplicationPageCopy'].includes(k))) {
    const bCopy = beforeDoc.startApplicationPageCopy || {};
    const aCopy = afterDoc.startApplicationPageCopy || {};
    const changedCopyKeys = Object.keys({ ...bCopy, ...aCopy }).filter(
      (k) => !k.startsWith('_') && !valuesEqual(bCopy[k], aCopy[k])
    );
    const sec = detectStartAppSection([...keys, ...changedCopyKeys]);
    sectionKey = sec.sectionKey;
    sectionLabel = sec.sectionLabel;
    action = 'settings.start_app_updated';
    changes.push(...diffFlatObjects(beforeDoc, afterDoc, ['enableGDriveUpload', 'enableFileUpload', 'showTravelerDetails', 'allowedFileFormats']));
    changes.push(...diffFlatObjects(bCopy, aCopy, null, {}, 6));
    summary = `Updated ${sectionLabel.split('→').pop().trim()}`;
    requiredPermissions = ['visa_info.edit', 'frontend.branding', 'countries.manage'];
  } else if (keys.includes('paymentSummaryPageConfig')) {
    module = 'fees';
    sectionKey = 'payment-summary-coupons';
    sectionLabel = 'Body → Payment Summary → Coupon Codes';
    action = 'settings.coupons_updated';
    const bPay = beforeDoc.paymentSummaryPageConfig || {};
    const aPay = afterDoc.paymentSummaryPageConfig || {};
    changes.push(...diffFlatObjects(bPay, aPay, ['couponsEnabled', 'couponSectionLabel', 'couponPlaceholder', 'couponApplyButtonText'], {}, 6));
    if (!valuesEqual(bPay.coupons, aPay.coupons)) {
      changes.push(...diffObjectArrays(bPay.coupons, aPay.coupons, 'Coupon', (c) => c?.code || 'Coupon'));
    }
    summary = 'Updated Payment Summary & Coupon Codes';
    requiredPermissions = ['fees.view', 'fees.manage'];
    invalidateNamespaces = ['adminSettings', 'adminFees'];
  } else if (keys.some((k) => k.startsWith('footerCopyright'))) {
    sectionKey = 'footer-legal';
    sectionLabel = 'Footer → Legal';
    action = 'settings.footer_updated';
    changes.push(...diffFlatObjects(beforeDoc, afterDoc, ['footerCopyrightText']));
    summary = 'Updated Footer Legal & Copyright Text';
  } else if (keys.some((k) => k.startsWith('footer'))) {
    sectionKey = 'footer-description';
    sectionLabel = 'Footer → Left Side → Description';
    action = 'settings.footer_updated';
    changes.push(
      ...diffFlatObjects(beforeDoc, afterDoc, [
        'footerLogo',
        'footerLogoHeight',
        'footerLogoOffsetX',
        'footerBrandPrimaryText',
        'footerBrandAccentText',
        'footerDescription',
        'footerShowSupportedBy',
        'footerSupportedByText',
        'footerSupportedByLink',
      ])
    );
    summary = 'Updated Footer Branding & Description';
  } else if (keys.some((k) => k.startsWith('customerChat') || k === 'whatsappTemplate' || k === 'hideWhatsAppSection')) {
    sectionKey = 'customer-support';
    sectionLabel = 'Chat → Support Widget';
    action = 'settings.chat_widget_updated';
    changes.push(
      ...diffFlatObjects(beforeDoc, afterDoc, [
        'customerChatEnabled',
        'customerChatMode',
        'customerChatLink',
        'customerChatTitle',
        'customerChatDescription',
        'customerChatHeaderTitle',
        'customerChatHeaderSubtitle',
        'whatsappTemplate',
        'hideWhatsAppSection',
      ])
    );
    if (keys.includes('customerChatQuickTabs')) {
      changes.push(...diffObjectArrays(beforeDoc.customerChatQuickTabs, afterDoc.customerChatQuickTabs, 'Quick Tab'));
    }
    summary = 'Updated Customer Support Chat Widget';
    requiredPermissions = ['chat.view', 'chat.manage', 'frontend.branding'];
  } else if (keys.some((k) => k.startsWith('seo'))) {
    sectionKey = 'seo-manager';
    sectionLabel = 'Settings → SEO Manager';
    action = 'settings.seo_updated';
    changes.push(...diffFlatObjects(beforeDoc, afterDoc, keys.filter((k) => k.startsWith('seo')), {}, 8));
    summary = 'Updated SEO Metadata & Search Indexing';
    requiredPermissions = ['seo.manage', 'frontend.branding'];
  } else if (keys.some((k) => k === 'frontendTheme' || k === 'frontendThemePresets')) {
    sectionKey = 'theme-settings';
    sectionLabel = 'Settings → Website Theme';
    action = 'settings.theme_updated';
    if (beforeDoc.frontendTheme || afterDoc.frontendTheme) {
      changes.push(...diffFlatObjects(beforeDoc.frontendTheme || {}, afterDoc.frontendTheme || {}, ['preset', 'bg', 'surfaceBg', 'ink', 'muted', 'accent', 'buttonText'], {}, 8));
    }
    if (keys.includes('frontendThemePresets')) {
      changes.push(...diffObjectArrays(beforeDoc.frontendThemePresets, afterDoc.frontendThemePresets, 'Theme Preset', (p) => p?.name || 'Preset'));
    }
    summary = 'Updated Website Theme & Colors';
  } else if (keys.some((k) => k.startsWith('razorpay') || k === 'gstEnabled' || k === 'gstRate')) {
    module = 'fees';
    sectionKey = 'payments-razorpay';
    sectionLabel = 'Body → Cards → Payments - Razorpay';
    action = 'settings.payments_updated';
    changes.push(...diffFlatObjects(beforeDoc, afterDoc, ['gstEnabled', 'gstRate', 'razorpayKeyId', 'razorpayKeySecret']));
    summary = 'Updated Razorpay & Global GST Settings';
    requiredPermissions = ['fees.view', 'fees.manage'];
    invalidateNamespaces = ['adminSettings', 'adminFees'];
  } else if (keys.some((k) => k.startsWith('unsplash'))) {
    module = 'countries';
    sectionKey = 'country-images';
    sectionLabel = 'Body → Cards → Country Images (Unsplash)';
    action = 'settings.unsplash_updated';
    changes.push(...diffFlatObjects(beforeDoc, afterDoc, ['unsplashApplicationId', 'unsplashAccessKey', 'unsplashSecretKey']));
    summary = 'Updated Unsplash Image API Credentials';
    requiredPermissions = ['countries.manage', 'frontend.branding'];
  } else if (keys.some((k) => k === 'backupEmail' || k === 'backupFrequencyDays')) {
    module = 'backup';
    sectionKey = 'database-backup';
    sectionLabel = 'Settings → Database Backup';
    action = 'settings.backup_updated';
    changes.push(...diffFlatObjects(beforeDoc, afterDoc, ['backupEmail', 'backupFrequencyDays']));
    summary = 'Updated Database Backup Schedule';
    requiredPermissions = ['system.backup', 'admins.manage'];
  } else if (keys.includes('maintenanceModeEnabled')) {
    sectionKey = 'maintenance-mode';
    sectionLabel = 'Settings → Maintenance Mode';
    action = 'settings.maintenance_updated';
    changes.push(...diffFlatObjects(beforeDoc, afterDoc, ['maintenanceModeEnabled']));
    summary = `Maintenance Mode ${afterDoc.maintenanceModeEnabled ? 'Enabled' : 'Disabled'}`;
    requiredPermissions = ['system.maintenance', 'admins.manage'];
  } else {
    changes.push(...diffFlatObjects(beforeDoc, afterDoc, keys, {}, 8));
  }

  return {
    module,
    sectionKey,
    sectionLabel,
    action,
    summary: changes.length === 1 ? `${summary} (${changes[0].field})` : summary,
    changes: changes.slice(0, 8),
    requiredPermissions,
    invalidateNamespaces,
  };
};

module.exports = {
  humanizeKey,
  formatAuditVal,
  valuesEqual,
  diffFlatObjects,
  diffObjectArrays,
  buildSettingsAuditMeta,
};
