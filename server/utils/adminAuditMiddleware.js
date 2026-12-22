const { recordAdminAudit } = require('./adminCollabHub');

const formatStatusWord = (val) => {
  const s = String(val || '').trim().toLowerCase();
  if (!s) return 'Pending';
  if (s === 'review' || s === 'under_review') return 'Under Review';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

const summarizeSettingsBody = (body = {}) => {
  const keys = Object.keys(body || {});
  if (keys.some((k) => k.startsWith('razorpay') || k === 'gstEnabled' || k === 'gstRate')) {
    const changes = [];
    if (body.gstEnabled !== undefined) {
      changes.push({ field: 'Global GST', from: 'previous', to: body.gstEnabled ? 'Enabled' : 'Disabled' });
    }
    if (body.gstRate !== undefined) {
      changes.push({ field: 'GST Rate', from: 'previous', to: `${body.gstRate}%` });
    }
    if (body.razorpayKeyId !== undefined) {
      changes.push({ field: 'Razorpay Key ID', from: 'previous', to: String(body.razorpayKeyId).slice(0, 14) + '…' });
    }
    return {
      module: 'fees',
      sectionKey: 'payments-razorpay',
      sectionLabel: 'Body → Payments & GST (Razorpay)',
      action: 'settings.payments_updated',
      summary: 'Updated Razorpay / Global GST Configuration',
      changes,
      requiredPermissions: ['fees.view', 'fees.manage'],
      invalidateNamespaces: ['adminFees', 'adminSettings'],
    };
  }
  if (keys.includes('maintenanceModeEnabled') || keys.includes('maintenanceMessage')) {
    return {
      module: 'branding',
      sectionKey: 'maintenance-mode',
      sectionLabel: 'Settings → Maintenance Mode',
      action: 'settings.maintenance_updated',
      summary: `Maintenance Mode ${body.maintenanceModeEnabled ? 'Enabled' : body.maintenanceModeEnabled === false ? 'Disabled' : 'Updated'}`,
      changes: body.maintenanceModeEnabled !== undefined
        ? [{ field: 'Maintenance Mode', from: body.maintenanceModeEnabled ? 'OFF' : 'ON', to: body.maintenanceModeEnabled ? 'ON' : 'OFF' }]
        : [],
      requiredPermissions: ['system.maintenance', 'admins.manage'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.some((k) => k.toLowerCase().includes('logo') || k.toLowerCase().includes('navbar'))) {
    return {
      module: 'branding',
      sectionKey: 'site-logo',
      sectionLabel: 'Header → Logo & Navbar',
      action: 'settings.header_updated',
      summary: 'Updated Header Branding, Logo, or Navbar Settings',
      changes: [],
      requiredPermissions: ['frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.some((k) => k.toLowerCase().includes('seo') || k.toLowerCase().includes('meta') || k === 'faviconUrl')) {
    return {
      module: 'branding',
      sectionKey: 'seo-manager',
      sectionLabel: 'Settings → SEO Manager',
      action: 'settings.seo_updated',
      summary: 'Updated SEO Metadata & Social Tags',
      changes: [],
      requiredPermissions: ['seo.manage', 'frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.some((k) => k.toLowerCase().includes('theme'))) {
    return {
      module: 'branding',
      sectionKey: 'theme-settings',
      sectionLabel: 'Settings → Website Theme',
      action: 'settings.theme_updated',
      summary: 'Updated Website Theme & Color Palette',
      changes: [],
      requiredPermissions: ['frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.includes('paymentSummaryPageConfig')) {
    return {
      module: 'fees',
      sectionKey: 'payment-summary-coupons',
      sectionLabel: 'Body → Payment Summary & Coupons',
      action: 'settings.coupons_updated',
      summary: 'Updated Coupon Codes & Payment Summary Config',
      changes: [],
      requiredPermissions: ['fees.manage', 'fees.view'],
      invalidateNamespaces: ['adminSettings', 'adminFees'],
    };
  }
  if (keys.some((k) => k === 'heroSearchPlaceholder' || k === 'navbarSearchPlaceholder')) {
    return {
      module: 'branding',
      sectionKey: 'searchbar',
      sectionLabel: 'Body → Hero → Searchbar',
      action: 'settings.hero_updated',
      summary: 'Updated Searchbar Placeholder Settings',
      changes: [],
      requiredPermissions: ['frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.includes('landingHeroHighlights')) {
    return {
      module: 'branding',
      sectionKey: 'landing-highlights',
      sectionLabel: 'Body → Hero → Landing Highlights',
      action: 'settings.highlights_updated',
      summary: 'Updated Landing Page Hero Highlights',
      changes: [],
      requiredPermissions: ['frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.some((k) => k === 'popularCountries' || k === 'showPopularCountries')) {
    return {
      module: 'branding',
      sectionKey: 'filter',
      sectionLabel: 'Body → Hero → Filter',
      action: 'settings.filter_updated',
      summary: 'Updated Hero Filter & Popular Countries',
      changes: [],
      requiredPermissions: ['frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.includes('destinationWhyBookNow')) {
    return {
      module: 'branding',
      sectionKey: 'why-book-now',
      sectionLabel: 'Body → Visa Info → Why Book Now?',
      action: 'settings.visa_info_updated',
      summary: 'Updated Visa Info "Why Book Now?" Section',
      changes: [],
      requiredPermissions: ['visa_info.edit', 'frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.includes('destinationHowItWorks')) {
    return {
      module: 'branding',
      sectionKey: 'how-it-works',
      sectionLabel: 'Body → Visa Info → How It Works',
      action: 'settings.visa_info_updated',
      summary: 'Updated Visa Info "How It Works" Section',
      changes: [],
      requiredPermissions: ['visa_info.edit', 'frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.includes('destinationIncludedItems')) {
    return {
      module: 'branding',
      sectionKey: 'whats-included',
      sectionLabel: 'Body → Visa Info → What\'s Included',
      action: 'settings.visa_info_updated',
      summary: 'Updated Visa Info "What\'s Included" Section',
      changes: [],
      requiredPermissions: ['visa_info.edit', 'frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.includes('destinationFaqs')) {
    return {
      module: 'branding',
      sectionKey: 'faqs',
      sectionLabel: 'Body → Visa Info → FAQs',
      action: 'settings.visa_info_updated',
      summary: 'Updated Visa Info FAQs',
      changes: [],
      requiredPermissions: ['visa_info.edit', 'frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.some((k) => k === 'destinationVisaInfo' || k === 'destinationSectionHeadings' || k === 'destinationVisaRequirements')) {
    return {
      module: 'branding',
      sectionKey: 'info-section',
      sectionLabel: 'Body → Visa Info → Info Section',
      action: 'settings.visa_info_updated',
      summary: 'Updated Visa Information Page Copy',
      changes: [],
      requiredPermissions: ['visa_info.edit', 'frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.includes('userProfilePageCopy')) {
    return {
      module: 'branding',
      sectionKey: 'profile-manager',
      sectionLabel: 'Header → Profile Page',
      action: 'settings.profile_copy_updated',
      summary: 'Updated Profile Page Copy & Labels',
      changes: [],
      requiredPermissions: ['frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.includes('userDashboardPageCopy')) {
    return {
      module: 'branding',
      sectionKey: 'dashboard-manager',
      sectionLabel: 'Header → Dashboard Page',
      action: 'settings.dashboard_copy_updated',
      summary: 'Updated User Dashboard Copy & Labels',
      changes: [],
      requiredPermissions: ['frontend.branding'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  if (keys.some((k) => k === 'startApplicationPageCopy' || k.startsWith('enable') || k === 'allowedFileFormats')) {
    return {
      module: 'branding',
      sectionKey: 'upload-methods',
      sectionLabel: 'Body → Start Application Page',
      action: 'settings.start_app_updated',
      summary: 'Updated Start Application Page Settings',
      changes: [],
      requiredPermissions: ['visa_info.edit', 'frontend.branding', 'countries.manage'],
      invalidateNamespaces: ['adminSettings'],
    };
  }
  return {
    module: 'branding',
    sectionKey: 'adminSettings',
    sectionLabel: 'Settings → Website & Display',
    action: 'settings.updated',
    summary: `Updated Website Settings (${keys.slice(0, 3).join(', ') || 'General'})`,
    changes: [],
    requiredPermissions: ['frontend.branding', 'seo.manage', 'system.maintenance', 'admins.manage'],
    invalidateNamespaces: ['adminSettings', 'adminFees'],
  };
};

/**
 * Derive descriptive audit metadata from an Admin API mutation path & body,
 * prioritizing explicit `res.locals.auditMeta` set by controllers.
 */
const describeAdminMutation = (req, res, basePrefix = '') => {
  const rawPath = String(req.path || '/');
  // Normalize mounted router prefixes cleanly (adminRoutes mounts inside /api/admin)
  const cleanPath = rawPath.replace(/^\/admin(?=\/|$)/, '').replace(/\/+/g, '/') || '/';
  const method = req.method;
  const body = req.body || {};
  const override = res?.locals?.auditMeta || null;

  let baseMeta = null;

  const refundMatch = cleanPath.match(/^\/applications\/([^/]+)\/cancel-refund/);
  if (refundMatch) {
    const appId = refundMatch[1];
    baseMeta = {
      module: 'refunds',
      sectionKey: 'applications',
      sectionLabel: 'Activity Center → Applications (Refund)',
      action: 'application.refund',
      summary: `Issued refund on Application #${appId}`,
      targetType: 'Application',
      targetId: appId,
      severity: 'critical',
      requiredPermissions: ['applications.view', 'applications.manage', 'applications.refund'],
      invalidateNamespaces: ['adminApps', 'adminTx', 'adminAnalytics'],
      changes: body.amount ? [{ field: 'Refund Amount', from: 'Paid', to: `₹${body.amount}` }] : [],
    };
  } else if (cleanPath.startsWith('/applications')) {
    const travMatch = cleanPath.match(/^\/applications\/([^/]+)\/travelers\/(\d+)\/(status|visa-file)/);
    const statusMatch = cleanPath.match(/^\/applications\/([^/]+)\/status/);
    const visaMatch = cleanPath.match(/^\/applications\/([^/]+)\/visa-file/);
    const mailMatch = cleanPath.match(/^\/applications\/([^/]+)\/send-visa-mail/);
    const appMatch = cleanPath.match(/^\/applications\/([^/]+)/);
    const appId = (travMatch?.[1] || statusMatch?.[1] || visaMatch?.[1] || mailMatch?.[1] || appMatch?.[1] || '');

    if (travMatch) {
      const travNo = travMatch[2];
      const sub = travMatch[3];
      baseMeta = sub === 'visa-file'
        ? {
            module: 'applications',
            sectionKey: 'applications',
            sectionLabel: 'Activity Center → Applications',
            action: 'application.visa_uploaded',
            summary: `Uploaded approved visa for Traveler #${travNo} on Application #${appId}`,
            targetType: 'Application',
            targetId: appId,
            severity: 'important',
            changes: [{ field: `Traveler #${travNo} Visa`, from: 'Pending', to: 'Approved + Visa Uploaded' }],
          }
        : {
            module: 'applications',
            sectionKey: 'applications',
            sectionLabel: 'Activity Center → Applications',
            action: 'application.traveler_status_updated',
            summary: `Updated Traveler #${travNo} status on Application #${appId}`,
            targetType: 'Application',
            targetId: appId,
            severity: 'important',
            changes: body.status ? [{ field: `Traveler #${travNo} Status`, from: 'Previous', to: formatStatusWord(body.status) }] : [],
          };
    } else if (statusMatch) {
      baseMeta = {
        module: 'applications',
        sectionKey: 'applications',
        sectionLabel: 'Activity Center → Applications',
        action: 'application.status_updated',
        summary: `Updated Application #${appId} status to ${formatStatusWord(body.status)}`,
        targetType: 'Application',
        targetId: appId,
        severity: 'important',
        changes: body.status ? [{ field: 'Application Status', from: 'Previous', to: formatStatusWord(body.status) }] : [],
      };
    } else if (visaMatch) {
      baseMeta = {
        module: 'applications',
        sectionKey: 'applications',
        sectionLabel: 'Activity Center → Applications',
        action: 'application.visa_uploaded',
        summary: `Uploaded approved visa file for Application #${appId}`,
        targetType: 'Application',
        targetId: appId,
        severity: 'important',
      };
    } else if (mailMatch) {
      baseMeta = {
        module: 'applications',
        sectionKey: 'applications',
        sectionLabel: 'Activity Center → Applications',
        action: 'application.email_sent',
        summary: `Sent visa decision email for Application #${appId}`,
        targetType: 'Application',
        targetId: appId,
        severity: 'info',
      };
    } else {
      baseMeta = {
        module: 'applications',
        sectionKey: 'applications',
        sectionLabel: 'Activity Center → Applications',
        action: 'application.updated',
        summary: `Updated documents or traveler info on Application #${appId}`,
        targetType: 'Application',
        targetId: appId,
        severity: 'info',
      };
    }
    baseMeta.requiredPermissions = ['applications.view', 'applications.manage', 'analytics.view'];
    baseMeta.invalidateNamespaces = ['adminApps', 'adminAnalytics'];
  } else if (
    cleanPath.startsWith('/fees') ||
    cleanPath.startsWith('/fee-manager') ||
    cleanPath.startsWith('/service-fee-overrides') ||
    cleanPath.startsWith('/government-fee-overrides') ||
    (basePrefix === '/control' && (cleanPath.includes('/base-price') || cleanPath.includes('/government-fee')))
  ) {
    const cidMatch = cleanPath.match(/\/(?:fee-manager|service-fee-overrides|government-fee-overrides)\/([^/]+)/);
    baseMeta = {
      module: 'fees',
      sectionKey: 'fee-update-manager',
      sectionLabel: 'Body → Cards → Fee Update Manager',
      action: 'fees.updated',
      summary: cleanPath.includes('/bulk')
        ? `Bulk updated fees for ${(body.selectedCountries || []).length || 'multiple'} countries`
        : 'Updated Country / Global Fee Structure',
      targetType: 'FeeConfig',
      targetId: cidMatch?.[1] || 'global',
      severity: 'critical',
      requiredPermissions: ['fees.view', 'fees.manage', 'countries.manage'],
      invalidateNamespaces: ['adminFees', 'adminCountries', 'adminSettings'],
    };
  } else if (
    basePrefix === '/control' &&
    (cleanPath.includes('/required-documents') ||
      cleanPath.includes('/optional-documents') ||
      cleanPath.includes('/document-section-copy') ||
      cleanPath.includes('/custom-documents'))
  ) {
    const docActionLabel = cleanPath.includes('required-documents')
      ? 'Required Documents'
      : cleanPath.includes('optional-documents')
      ? 'Optional Documents'
      : cleanPath.includes('custom-documents')
      ? 'Custom Document Catalog'
      : 'Documents Section Copy';
    const docChanges = [];
    if (Array.isArray(body.requiredDocuments)) {
      docChanges.push({ field: 'Required Docs', from: 'Updated', to: `${body.requiredDocuments.length} items` });
    }
    if (Array.isArray(body.optionalDocuments)) {
      docChanges.push({ field: 'Optional Docs', from: 'Updated', to: `${body.optionalDocuments.length} items` });
    }
    if (body.heading || body.sectionHeading) {
      docChanges.push({ field: 'Section Heading', from: 'Updated', to: String(body.heading || body.sectionHeading) });
    }
    baseMeta = {
      module: 'countries',
      sectionKey: 'application-documents',
      sectionLabel: 'Body → Start Application → Documents',
      action: 'control.documents_updated',
      summary: `Updated ${docActionLabel}`,
      targetType: 'Settings',
      targetId: 'global',
      severity: 'important',
      changes: docChanges,
      requiredPermissions: ['visa_info.edit', 'countries.manage'],
      invalidateNamespaces: ['adminCountries', 'adminSettings', 'countries'],
    };
  } else if (cleanPath.startsWith('/countries') || cleanPath.startsWith('/visa') || basePrefix === '/control') {
    const cMatch = cleanPath.match(/^\/(?:countries|visa)\/([^/]+)/);
    const controlChanges = [];
    if (body.visaType) controlChanges.push({ field: 'Visa Type', from: 'Previous', to: String(body.visaType) });
    if (body.validity) controlChanges.push({ field: 'Validity', from: 'Previous', to: String(body.validity) });
    if (body.lengthOfStay) controlChanges.push({ field: 'Length of Stay', from: 'Previous', to: String(body.lengthOfStay) });
    if (body.entryType) controlChanges.push({ field: 'Entry Type', from: 'Previous', to: String(body.entryType) });
    if (body.processingDays) controlChanges.push({ field: 'Processing Days', from: 'Previous', to: String(body.processingDays) });
    if (body.key && body.value !== undefined) {
      controlChanges.push({ field: String(body.key), from: body.value ? 'Hidden' : 'Visible', to: body.value ? 'Visible' : 'Hidden' });
    }
    baseMeta = {
      module: 'countries',
      sectionKey: 'visa-details-table',
      sectionLabel: 'Body → Cards → Country Visa Details',
      action: 'country.updated',
      summary: cleanPath.includes('/visibility')
        ? `${body.isActive ? 'Activated' : 'Deactivated'} all countries`
        : cleanPath.includes('/unsplash')
        ? 'Refreshed Unsplash country banner images'
        : basePrefix === '/control'
        ? `Updated global visa rule (${cleanPath.replace(/^\//, '').replace(/-/g, ' ')})`
        : 'Updated Country Visa configuration',
      targetType: 'Country',
      targetId: cMatch?.[1] || 'global',
      severity: method === 'DELETE' ? 'critical' : 'important',
      changes: controlChanges,
      requiredPermissions: ['countries.view', 'countries.manage', 'visa_info.edit'],
      invalidateNamespaces: ['adminCountries', 'adminFees', 'adminSettings'],
    };
  } else if (cleanPath.startsWith('/auth-settings')) {
    const subTab = cleanPath.split('/').filter(Boolean).pop() || 'auth';
    baseMeta = {
      module: 'auth_settings',
      sectionKey: 'register-page',
      sectionLabel: 'Header → Login/Signup Settings',
      action: 'auth_settings.updated',
      summary: `Updated Login/Signup & OTP Settings (${subTab.toUpperCase()})`,
      targetType: 'Settings',
      targetId: 'global',
      severity: 'critical',
      requiredPermissions: ['auth_controls.manage', 'admins.manage'],
      invalidateNamespaces: ['adminSettings'],
    };
  } else if (cleanPath.startsWith('/settings')) {
    const sMeta = summarizeSettingsBody(body);
    baseMeta = {
      ...sMeta,
      targetType: 'Settings',
      targetId: 'global',
      severity: 'important',
    };
  } else if (cleanPath.startsWith('/pages')) {
    baseMeta = {
      module: 'pages',
      sectionKey: 'static-pages',
      sectionLabel: 'Footer → Static Pages',
      action: `page.${method.toLowerCase()}`,
      summary: `${method === 'DELETE' ? 'Deleted' : method === 'POST' ? 'Created' : 'Updated'} static page${body.title ? `: ${body.title}` : ''}`,
      targetType: 'StaticPage',
      targetId: cleanPath.split('/')[2] || '',
      severity: 'info',
      requiredPermissions: ['frontend.pages', 'frontend.branding'],
      invalidateNamespaces: ['adminPages'],
    };
  } else if (cleanPath.startsWith('/footer')) {
    baseMeta = {
      module: 'branding',
      sectionKey: 'footer-social-icons',
      sectionLabel: 'Footer → Social & Sections',
      action: 'footer.updated',
      summary: 'Updated Website Footer Layout or Social Icons',
      targetType: 'Footer',
      targetId: 'global',
      severity: 'info',
      requiredPermissions: ['frontend.branding', 'frontend.pages'],
      invalidateNamespaces: ['adminFooter', 'adminSettings'],
    };
  } else if (cleanPath.startsWith('/blog') || cleanPath.startsWith('/comments')) {
    baseMeta = {
      module: 'blogs',
      sectionKey: 'blog-manager',
      sectionLabel: 'Header → Blogs & Comments',
      action: `blog.${method.toLowerCase()}`,
      summary: cleanPath.includes('/comments')
        ? 'Moderated blog comment (pinned / deleted)'
        : cleanPath.includes('/publish')
        ? 'Toggled blog post publish status'
        : 'Updated blog post or category',
      targetType: 'Blog',
      targetId: cleanPath.split('/')[2] || '',
      severity: 'info',
      requiredPermissions: ['blogs.manage'],
      invalidateNamespaces: ['adminBlogs'],
    };
  } else if (basePrefix === '/backup' || cleanPath.startsWith('/backup')) {
    baseMeta = {
      module: 'backup',
      sectionKey: 'database-backup',
      sectionLabel: 'Settings → Database Backup',
      action: `backup.${method.toLowerCase()}`,
      summary: 'Executed Database Backup Action',
      targetType: 'Backup',
      targetId: 'system',
      severity: 'critical',
      requiredPermissions: ['system.backup', 'admins.manage'],
      invalidateNamespaces: [],
    };
  } else {
    baseMeta = {
      module: 'system',
      sectionKey: 'admin-access',
      sectionLabel: 'Admin Dashboard',
      action: `admin.${method.toLowerCase()}`,
      summary: `Updated settings (${cleanPath})`,
      targetType: 'System',
      targetId: '',
      severity: 'info',
      requiredPermissions: ['admins.manage'],
      invalidateNamespaces: [],
    };
  }

  if (override && typeof override === 'object') {
    return {
      ...baseMeta,
      ...override,
      changes: Array.isArray(override.changes) ? override.changes : baseMeta.changes || [],
    };
  }

  return baseMeta;
};

/**
 * Express middleware that automatically records rich Before/After audit logs & broadcasts live events
 * after any successful admin POST/PUT/PATCH/DELETE request completes.
 */
const auditAdminMutations = (basePrefix = '') => {
  return (req, res, next) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      return next();
    }

    res.on('finish', async () => {
      if (res.statusCode < 200 || res.statusCode >= 400) return;
      if (!req.adminAccess && req.user?.role !== 'admin') return;

      const meta = describeAdminMutation(req, res, basePrefix);
      if (meta.targetType === 'Application' && /^[a-f0-9]{24}$/i.test(String(meta.targetId || ''))) {
        try {
          const Application = require('../models/Application');
          const appDoc = await Application.findById(meta.targetId).select('applicationId countryName').lean();
          if (appDoc?.applicationId) {
            const oldId = String(meta.targetId);
            const realId = String(appDoc.applicationId);
            meta.targetId = realId;
            meta.summary = String(meta.summary || '').replace(new RegExp(`#${oldId}`, 'gi'), `#${realId}`);
          }
        } catch {
          // Non-blocking fallback
        }
      }

      recordAdminAudit({
        req,
        module: meta.module,
        action: meta.action,
        summary: meta.summary,
        targetType: meta.targetType,
        targetId: meta.targetId,
        severity: meta.severity,
        requiredPermissions: meta.requiredPermissions,
        invalidateNamespaces: meta.invalidateNamespaces,
        metadata: {
          sectionKey: meta.sectionKey || '',
          sectionLabel: meta.sectionLabel || '',
          changes: Array.isArray(meta.changes) ? meta.changes : [],
          targetLabel: meta.targetLabel || '',
          method: req.method,
          path: `${basePrefix}${req.path || ''}`,
        },
      });
    });

    return next();
  };
};

module.exports = {
  auditAdminMutations,
};
