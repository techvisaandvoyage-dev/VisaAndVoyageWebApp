import { Fragment } from "react";
import {
  Plus,
  Edit3,
  Trash2,
  Loader2,
  BadgeCheck,
  ExternalLink,
  Save,
  CheckCircle,
  X,
  BookOpen,
  HelpCircle,
  FileText,
  ArrowRight,
  Link as LinkIcon,
  UploadCloud,
} from "lucide-react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import Modal from "../ui/Modal";
import Input, { Select, Textarea } from "../ui/Input";

/**
 * Renders the Footer control tabs (`dynamic-page`, `footer-description`,
 * `footer-social-icons`, `footer-legal`) and the Create/Edit Social Icon modal.
 */
export default function FooterAdminSections({
  isControlSectionVisible,
  onSelectSection,
  settingsForm,
  setSettingsForm,
  savingSettingsKey,
  saveSettingsPartial,
  DisplayToggle,
  handleSiteLogoFileChange,
  footerLogoMeta,
  setFooterLogoMeta,
  // Social icons state & actions
  footerSocialIcons,
  footerSocialIconsLoading,
  openCreateFooterSocialIconModal,
  openEditFooterSocialIconModal,
  handleFooterSocialIconStatusToggle,
  deleteFooterSocialIconItem,
  footerSocialIconActionId,
  // Social icon constants & helpers
  iconTypeOptions,
  iconTypeLabels,
  iconComponents,
  normalizeIconType,
  normalizeEmailValue,
  getIconTypeHelper,
  // Modal state & handlers
  footerSocialIconModalOpen,
  closeFooterSocialIconModal,
  footerSocialIconEditingId,
  footerSocialIconForm,
  setFooterSocialIconForm,
  footerSocialIconErrors,
  setFooterSocialIconErrors,
  savingFooterSocialIcon,
  submitFooterSocialIcon,
}) {
  const activeSocialIcons = (Array.isArray(footerSocialIcons) ? footerSocialIcons : []).filter(
    (icon) => icon?.isActive !== false
  );

  const previewModalIconType = normalizeIconType(footerSocialIconForm.type);
  const ModalPreviewIcon = iconComponents[previewModalIconType] || LinkIcon;

  return (
    <Fragment>
      {/* Dynamic Page Quick Hub */}
      <div className={isControlSectionVisible("dynamic-page") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
        <Card>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-6">
            <div>
              <h2 className="font-semibold text-text-primary">Dynamic Pages</h2>
              <p className="text-xs text-text-muted mt-1">
                Dynamic sections like Blogs, FAQs, and Custom Footer Pages are managed directly from their dedicated editors.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => onSelectSection?.("blog-manager")}
              className="group text-left rounded-2xl border border-border bg-surface-2/40 hover:bg-surface-2 hover:border-cyan/40 p-5 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-cyan/10 border border-cyan/20 text-cyan grid place-items-center">
                  <BookOpen size={18} />
                </div>
                <ArrowRight size={15} className="text-text-muted group-hover:text-cyan group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-sm font-semibold text-text-primary">Blogs & Articles</p>
              <p className="text-xs text-text-muted mt-1 leading-relaxed">
                Publish SEO travel guides and visa updates linked from your footer and navbar.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onSelectSection?.("faqs")}
              className="group text-left rounded-2xl border border-border bg-surface-2/40 hover:bg-surface-2 hover:border-cyan/40 p-5 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-cyan/10 border border-cyan/20 text-cyan grid place-items-center">
                  <HelpCircle size={18} />
                </div>
                <ArrowRight size={15} className="text-text-muted group-hover:text-cyan group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-sm font-semibold text-text-primary">Destination FAQs</p>
              <p className="text-xs text-text-muted mt-1 leading-relaxed">
                Edit frequently asked visa questions with per-country visibility controls.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onSelectSection?.("static-pages")}
              className="group text-left rounded-2xl border border-border bg-surface-2/40 hover:bg-surface-2 hover:border-cyan/40 p-5 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-cyan/10 border border-cyan/20 text-cyan grid place-items-center">
                  <FileText size={18} />
                </div>
                <ArrowRight size={15} className="text-text-muted group-hover:text-cyan group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-sm font-semibold text-text-primary">Static Footer Pages</p>
              <p className="text-xs text-text-muted mt-1 leading-relaxed">
                Create About, Terms, Privacy, or custom `/page/...` links organized by column.
              </p>
            </button>
          </div>
        </Card>
      </div>

      {/* Footer Brand, Logo & Description */}
      <div className={isControlSectionVisible("footer-description") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
        <Card>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
            <div className="flex-1 min-w-0">
              <h2 className="font-semibold text-text-primary">Footer Logo, Position &amp; Description</h2>
              <p className="text-xs text-text-muted mt-1">
                Upload a separate logo for the footer, adjust its size or move it left/right, and edit the description below it.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Save size={15} />}
              loading={savingSettingsKey === "footer-content"}
              onClick={() =>
                saveSettingsPartial(
                  "footer-content",
                  {
                    footerLogo: settingsForm.footerLogo ?? "",
                    footerLogoHeight: settingsForm.footerLogoHeight ?? 52,
                    footerLogoOffsetX: settingsForm.footerLogoOffsetX ?? 0,
                    footerDescription: settingsForm.footerDescription ?? "",
                  },
                  "Footer logo & description updated successfully."
                )
              }
            >
              Save Footer Settings
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-2xl border border-border bg-surface-2/25 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-text-primary">Footer Logo Upload (Separate from Navbar)</span>
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<Trash2 size={13} />}
                    disabled={!String(settingsForm.footerLogo || "").trim()}
                    onClick={() => {
                      setFooterLogoMeta?.(null);
                      setSettingsForm((prev) => ({ ...prev, footerLogo: "" }));
                    }}
                  >
                    Reset Logo
                  </Button>
                </div>

                <label
                  htmlFor="footer-logo-file-input"
                  className="flex items-center gap-3 rounded-xl border-2 border-dashed border-border hover:border-cyan bg-background px-4 py-3.5 cursor-pointer transition-colors"
                >
                  <div className="w-9 h-9 rounded-lg bg-surface-3 text-cyan grid place-items-center shrink-0">
                    <UploadCloud size={17} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-text-primary">
                      Click to upload Footer Logo (PNG, JPG, WEBP, SVG)
                    </div>
                    <div className="text-[11px] text-text-muted">
                      {footerLogoMeta?.width
                        ? `${footerLogoMeta.width}×${footerLogoMeta.height} px · ${footerLogoMeta.sizeKb} KB`
                        : "Auto-compressed to crisp WEBP under 50 KB"}
                    </div>
                  </div>
                  <input
                    id="footer-logo-file-input"
                    type="file"
                    accept="image/webp,image/png,image/jpeg,image/svg+xml,.webp,.png,.jpg,.jpeg,.svg"
                    onChange={async (e) => {
                      const inputEl = e.target;
                      const file = inputEl.files?.[0];
                      await handleSiteLogoFileChange?.(file, "footerLogo");
                      inputEl.value = "";
                    }}
                    className="sr-only"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="rounded-xl border border-border bg-background p-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-text-primary mb-1.5">
                      <span>Footer Logo Size</span>
                      <span className="text-cyan">{settingsForm.footerLogoHeight ?? 52}px</span>
                    </div>
                    <input
                      type="range"
                      min={24}
                      max={110}
                      value={settingsForm.footerLogoHeight ?? 52}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          footerLogoHeight: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-cyan cursor-pointer"
                    />
                  </div>

                  <div className="rounded-xl border border-border bg-background p-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-text-primary mb-1.5">
                      <span>Move Left / Right</span>
                      <div className="flex items-center gap-2">
                        <span className="text-cyan">{settingsForm.footerLogoOffsetX ?? 0}px</span>
                        {(settingsForm.footerLogoOffsetX ?? 0) !== 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSettingsForm((prev) => ({ ...prev, footerLogoOffsetX: 0 }))
                            }
                            className="text-[11px] font-semibold text-text-muted hover:text-text-primary underline cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="range"
                      min={-120}
                      max={120}
                      value={settingsForm.footerLogoOffsetX ?? 0}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          footerLogoOffsetX: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-cyan cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-surface-2/25 p-4">
                <Textarea
                  label="Footer Brand Description"
                  rows={4}
                  value={settingsForm.footerDescription ?? ""}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, footerDescription: e.target.value }))
                  }
                  placeholder="Your trusted partner for seamless visa applications worldwide."
                  helper="Shown below your footer logo. Leave empty to clear the text."
                />
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-border overflow-hidden shadow-sm">
              <div className="bg-surface-2 px-4 py-2.5 border-b border-border flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Live Website Preview
                </span>
                <span className="text-[11px] text-text-muted">Left column</span>
              </div>
              <div className="p-5 overflow-hidden" style={{ backgroundColor: "#E4D3B7", color: "#3d2f22" }}>
                <div className="mb-3 flex items-center">
                  <img
                    src={settingsForm.footerLogo || settingsForm.navbarLogo || "/images/visa-voyage-logo.webp"}
                    alt="Visa & Voyage"
                    style={{
                      height: `${settingsForm.footerLogoHeight ?? 52}px`,
                      transform: settingsForm.footerLogoOffsetX
                        ? `translateX(${settingsForm.footerLogoOffsetX}px)`
                        : undefined,
                    }}
                    className="block w-auto object-contain transition-transform"
                  />
                </div>
                <p className="text-[13px] leading-relaxed opacity-85 min-h-[38px]">
                  {String(settingsForm.footerDescription ?? "").trim() || (
                    <span className="italic opacity-55">No description text (blank)</span>
                  )}
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Footer Social Icons */}
      <div className={isControlSectionVisible("footer-social-icons") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-semibold text-text-primary">Footer Social Icons</h2>
                <span className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
                  {activeSocialIcons.length} active / {footerSocialIcons.length} total
                </span>
              </div>
              <p className="text-xs text-text-muted mt-1">
                Add, edit, toggle visibility, or remove social links shown in the website footer.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              className="shrink-0"
              leftIcon={<Plus size={15} />}
              onClick={openCreateFooterSocialIconModal}
            >
              Add New Icon
            </Button>
          </div>

          {!footerSocialIconsLoading && footerSocialIcons.length > 0 && (
            <div className="mb-5 rounded-2xl border border-border overflow-hidden">
              <div className="bg-surface-2 px-4 py-2 border-b border-border flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Live Website Strip Preview
                </span>
                <span className="text-[11px] text-text-muted">
                  Showing {activeSocialIcons.length} active {activeSocialIcons.length === 1 ? "icon" : "icons"}
                </span>
              </div>
              <div className="px-5 py-4 flex flex-wrap items-center gap-2.5" style={{ backgroundColor: "#E4D3B7" }}>
                {activeSocialIcons.length === 0 ? (
                  <span className="text-xs italic" style={{ color: "#6d5b49" }}>
                    All icons are currently disabled — none shown on website.
                  </span>
                ) : (
                  activeSocialIcons.map((icon) => {
                    const PreviewIcon = iconComponents[normalizeIconType(icon?.type)] || LinkIcon;
                    return (
                      <div
                        key={`preview-${icon._id}`}
                        title={icon.label}
                        className="w-9 h-9 rounded-lg flex items-center justify-center shadow-sm"
                        style={{
                          backgroundColor: "#EFE5D5",
                          color: "#3d2f22",
                          border: "1px solid rgba(61, 47, 34, 0.14)",
                        }}
                      >
                        <PreviewIcon size={16} />
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {footerSocialIconsLoading ? (
            <div className="rounded-2xl border border-border bg-surface-2/40 px-4 py-10 text-center text-sm text-text-muted">
              Loading footer social icons...
            </div>
          ) : footerSocialIcons.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface-2/20 px-4 py-10 text-center">
              <p className="text-sm font-medium text-text-primary">No footer social icons added yet.</p>
              <p className="mt-1 text-xs text-text-muted">
                Create your first icon and it will appear automatically in the website footer when active.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {footerSocialIcons.map((icon) => {
                const iconId = String(icon?._id || "");
                const PreviewIcon = iconComponents[normalizeIconType(icon?.type)] || LinkIcon;
                const isBusy = footerSocialIconActionId === iconId;
                const isActive = icon.isActive !== false;
                return (
                  <div
                    key={iconId}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isActive ? "border-border bg-surface-2/25" : "border-border/70 bg-surface-2/10 opacity-75"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan/25 bg-cyan/10 text-cyan">
                          <PreviewIcon size={18} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-text-primary truncate">{icon.label}</p>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                isActive
                                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/25"
                                  : "bg-slate-500/15 text-text-muted border border-border"
                              }`}
                            >
                              {isActive ? "Active" : "Hidden"}
                            </span>
                          </div>
                          <p className="text-[11px] text-text-muted mt-0.5">
                            {iconTypeLabels[normalizeIconType(icon.type)] || "Custom Link"}
                          </p>
                          <a
                            href={icon.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1.5 inline-flex max-w-full items-center gap-1 text-xs text-cyan hover:text-cyan/80"
                          >
                            <span className="truncate">
                              {normalizeIconType(icon.type) === "email"
                                ? normalizeEmailValue(icon.url)
                                : icon.url}
                            </span>
                            <ExternalLink size={11} className="shrink-0" />
                          </a>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3.5 pt-3 border-t border-border/70 flex flex-wrap items-center justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<Edit3 size={13} />}
                        onClick={() => openEditFooterSocialIconModal(icon)}
                        disabled={isBusy}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={isBusy ? <Loader2 size={13} className="animate-spin" /> : <BadgeCheck size={13} />}
                        onClick={() => handleFooterSocialIconStatusToggle(icon)}
                        disabled={isBusy}
                      >
                        {isActive ? "Hide" : "Enable"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={isBusy ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                        onClick={() => deleteFooterSocialIconItem(icon)}
                        disabled={isBusy}
                        className="text-red-400 hover:bg-red-500/10 hover:text-red-300"
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Footer Legal & Copyright */}
      <div className={isControlSectionVisible("footer-legal") ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
        <Card
          title="Legal & Copyright Footer"
          description="Edit both the legal attribution text and the copyright line shown at the bottom of your website footer."
        >
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 bg-surface-2/60 p-4 rounded-xl border border-border">
              <div className="flex-1">
                <h3 className="text-sm font-semibold text-text-primary">Show Legal Attribution Text</h3>
                <p className="text-xs text-text-muted mt-1">
                  Toggle visibility of the attribution line on the bottom-left next to the copyright text.
                </p>
              </div>
              <DisplayToggle
                active={settingsForm.footerShowSupportedBy}
                busy={savingSettingsKey === "footer-legal"}
                onClick={() => {
                  const nextValue = !settingsForm.footerShowSupportedBy;
                  setSettingsForm((prev) => ({
                    ...prev,
                    footerShowSupportedBy: nextValue,
                  }));
                  saveSettingsPartial(
                    "footer-legal",
                    {
                      footerShowSupportedBy: nextValue,
                      footerSupportedByText: settingsForm.footerSupportedByText ?? "",
                      footerSupportedByLink: settingsForm.footerSupportedByLink ?? "",
                      footerCopyrightText: settingsForm.footerCopyrightText ?? "",
                    },
                    `Legal text is now ${nextValue ? "visible" : "hidden"}`
                  );
                }}
                labelOn="Visible"
                labelOff="Hidden"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Input
                label="Legal / Attribution Text"
                value={settingsForm.footerSupportedByText ?? ""}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    footerSupportedByText: e.target.value,
                  }))
                }
                placeholder="Supported by Krishna Agarwal & Associates"
                helper="Leave blank to show nothing for the legal attribution."
              />
              <Input
                label="Attribution Link URL"
                value={settingsForm.footerSupportedByLink ?? ""}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    footerSupportedByLink: e.target.value,
                  }))
                }
                placeholder="https://example.com"
                helper="Optional link wrapping the legal text. Leave empty for plain text."
              />
            </div>

            <Input
              label="Copyright Text"
              value={settingsForm.footerCopyrightText ?? ""}
              onChange={(e) =>
                setSettingsForm((prev) => ({
                  ...prev,
                  footerCopyrightText: e.target.value,
                }))
              }
              placeholder="© 2026 Visa & Voyage. All Rights Reserved."
              helper="Leave empty to hide the copyright notice completely."
            />

            {/* Bottom bar live preview */}
            <div className="rounded-2xl border border-border overflow-hidden">
              <div className="bg-surface-2 px-4 py-2 border-b border-border flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Live Bottom Bar Preview
                </span>
                <span className="text-[11px] text-text-muted">As seen on website</span>
              </div>
              <div
                className="px-5 py-3.5 text-xs flex flex-wrap items-center gap-3"
                style={{ backgroundColor: "#E4D3B7", color: "#5e4e3f" }}
              >
                {settingsForm.footerShowSupportedBy && String(settingsForm.footerSupportedByText ?? "").trim() ? (
                  <span className={settingsForm.footerSupportedByLink ? "underline underline-offset-2" : ""}>
                    {String(settingsForm.footerSupportedByText ?? "").trim()}
                  </span>
                ) : null}
                {String(settingsForm.footerCopyrightText ?? "").trim() ? (
                  <span>{String(settingsForm.footerCopyrightText ?? "").trim()}</span>
                ) : null}
                {(!settingsForm.footerShowSupportedBy || !String(settingsForm.footerSupportedByText ?? "").trim()) &&
                  !String(settingsForm.footerCopyrightText ?? "").trim() && (
                    <span className="italic opacity-65">Bottom legal & copyright bar is empty.</span>
                  )}
              </div>
            </div>

            <div className="flex justify-end border-t border-border pt-4">
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Save size={15} />}
                loading={savingSettingsKey === "footer-legal"}
                onClick={() =>
                  saveSettingsPartial(
                    "footer-legal",
                    {
                      footerShowSupportedBy: settingsForm.footerShowSupportedBy,
                      footerSupportedByText: settingsForm.footerSupportedByText ?? "",
                      footerSupportedByLink: settingsForm.footerSupportedByLink ?? "",
                      footerCopyrightText: settingsForm.footerCopyrightText ?? "",
                    },
                    "Legal & copyright footer settings updated successfully."
                  )
                }
              >
                Save Legal & Copyright
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Add / Edit Social Icon Modal */}
      <Modal
        isOpen={footerSocialIconModalOpen}
        onClose={savingFooterSocialIcon ? undefined : closeFooterSocialIconModal}
        title={footerSocialIconEditingId ? "Edit Footer Social Icon" : "Add Footer Social Icon"}
        size="lg"
      >
        <div className="space-y-5">
          {/* Quick visual platform picker */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-text-muted mb-2">
              Platform Icon
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {iconTypeOptions.map((option) => {
                const IconComp = iconComponents[option.value] || LinkIcon;
                const selected = previewModalIconType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      setFooterSocialIconForm((prev) => ({
                        ...prev,
                        type: option.value,
                        label: prev.label.trim() ? prev.label : option.label,
                      }));
                      setFooterSocialIconErrors((prev) => ({ ...prev, type: "", url: "" }));
                    }}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? "border-cyan bg-cyan/15 text-cyan"
                        : "border-border bg-surface-2/40 text-text-secondary hover:border-slate-400/50 hover:text-text-primary"
                    }`}
                  >
                    <IconComp size={14} className="shrink-0" />
                    <span className="truncate">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Icon Name / Label"
              value={footerSocialIconForm.label}
              onChange={(e) => {
                setFooterSocialIconForm((prev) => ({ ...prev, label: e.target.value }));
                if (footerSocialIconErrors.label) {
                  setFooterSocialIconErrors((prev) => ({ ...prev, label: "" }));
                }
              }}
              placeholder="Instagram"
              error={footerSocialIconErrors.label}
            />
            <Select
              label="Icon Type"
              value={footerSocialIconForm.type}
              onChange={(e) => {
                const nextType = normalizeIconType(e.target.value) || "instagram";
                setFooterSocialIconForm((prev) => ({ ...prev, type: nextType }));
                setFooterSocialIconErrors((prev) => ({ ...prev, type: "", url: "" }));
              }}
              options={iconTypeOptions}
              error={footerSocialIconErrors.type}
            />
          </div>

          <Input
            label="Icon URL / Link"
            value={footerSocialIconForm.url}
            onChange={(e) => {
              setFooterSocialIconForm((prev) => ({ ...prev, url: e.target.value }));
              if (footerSocialIconErrors.url) {
                setFooterSocialIconErrors((prev) => ({ ...prev, url: "" }));
              }
            }}
            placeholder={getIconTypeHelper(footerSocialIconForm.type)}
            helper={getIconTypeHelper(footerSocialIconForm.type)}
            error={footerSocialIconErrors.url}
          />

          <div className="rounded-2xl border border-border bg-surface-2/30 px-4 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-text-primary">Visibility Status</p>
              <p className="text-xs text-text-muted mt-1">
                Hidden icons remain saved in database and can be re-enabled anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setFooterSocialIconForm((prev) => ({ ...prev, isActive: prev.isActive === false }))
              }
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                footerSocialIconForm.isActive !== false
                  ? "border-emerald-500/25 bg-emerald-500/15 text-emerald-400"
                  : "border-border bg-background text-text-muted"
              }`}
            >
              {footerSocialIconForm.isActive !== false ? <CheckCircle size={14} /> : <X size={14} />}
              {footerSocialIconForm.isActive !== false ? "Active on Site" : "Hidden"}
            </button>
          </div>

          <div className="rounded-2xl border border-border bg-surface-2/20 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-text-muted mb-3">Preview</p>
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan/25 bg-cyan/10 text-cyan">
                <ModalPreviewIcon size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-text-primary">
                  {footerSocialIconForm.label.trim() || "Footer social icon"}
                </p>
                <p className="text-xs text-text-muted">
                  {iconTypeLabels[previewModalIconType] || "Custom Link"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end pt-2">
            <Button
              variant="secondary"
              onClick={closeFooterSocialIconModal}
              disabled={savingFooterSocialIcon}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              leftIcon={<Save size={15} />}
              loading={savingFooterSocialIcon}
              onClick={submitFooterSocialIcon}
            >
              {footerSocialIconEditingId ? "Save Changes" : "Create Icon"}
            </Button>
          </div>
        </div>
      </Modal>
    </Fragment>
  );
}
