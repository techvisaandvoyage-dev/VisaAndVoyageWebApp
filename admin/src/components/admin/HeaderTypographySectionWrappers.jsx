import { lazy, Suspense } from "react";
import { Bell, BookOpen, Clock, FileText, LayoutTemplate, Sliders, User } from "lucide-react";
import Card from "../ui/Card";

const BlogAdminPanel = lazy(() => import("../blog/BlogAdminPanel"));
const BlogTypographyStudio = lazy(() => import("../blog/BlogTypographyStudio"));
const HeaderTypographyStudio = lazy(() => import("./HeaderTypographyStudio"));
const BodyTypographyStudio = lazy(() => import("./BodyTypographyStudio"));
const UserProfileEditor = lazy(() => import("./UserProfileEditor"));
const UserDashboardEditor = lazy(() => import("./UserDashboardEditor"));

export const HeaderTypographySectionWrappers = ({
  isControlSectionVisible,
  activeNotifSectionTab,
  setActiveNotifSectionTab,
  activeBlogSectionTab,
  setActiveBlogSectionTab,
  activeProfileSectionTab,
  setActiveProfileSectionTab,
  activeDashboardSectionTab,
  setActiveDashboardSectionTab,
  settingsForm,
  setSettingsForm,
  savingSettingsKey,
  saveSettingsPartial,
  showToast,
}) => (
  <>
    <div
      className={
        isControlSectionVisible("user-notification-setting")
          ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch space-y-4"
          : "hidden"
      }
    >
      {isControlSectionVisible("user-notification-setting") && (
        <>
          <div className="rounded-2xl border border-border bg-surface p-2">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="tablist"
              aria-label="User notification settings and typography tabs"
            >
              {[
                { id: "manage", label: "Notification Settings", icon: Bell },
                { id: "notifications", label: "Notifications UI (Font & Preview)", icon: LayoutTemplate },
              ].map(({ id, label, icon: Icon }) => {
                const isActive = activeNotifSectionTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveNotifSectionTab(id)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "border-cyan bg-cyan text-white shadow-sm"
                        : "border-transparent text-text-secondary hover:border-slate-400/45 hover:text-text-primary"
                    }`}
                  >
                    <Icon size={15} className={isActive ? "text-white" : "text-text-muted"} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeNotifSectionTab === "manage" && (
            <Card>
              <div className="flex flex-col items-center justify-center text-center py-12 px-6">
                <div className="w-12 h-12 rounded-2xl border border-border bg-surface-2 text-cyan grid place-items-center mb-4">
                  <Clock size={22} />
                </div>
                <span className="inline-flex items-center rounded-full border border-border bg-surface-2 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-3">
                  Coming Soon in Future
                </span>
                <h2 className="text-base font-bold text-text-primary">No Settings Needed</h2>
                <p className="text-xs text-text-muted mt-1.5 max-w-md leading-relaxed">
                  User notification controls will be available here in a future update. Use the{" "}
                  <strong className="text-text-primary">Notifications UI (Font &amp; Preview)</strong> tab above to customize the notification bell dropdown font sizes.
                </p>
              </div>
            </Card>
          )}

          {activeNotifSectionTab === "notifications" && (
            <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading notifications preview...</div>}>
              <HeaderTypographyStudio
                mode="notifications"
                settingsForm={settingsForm}
                setSettingsForm={setSettingsForm}
                savingSettingsKey={savingSettingsKey}
                saveSettingsPartial={saveSettingsPartial}
              />
            </Suspense>
          )}
        </>
      )}
    </div>

    <div
      className={
        isControlSectionVisible("blog-manager")
          ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch space-y-4"
          : "hidden"
      }
    >
      {isControlSectionVisible("blog-manager") && (
        <>
          <div className="rounded-2xl border border-border bg-surface p-2">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="tablist"
              aria-label="Blogs management and typography tabs"
            >
              {[
                { id: "manage", label: "Manage Blogs", icon: BookOpen },
                { id: "blogs", label: "Blogs (Font & Preview)", icon: LayoutTemplate },
                { id: "inside-blog", label: "Inside Blogs (Font & Preview)", icon: FileText },
              ].map(({ id, label, icon: Icon }) => {
                const isActive = activeBlogSectionTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveBlogSectionTab(id)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "border-cyan bg-cyan text-white shadow-sm"
                        : "border-transparent text-text-secondary hover:border-slate-400/45 hover:text-text-primary"
                    }`}
                  >
                    <Icon size={15} className={isActive ? "text-white" : "text-text-muted"} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeBlogSectionTab === "manage" && (
            <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading blog manager...</div>}>
              <BlogAdminPanel />
            </Suspense>
          )}

          {(activeBlogSectionTab === "blogs" || activeBlogSectionTab === "inside-blog") && (
            <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading blog typography preview...</div>}>
              <BlogTypographyStudio
                mode={activeBlogSectionTab}
                settingsForm={settingsForm}
                setSettingsForm={setSettingsForm}
                savingSettingsKey={savingSettingsKey}
                saveSettingsPartial={saveSettingsPartial}
              />
            </Suspense>
          )}
        </>
      )}
    </div>

    <div
      className={
        isControlSectionVisible("profile-manager")
          ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch space-y-4"
          : "hidden"
      }
    >
      {isControlSectionVisible("profile-manager") && (
        <>
          <div className="rounded-2xl border border-border bg-surface p-2">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="tablist"
              aria-label="Profile content and typography tabs"
            >
              {[
                { id: "manage", label: "Manage Profile Content", icon: User },
                { id: "profile", label: "Profile Page (Font & Preview)", icon: LayoutTemplate },
              ].map(({ id, label, icon: Icon }) => {
                const isActive = activeProfileSectionTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveProfileSectionTab(id)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "border-cyan bg-cyan text-white shadow-sm"
                        : "border-transparent text-text-secondary hover:border-slate-400/45 hover:text-text-primary"
                    }`}
                  >
                    <Icon size={15} className={isActive ? "text-white" : "text-text-muted"} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeProfileSectionTab === "manage" && (
            <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading profile editor...</div>}>
              <UserProfileEditor showToast={showToast} />
            </Suspense>
          )}

          {activeProfileSectionTab === "profile" && (
            <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading profile typography preview...</div>}>
              <HeaderTypographyStudio
                mode="profile"
                settingsForm={settingsForm}
                setSettingsForm={setSettingsForm}
                savingSettingsKey={savingSettingsKey}
                saveSettingsPartial={saveSettingsPartial}
              />
            </Suspense>
          )}
        </>
      )}
    </div>

    <div
      className={
        isControlSectionVisible("dashboard-manager")
          ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch space-y-4"
          : "hidden"
      }
    >
      {isControlSectionVisible("dashboard-manager") && (
        <>
          <div className="rounded-2xl border border-border bg-surface p-2">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="tablist"
              aria-label="Dashboard content and multi-page typography tabs"
            >
              {[
                { id: "manage", label: "Manage Dashboard Content", icon: Sliders },
                { id: "dashboard", label: "Applications Dashboard (Font & Preview)", icon: LayoutTemplate },
                { id: "application-details", label: "Application Details (Font & Preview)", icon: FileText },
              ].map(({ id, label, icon: Icon }) => {
                const isActive = activeDashboardSectionTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveDashboardSectionTab(id)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "border-cyan bg-cyan text-white shadow-sm"
                        : "border-transparent text-text-secondary hover:border-slate-400/45 hover:text-text-primary"
                    }`}
                  >
                    <Icon size={15} className={isActive ? "text-white" : "text-text-muted"} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeDashboardSectionTab === "manage" && (
            <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading dashboard editor...</div>}>
              <UserDashboardEditor showToast={showToast} />
            </Suspense>
          )}

          {(activeDashboardSectionTab === "dashboard" || activeDashboardSectionTab === "application-details") && (
            <Suspense fallback={<div className="py-12 text-center text-sm text-[#64748b]">Loading dashboard typography preview...</div>}>
              <HeaderTypographyStudio
                mode={activeDashboardSectionTab}
                settingsForm={settingsForm}
                setSettingsForm={setSettingsForm}
                savingSettingsKey={savingSettingsKey}
                saveSettingsPartial={saveSettingsPartial}
              />
            </Suspense>
          )}
        </>
      )}
    </div>
  </>
);

export const BodyTypographySectionWrapper = ({
  isControlSectionVisible,
  settingsForm,
  setSettingsForm,
  savingSettingsKey,
  saveSettingsPartial,
}) => {
  const visible =
    isControlSectionVisible("hero-font-size") ||
    isControlSectionVisible("cards-font-size") ||
    isControlSectionVisible("info-page-font-size") ||
    isControlSectionVisible("start-app-font-size") ||
    isControlSectionVisible("payment-summary-font-size");
  if (!visible) return null;

  const mode = isControlSectionVisible("cards-font-size")
    ? "cards"
    : isControlSectionVisible("info-page-font-size")
      ? "info-page"
      : isControlSectionVisible("start-app-font-size")
        ? "start-app"
        : isControlSectionVisible("payment-summary-font-size")
          ? "payment-summary"
          : "hero";

  return (
    <div className="w-full max-w-none flex-1 xl:col-span-2 self-stretch">
      <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading font size studio...</div>}>
        <BodyTypographyStudio
          mode={mode}
          settingsForm={settingsForm}
          setSettingsForm={setSettingsForm}
          savingSettingsKey={savingSettingsKey}
          saveSettingsPartial={saveSettingsPartial}
        />
      </Suspense>
    </div>
  );
};
