import { Suspense } from "react";
import {
  Bell,
  BookOpen,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Image as ImageIcon,
  IndianRupee,
  Info,
  Loader2,
  Lock,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  UploadCloud,
  User,
} from "lucide-react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import Input, { Textarea } from "../ui/Input";

export const BodyUploadAndRazorpaySections = ({
  isControlSectionVisible,
  settingsForm,
  setSettingsForm,
  saveSettingsPartial,
  savingSettingsKey,
  handleInstantSettingToggle,
  instantToggleBusyKey,
  isRazorpayConfigured,
  isUnsplashConfigured,
  runUnsplashImageFetch,
  unsplashFetchRunning,
  unsplashFetchProgress,
  DEFAULT_START_APPLICATION_PAGE_COPY,
  FeeUpdateManager,
  showToast,
  fetchCountries,
}) => (
  <>
                  <Card className={isControlSectionVisible("upload-methods") ? "" : "hidden"}>
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h2 className="font-semibold text-text-primary">Document Uploads</h2>
                        <p className="text-xs text-text-muted">Manage active features and modules</p>
                      </div>
                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={<Save size={15} />}
                        loading={savingSettingsKey === "upload-controls"}
                        onClick={() =>
                          saveSettingsPartial(
                            "upload-controls",
                            {
                              enableGDriveUpload: settingsForm.enableGDriveUpload,
                              enableFileUpload: settingsForm.enableFileUpload,
                              showTravelerDetails: settingsForm.showTravelerDetails,
                              allowedFileFormats: settingsForm.allowedFileFormats,
                              startApplicationPageCopy: {
                                ...(settingsForm.startApplicationPageCopy || DEFAULT_START_APPLICATION_PAGE_COPY),
                                showGDriveUpload: settingsForm.enableGDriveUpload,
                              },
                            },
                            "Document upload and traveler visibility options saved."
                          )
                        }
                      >
                        Save controls
                      </Button>
                    </div>

                    <div className="space-y-6">
                  <div className="bg-surface-2 border border-border rounded-xl p-5">
                    <h3 className="text-sm font-semibold text-text-primary border-b border-border pb-3 mb-4 flex items-center gap-2">
                      <UploadCloud size={18} className="text-cyan" />
                      Document Upload methods
                    </h3>
                    <p className="text-xs text-text-muted mb-6">
                      Turn on one or both options. With both on, applicants see file uploads and Google Drive on the same screen-they can use either method (all files or one Drive link per traveler). Turn both upload methods off to hide document uploads until you enable at least one. Use <span className="text-text-primary font-medium">Save upload options</span> at the top when you are done - only that section is saved.
                    </p>
                    
                    <div className="space-y-4 max-w-lg">
                      <label className={`flex items-center justify-between bg-background p-4 rounded-xl border border-border cursor-pointer hover:border-cyan/30 transition-colors ${instantToggleBusyKey === "file-uploads-method" ? "opacity-60 cursor-wait" : ""}`}>
                        <div>
                          <p className="text-sm font-medium text-text-primary">File Uploads</p>
                          <p className="text-xs text-text-muted mt-0.5">Allow users to upload files (PDF, JPG, PNG)</p>
                        </div>
                        <div className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-1 ${settingsForm.enableFileUpload ? 'bg-emerald-500' : 'bg-surface-3 border border-border'}`}>
                          <input 
                            type="checkbox" 
                            className="sr-only" 
                            checked={settingsForm.enableFileUpload}
                            disabled={instantToggleBusyKey === "file-uploads-method"}
                            onChange={(e) =>
                              handleInstantSettingToggle({
                                key: "file-uploads-method",
                                nextValue: e.target.checked,
                                fieldKey: "enableFileUpload",
                                copyKey: "showPassportUpload",
                                label: "File Uploads",
                              })
                            }
                          />
                          <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${settingsForm.enableFileUpload ? 'translate-x-5' : 'translate-x-0'}`} />
                        </div>
                      </label>
                      
                      <label className={`flex items-center justify-between bg-background p-4 rounded-xl border border-border cursor-pointer hover:border-cyan/30 transition-colors ${instantToggleBusyKey === "gdrive-method" ? "opacity-60 cursor-wait" : ""}`}>
                        <div>
                          <p className="text-sm font-medium text-text-primary">Google Drive Links</p>
                          <p className="text-xs text-text-muted mt-0.5">Allow users to paste a link to a Google Drive folder</p>
                        </div>
                        <div className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-1 ${settingsForm.enableGDriveUpload ? 'bg-emerald-500' : 'bg-surface-3 border border-border'}`}>
                          <input 
                            type="checkbox" 
                            className="sr-only" 
                            checked={settingsForm.enableGDriveUpload}
                            disabled={instantToggleBusyKey === "gdrive-method"}
                            onChange={(e) =>
                              handleInstantSettingToggle({
                                key: "gdrive-method",
                                nextValue: e.target.checked,
                                fieldKey: "enableGDriveUpload",
                                copyKey: "showGDriveUpload",
                                label: "Google Drive Links",
                              })
                            }
                          />
                          <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${settingsForm.enableGDriveUpload ? 'translate-x-5' : 'translate-x-0'}`} />
                        </div>
                      </label>

                      <label className={`hidden items-center justify-between bg-background p-4 rounded-xl border border-border cursor-pointer hover:border-cyan/30 transition-colors ${instantToggleBusyKey === "traveler-details-method" ? "opacity-60 cursor-wait" : ""}`}>
                        <div>
                          <p className="text-sm font-medium text-text-primary">Traveler Details Section</p>
                          <p className="text-xs text-text-muted mt-0.5">Show or hide the My Travelers section in the user dashboard</p>
                        </div>
                        <div className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-1 ${settingsForm.showTravelerDetails ? 'bg-emerald-500' : 'bg-surface-3 border border-border'}`}>
                          <input 
                            type="checkbox" 
                            className="sr-only" 
                            checked={settingsForm.showTravelerDetails}
                            disabled={instantToggleBusyKey === "traveler-details-method"}
                            onChange={(e) =>
                              handleInstantSettingToggle({
                                key: "traveler-details-method",
                                nextValue: e.target.checked,
                                fieldKey: "showTravelerDetails",
                                label: "Traveler Details section",
                              })
                            }
                          />
                          <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${settingsForm.showTravelerDetails ? 'translate-x-5' : 'translate-x-0'}`} />
                        </div>
                      </label>

                      {/* Allowed File Formats */}
                      <div className="mt-6 border-t border-border pt-6">
                        <h4 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
                          Allowed File Formats
                        </h4>
                        <p className="text-[11px] text-text-muted mb-4">
                          Select which file formats are allowed for document uploads. Checked formats will be allowed, unchecked formats will be hidden and blocked.
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          {["pdf", "jpg", "jpeg", "png"].map((format) => {
                            const isChecked = Array.isArray(settingsForm.allowedFileFormats) && settingsForm.allowedFileFormats.includes(format);
                            return (
                              <label
                                key={format}
                                htmlFor={`allowed-format-checkbox-${format}`}
                                className="flex items-center gap-3 bg-background p-3 rounded-xl border border-border cursor-pointer hover:border-cyan/30 transition-colors"
                              >
                                <input
                                  type="checkbox"
                                  id={`allowed-format-checkbox-${format}`}
                                  className="w-4 h-4 rounded border-border text-cyan focus:ring-cyan bg-surface-2 focus:ring-offset-background"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setSettingsForm((p) => {
                                      const current = Array.isArray(p.allowedFileFormats)
                                        ? p.allowedFileFormats
                                        : ["pdf", "jpg", "jpeg", "png"];
                                      const next = checked
                                        ? (current.includes(format) ? current : [...current, format])
                                        : current.filter((x) => x !== format);
                                      return { ...p, allowedFileFormats: next };
                                    });
                                  }}
                                />
                                <span className="text-sm font-medium text-text-primary uppercase">
                                  {format}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>

              {/* ==========================================================
                  Universal Visa Type control - sets `Settings.globalVisaType`
                  and resets every country's `useGlobalVisaType=true`. Admins
                  can later override one country individually in Country Manager.
                  The toggle in the header hides the Visa Type tile on every
                  public card / details page when switched off.
                  ========================================================== */}
              {isControlSectionVisible("fee-update-manager") ? (
                <div className="w-full max-w-none flex-1">
                  <Suspense fallback={<div className="py-8 text-center text-sm text-[#64748b]">Loading fee manager...</div>}>
                    <FeeUpdateManager
                      isActive={isControlSectionVisible("fee-update-manager")}
                      showToast={showToast}
                      onFeesUpdated={fetchCountries}
                    />
                  </Suspense>
                </div>
              ) : null}

              <div className={isControlSectionVisible("country-images") ? "w-full min-w-0 max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                <Card className="w-full min-w-0 max-w-none">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-6 border-b border-border">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl border border-border bg-surface-2 text-cyan grid place-items-center shrink-0">
                        <ImageIcon size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h2 className="text-base font-bold text-text-primary">
                            Country Images — Unsplash
                          </h2>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              isUnsplashConfigured
                                ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-500"
                                : "border-amber-500/30 bg-amber-500/12 text-amber-400"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isUnsplashConfigured ? "bg-emerald-500" : "bg-amber-400"
                              }`}
                            />
                            {isUnsplashConfigured ? "Access Key Connected" : "Setup Required"}
                          </span>
                        </div>
                        <p className="text-xs text-text-muted mt-1 leading-relaxed">
                          Connect your Unsplash account to automatically pull high-quality landmark cover photos for your country cards.
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      className="shrink-0"
                      leftIcon={<Save size={15} />}
                      loading={savingSettingsKey === "unsplash"}
                      onClick={() =>
                        saveSettingsPartial(
                          "unsplash",
                          {
                            unsplashApplicationId: settingsForm.unsplashApplicationId,
                            unsplashAccessKey: settingsForm.unsplashAccessKey,
                            unsplashSecretKey: settingsForm.unsplashSecretKey,
                          },
                          "Unsplash settings saved."
                        )
                      }
                      id="save-settings-unsplash"
                    >
                      Save Unsplash
                    </Button>
                  </div>

                  <div className="space-y-6">
                    {/* Quick Step-by-Step Guide */}
                    <div className="rounded-2xl border border-border bg-surface-2/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 text-xs text-text-secondary leading-relaxed">
                        <Info size={16} className="text-cyan shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold text-text-primary">How to get your keys: </span>
                          Open{" "}
                          <a
                            href="https://unsplash.com/oauth/applications"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-cyan font-medium hover:underline inline-flex items-center gap-1"
                          >
                            Unsplash Applications
                            <ExternalLink size={11} />
                          </a>{" "}
                          → select your app → copy <strong className="text-text-primary">Access Key</strong> (required) and <strong className="text-text-primary">Application ID</strong> (optional).
                        </div>
                      </div>
                    </div>

                    {/* API Credentials Grid */}
                    <div className="rounded-2xl border border-border bg-surface-2/40 p-5 space-y-4">
                      <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                        <Lock size={15} className="text-cyan" />
                        Unsplash API Credentials
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Input
                          label="Application ID (Optional)"
                          value={settingsForm.unsplashApplicationId}
                          onChange={(e) =>
                            setSettingsForm((p) => ({ ...p, unsplashApplicationId: e.target.value }))
                          }
                          id="setting-unsplash-app-id"
                          placeholder="e.g. 948325"
                          helper="Reference ID from your Unsplash app."
                        />
                        <Input
                          label="Access Key *"
                          type="password"
                          value={settingsForm.unsplashAccessKey}
                          onChange={(e) =>
                            setSettingsForm((p) => ({ ...p, unsplashAccessKey: e.target.value }))
                          }
                          id="setting-unsplash-access-key"
                          placeholder="Paste Unsplash Access Key"
                          helper="Required to search & download country photos."
                        />
                        <Input
                          label="Secret Key (Optional)"
                          type="password"
                          value={settingsForm.unsplashSecretKey}
                          onChange={(e) =>
                            setSettingsForm((p) => ({ ...p, unsplashSecretKey: e.target.value }))
                          }
                          id="setting-unsplash-secret-key"
                          placeholder="Optional OAuth secret"
                          helper="Only needed for OAuth apps, not image fetching."
                        />
                      </div>
                    </div>

                    {/* Auto-Fetch Photos Panel */}
                    <div className="rounded-2xl border border-border bg-surface-2/40 p-5 space-y-4">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                            <Globe size={15} className="text-cyan" />
                            Auto-Fetch Country Cover Photos
                          </h3>
                          <p className="text-xs text-text-muted leading-relaxed max-w-2xl">
                            Searches Unsplash by country name and famous landmarks in safe background batches and updates your country cards automatically. Keep this tab open until completion.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            leftIcon={<ImageIcon size={15} />}
                            loading={unsplashFetchRunning}
                            disabled={unsplashFetchRunning}
                            onClick={() =>
                              runUnsplashImageFetch({
                                onlyMissing: false,
                                onlyTrending: false,
                                onlyActive: true,
                              })
                            }
                            id="btn-unsplash-fetch-active"
                          >
                            Fetch Active Countries
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            leftIcon={<ImageIcon size={15} />}
                            loading={unsplashFetchRunning}
                            disabled={unsplashFetchRunning}
                            onClick={() =>
                              runUnsplashImageFetch({
                                onlyMissing: false,
                                onlyTrending: false,
                                onlyActive: false,
                              })
                            }
                            id="btn-unsplash-fetch-all"
                          >
                            Fetch All Countries
                          </Button>
                        </div>
                      </div>

                      {unsplashFetchRunning && unsplashFetchProgress ? (
                        <div
                          className="flex items-center gap-2.5 rounded-xl border border-cyan/30 bg-cyan/10 px-3.5 py-2.5 text-xs font-medium text-text-primary"
                          role="status"
                          aria-live="polite"
                        >
                          <Loader2 size={14} className="text-cyan animate-spin shrink-0" />
                          <span>{unsplashFetchProgress}</span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </Card>
              </div>

              <div className={isControlSectionVisible("payments-razorpay") ? "w-full min-w-0 max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
                <Card className="w-full min-w-0 max-w-none">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-6 border-b border-border">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl border border-border bg-surface-2 text-cyan grid place-items-center shrink-0">
                        <CreditCard size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h2 className="text-base font-bold text-text-primary">
                            Payments &amp; GST — Razorpay
                          </h2>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              isRazorpayConfigured
                                ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-500"
                                : "border-amber-500/30 bg-amber-500/12 text-amber-400"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isRazorpayConfigured ? "bg-emerald-500" : "bg-amber-400"
                              }`}
                            />
                            {isRazorpayConfigured ? "Razorpay Connected" : "Setup Required"}
                          </span>
                          {String(settingsForm.razorpayKeyId || "").trim().startsWith("rzp_live_") && (
                            <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-500">
                              Live Mode
                            </span>
                          )}
                          {String(settingsForm.razorpayKeyId || "").trim().startsWith("rzp_test_") && (
                            <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                              Test Mode
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-text-muted mt-1 leading-relaxed">
                          Configure customer checkout payments and global GST tax percentage applied to service fees.
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      className="shrink-0"
                      leftIcon={<Save size={15} />}
                      loading={savingSettingsKey === "razorpay"}
                      onClick={() =>
                        saveSettingsPartial(
                          "razorpay",
                          {
                            razorpayKeyId: settingsForm.razorpayKeyId,
                            razorpayKeySecret: settingsForm.razorpayKeySecret,
                            gstEnabled: settingsForm.gstEnabled,
                            gstRate: Number.isFinite(Number(settingsForm.gstRate))
                              ? Number(settingsForm.gstRate)
                              : 0,
                          },
                          "Razorpay and GST settings saved."
                        )
                      }
                      id="save-settings-razorpay"
                    >
                      Save Razorpay &amp; GST
                    </Button>
                  </div>

                  <div className="space-y-6">
                    {/* Quick Guide */}
                    <div className="rounded-2xl border border-border bg-surface-2/60 p-4 flex items-start gap-2.5 text-xs text-text-secondary leading-relaxed">
                      <Info size={16} className="text-cyan shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-text-primary">Where to find API keys: </span>
                        Open Razorpay Dashboard → <strong className="text-text-primary">Account &amp; Settings</strong> → <strong className="text-text-primary">API Keys</strong>, then paste both <strong className="text-text-primary">Key ID</strong> and <strong className="text-text-primary">Key Secret</strong> from the same account.
                      </div>
                    </div>

                    {/* Section 1: Razorpay API Keys */}
                    <div className="rounded-2xl border border-border bg-surface-2/40 p-5 space-y-4">
                      <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                        <ShieldCheck size={16} className="text-cyan" />
                        Razorpay Checkout Credentials
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input
                          label="Key ID *"
                          type="text"
                          value={settingsForm.razorpayKeyId}
                          onChange={(e) =>
                            setSettingsForm((p) => ({ ...p, razorpayKeyId: e.target.value }))
                          }
                          id="setting-razorpay-key"
                          placeholder="rzp_live_... or rzp_test_..."
                          helper="Starts with rzp_live_ for real payments or rzp_test_ for testing."
                        />
                        <Input
                          label="Key Secret *"
                          type="password"
                          value={settingsForm.razorpayKeySecret}
                          onChange={(e) =>
                            setSettingsForm((p) => ({ ...p, razorpayKeySecret: e.target.value }))
                          }
                          id="setting-razorpay-secret"
                          placeholder="Paste Key Secret here"
                          helper="Kept encrypted on server — never shared publicly."
                        />
                      </div>
                    </div>

                    {/* Section 2: Global GST Tax Settings */}
                    <div className="rounded-2xl border border-border bg-surface-2/40 p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                          <IndianRupee size={16} className="text-cyan" />
                          Global GST Tax Configuration
                        </h3>
                        <span className="text-xs font-medium text-text-secondary rounded-xl border border-border bg-surface px-3 py-1">
                          {settingsForm.gstEnabled ? (
                            <>
                              Example: ₹1,000 service fee + {Number(settingsForm.gstRate || 0)}% GST ={" "}
                              <strong className="text-cyan">
                                ₹{Math.round(1000 * (1 + Number(settingsForm.gstRate || 0) / 100)).toLocaleString("en-IN")}
                              </strong>
                            </>
                          ) : (
                            "GST disabled — no extra tax added to service fees"
                          )}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                        <label
                          htmlFor="setting-gst-enabled-toggle"
                          className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-4 cursor-pointer hover:border-cyan/40 transition-colors"
                        >
                          <div>
                            <p className="text-sm font-semibold text-text-primary">Apply GST Globally</p>
                            <p className="text-xs text-text-muted mt-0.5">
                              Automatically add GST tax to the service fee across all countries.
                            </p>
                          </div>
                          <div
                            className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-1 shrink-0 ${
                              settingsForm.gstEnabled
                                ? "bg-emerald-500"
                                : "bg-surface-3 border border-border"
                            }`}
                          >
                            <input
                              id="setting-gst-enabled-toggle"
                              type="checkbox"
                              className="sr-only"
                              checked={settingsForm.gstEnabled}
                              onChange={(e) =>
                                setSettingsForm((p) => ({ ...p, gstEnabled: e.target.checked }))
                              }
                            />
                            <div
                              className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                                settingsForm.gstEnabled ? "translate-x-5" : "translate-x-0"
                              }`}
                            />
                          </div>
                        </label>

                        <Input
                          label="GST Rate (%)"
                          type="number"
                          value={settingsForm.gstRate}
                          min={0}
                          max={100}
                          onChange={(e) =>
                            setSettingsForm((p) => ({ ...p, gstRate: e.target.value }))
                          }
                          id="setting-gst-rate"
                          helper="Percentage added on top of each country's service fee (e.g. 18)."
                        />
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
  </>
);

export const BodyHeroLandingSections = ({
  isControlSectionVisible,
  settingsForm,
  setSettingsForm,
  saveSettingsPartial,
  savingSettingsKey,
  HighlightIconSelect,
  LANDING_HERO_HIGHLIGHTS_DEFAULT,
  LANDING_HIGHLIGHT_ICONS,
  AVAILABLE_ICONS,
}) => (
  <>
              <div
                className={
                  isControlSectionVisible("searchbar")
                    ? "w-full min-w-0 max-w-none flex-1 xl:col-span-2 self-stretch flex flex-col gap-5"
                    : "hidden"
                }
              >
                <Card className="w-full min-w-0 max-w-none">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-6 border-b border-border">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl border border-border bg-surface-2 text-cyan grid place-items-center shrink-0">
                        <Search size={18} />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-text-primary">Searchbar Settings</h2>
                        <p className="text-xs text-text-muted mt-0.5">
                          Edit the Landing Page Hero searchbar text and configure the Navbar searchbar separately right here.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        leftIcon={<RotateCcw size={14} />}
                        onClick={() =>
                          setSettingsForm((p) => ({
                            ...p,
                            heroSearchPlaceholder: "Search country",
                            navbarSearchPlaceholder: "Search country",
                          }))
                        }
                      >
                        Reset Defaults
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        leftIcon={<Save size={15} />}
                        loading={savingSettingsKey === "searchbar"}
                        onClick={() => {
                          const heroSearchPlaceholder =
                            String(settingsForm.heroSearchPlaceholder || "").trim() || "Search country";
                          const navbarSearchPlaceholder =
                            String(settingsForm.navbarSearchPlaceholder || "").trim() || "Search country";
                          saveSettingsPartial(
                            "searchbar",
                            { heroSearchPlaceholder, navbarSearchPlaceholder },
                            "Searchbar settings updated successfully"
                          );
                        }}
                      >
                        Save Searchbar Settings
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    {/* Left Side: Separate Hero & Navbar Searchbar Settings */}
                    <div className="xl:col-span-6 space-y-5 min-w-0">
                      <div className="rounded-2xl border border-border bg-surface-2/60 p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-cyan/15 text-cyan text-xs font-bold">
                              1
                            </span>
                            <h3 className="text-sm font-semibold text-text-primary truncate">
                              Landing Page Hero Searchbar
                            </h3>
                          </div>
                          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full border border-border bg-surface text-text-muted shrink-0">
                            Home Hero
                          </span>
                        </div>
                        <Input
                          id="setting-hero-search-placeholder"
                          label="Search Input Placeholder Text"
                          value={settingsForm.heroSearchPlaceholder ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              heroSearchPlaceholder: e.target.value,
                            }))
                          }
                          placeholder="Search country"
                          helper='Default: "Search country". Shown inside the main hero search bar on the homepage.'
                        />
                      </div>

                      <div className="rounded-2xl border border-border bg-surface-2/60 p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-cyan/15 text-cyan text-xs font-bold">
                              2
                            </span>
                            <h3 className="text-sm font-semibold text-text-primary truncate">
                              Navbar Searchbar Setting
                            </h3>
                          </div>
                          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full border border-border bg-surface text-text-muted shrink-0">
                            Top Header Bar
                          </span>
                        </div>
                        <Input
                          id="setting-navbar-search-placeholder"
                          label="Navbar Search Placeholder Text"
                          value={settingsForm.navbarSearchPlaceholder ?? ""}
                          onChange={(e) =>
                            setSettingsForm((p) => ({
                              ...p,
                              navbarSearchPlaceholder: e.target.value,
                            }))
                          }
                          placeholder="Search country"
                          helper='Default: "Search country". Shown in the top navigation bar (scrolled Home header, inner pages, and mobile menu).'
                        />
                      </div>
                    </div>

                    {/* Right Side: Interactive Live Preview */}
                    <div className="xl:col-span-6 min-w-0 rounded-2xl border border-border bg-surface-2/40 p-5 space-y-4">
                      <div className="flex items-center justify-between border-b border-border pb-3 gap-2">
                        <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                          <Eye size={16} className="text-cyan" />
                          Live Preview
                        </h3>
                        <span className="text-[11px] text-text-muted">
                          Click either searchbar to edit
                        </span>
                      </div>

                      <div
                        data-tone-preserve="true"
                        className="rounded-2xl border border-[#2D2B22]/10 p-4 space-y-5 overflow-hidden"
                        style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                      >
                        {/* 1. Navbar Searchbar Preview */}
                        <div className="space-y-1.5">
                          <p
                            className="text-[11px] font-bold uppercase tracking-wider"
                            style={{ color: "#6E6A59" }}
                          >
                            Navbar Searchbar
                          </p>
                          <div
                            className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 border border-[#2D2B22]/10 min-w-0"
                            style={{
                              backgroundColor: "#E4D3B7",
                              boxShadow: "0 4px 12px rgba(45,43,34,0.08)",
                            }}
                          >
                            <div className="flex items-center shrink-0">
                              <img
                                src={settingsForm.navbarLogo || settingsForm.footerLogo || "/images/visa-voyage-logo.webp"}
                                alt="Visa & Voyage"
                                className="h-5 sm:h-6 w-auto object-contain"
                              />
                            </div>

                            <div className="flex items-center gap-1.5 min-w-0 justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  const el = document.getElementById("setting-navbar-search-placeholder");
                                  el?.focus();
                                  el?.select?.();
                                }}
                                title="Click to edit Navbar searchbar text"
                                className="w-[140px] sm:w-[175px] max-w-full flex items-center justify-between gap-1.5 rounded-[12px] pl-3 pr-1 py-1 text-left transition hover:ring-2 hover:ring-[#607938]/40 cursor-pointer"
                                style={{
                                  backgroundColor: "#EEDFC7",
                                  boxShadow:
                                    "inset 2px 2px 5px rgba(45,43,34,0.14), inset -2px -2px 5px rgba(255,255,255,0.48)",
                                }}
                              >
                                <span
                                  className="text-[11px] truncate"
                                  style={{ color: "#6E6A59" }}
                                >
                                  {String(settingsForm.navbarSearchPlaceholder || "").trim() ||
                                    "Search country"}
                                </span>
                                <span
                                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[9px] text-white"
                                  style={{ backgroundColor: "#607938" }}
                                >
                                  <Search size={12} />
                                </span>
                              </button>

                              <span
                                className="hidden sm:inline-flex items-center gap-1 rounded-[10px] px-2.5 h-8 text-[11px] font-semibold shrink-0"
                                style={{
                                  backgroundColor: "#EEDFC7",
                                  color: "#2D2B22",
                                  boxShadow:
                                    "3px 3px 6px rgba(45,43,34,0.12), -2px -2px 5px rgba(255,255,255,0.45)",
                                }}
                              >
                                <BookOpen size={12} />
                                Blog
                              </span>

                              <span
                                className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-[10px] shrink-0"
                                style={{
                                  backgroundColor: "#EEDFC7",
                                  color: "#607938",
                                  boxShadow:
                                    "3px 3px 6px rgba(45,43,34,0.12), -2px -2px 5px rgba(255,255,255,0.45)",
                                }}
                              >
                                <Bell size={13} />
                              </span>

                              <span
                                className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-[10px] shrink-0"
                                style={{
                                  backgroundColor: "#EEDFC7",
                                  color: "#607938",
                                  boxShadow:
                                    "3px 3px 6px rgba(45,43,34,0.12), -2px -2px 5px rgba(255,255,255,0.45)",
                                }}
                              >
                                <User size={13} />
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 2. Hero Searchbar Preview */}
                        <div className="space-y-1.5">
                          <p
                            className="text-[11px] font-bold uppercase tracking-wider"
                            style={{ color: "#6E6A59" }}
                          >
                            Landing Page Hero Searchbar
                          </p>
                          <div className="py-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const el = document.getElementById("setting-hero-search-placeholder");
                                el?.focus();
                                el?.select?.();
                              }}
                              title="Click to edit Hero searchbar text"
                              className="w-full flex items-center justify-between gap-3 rounded-[14px] pl-4 pr-1.5 py-1.5 text-left transition hover:ring-2 hover:ring-[#607938]/40 cursor-pointer"
                              style={{
                                backgroundColor: "#EEDFC7",
                                boxShadow:
                                  "inset 2px 2px 6px rgba(45,43,34,0.14), inset -2px -2px 6px rgba(255,255,255,0.5)",
                              }}
                            >
                              <span
                                className="text-sm truncate"
                                style={{ color: "#6E6A59" }}
                              >
                                {String(settingsForm.heroSearchPlaceholder || "").trim() ||
                                  "Search country"}
                              </span>
                              <span
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-white"
                                style={{ backgroundColor: "#607938" }}
                              >
                                <Search size={15} />
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              </div>

              <div
                className={
                  isControlSectionVisible("filter")
                    ? "w-full min-w-0 max-w-none flex-1 xl:col-span-2 self-stretch flex flex-col gap-5"
                    : "hidden"
                }
              >
                <Card className="w-full min-w-0 max-w-none">
                  <div className="flex flex-col items-center justify-center text-center py-12 px-6">
                    <div className="w-12 h-12 rounded-2xl border border-border bg-surface-2 text-cyan grid place-items-center mb-4">
                      <Clock size={22} />
                    </div>
                    <span className="inline-flex items-center rounded-full border border-border bg-surface-2 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-3">
                      Coming Soon in Future
                    </span>
                    <h2 className="text-base font-bold text-text-primary">
                      No Settings Needed
                    </h2>
                    <p className="text-xs text-text-muted mt-1.5 max-w-md leading-relaxed">
                      Filter settings will be available here in a future update.
                    </p>
                  </div>
                </Card>
              </div>

              <div
                className={
                  isControlSectionVisible("landing-highlights")
                    ? "w-full min-w-0 max-w-none flex-1 xl:col-span-2 self-stretch flex flex-col gap-5"
                    : "hidden"
                }
              >
                <Card className="w-full min-w-0 max-w-none flex-1 self-stretch">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 mb-6 border-b border-border">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-xl border border-border bg-surface-2 text-cyan grid place-items-center shrink-0">
                        <FileText size={18} />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-text-primary">
                          Landing Page Highlights
                        </h2>
                        <p className="text-xs text-text-muted mt-0.5 max-w-2xl leading-relaxed">
                          Customize the 4 highlight cards shown below the Hero search bar on the landing page. Click any card item in the Live Preview to jump directly to its field.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        leftIcon={<RotateCcw size={14} />}
                        onClick={() =>
                          setSettingsForm((p) => ({
                            ...p,
                            landingHeroHighlights: LANDING_HERO_HIGHLIGHTS_DEFAULT.map((item, idx) => ({
                              icon: LANDING_HIGHLIGHT_ICONS[idx] || "Zap",
                              title: item.title,
                              body: item.body,
                            })),
                          }))
                        }
                      >
                        Reset Defaults
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        className="shrink-0"
                        leftIcon={<Save size={15} />}
                        loading={savingSettingsKey === "landing-highlights"}
                        onClick={() => {
                          const landingHeroHighlights = (settingsForm.landingHeroHighlights || []).map((item, index) => ({
                            icon: String(item?.icon ?? "").trim() || LANDING_HIGHLIGHT_ICONS[index],
                            title: String(item?.title ?? LANDING_HERO_HIGHLIGHTS_DEFAULT[index]?.title ?? "").trim(),
                            body: String(item?.body ?? LANDING_HERO_HIGHLIGHTS_DEFAULT[index]?.body ?? "").trim(),
                          }));
                          saveSettingsPartial("landing-highlights", { landingHeroHighlights }, "Landing page highlights updated successfully", "Failed to update landing page highlights");
                        }}
                      >
                        Save Landing Highlights
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    {/* Left Side: Independent Scrollable Form */}
                    <div className="xl:col-span-6 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-4 xl:max-h-[calc(100vh-140px)] xl:overflow-y-auto xl:pr-1.5">
                      {(settingsForm.landingHeroHighlights || []).map((item, index) => {
                        const iconName = item?.icon || LANDING_HIGHLIGHT_ICONS[index] || "Zap";
                        const CardIcon = AVAILABLE_ICONS[iconName] || AVAILABLE_ICONS["Zap"];
                        return (
                          <div key={`landing-highlight-${index}`} className="rounded-2xl border border-border bg-surface-2/60 p-4 space-y-3 min-w-0">
                            <div className="flex items-center justify-between gap-2 pb-1 border-b border-border/60">
                              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-text-secondary">
                                <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-cyan/15 text-cyan text-[11px] font-bold">
                                  {index + 1}
                                </span>
                                Card {index + 1}
                              </span>
                              <CardIcon size={15} className="text-cyan" />
                            </div>
                            <HighlightIconSelect
                              id={`landing-highlight-icon-${index}`}
                              label="Icon"
                              value={iconName}
                              dropUp={index >= 2}
                              onChange={(nextIcon) =>
                                setSettingsForm((p) => {
                                  const next = [...(p.landingHeroHighlights || [])];
                                  next[index] = { ...(next[index] || {}), icon: nextIcon };
                                  return { ...p, landingHeroHighlights: next };
                                })
                              }
                            />
                            <Input
                              id={`landing-highlight-title-${index}`}
                              label="Title"
                              value={item?.title ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => {
                                  const next = [...(p.landingHeroHighlights || [])];
                                  next[index] = { ...(next[index] || {}), title: e.target.value };
                                  return { ...p, landingHeroHighlights: next };
                                })
                              }
                              placeholder={LANDING_HERO_HIGHLIGHTS_DEFAULT[index]?.title || "Enter card title"}
                            />
                            <Textarea
                              id={`landing-highlight-body-${index}`}
                              label="Description"
                              rows={2}
                              value={item?.body ?? ""}
                              onChange={(e) =>
                                setSettingsForm((p) => {
                                  const next = [...(p.landingHeroHighlights || [])];
                                  next[index] = { ...(next[index] || {}), body: e.target.value };
                                  return { ...p, landingHeroHighlights: next };
                                })
                              }
                              placeholder={LANDING_HERO_HIGHLIGHTS_DEFAULT[index]?.body || "Enter card description"}
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* Right Side: Live Website Preview */}
                    <div className="xl:col-span-6 min-w-0 xl:sticky xl:top-4 xl:max-h-[calc(100vh-140px)] xl:overflow-y-auto rounded-2xl border border-border bg-surface-2/40 p-5 space-y-4">
                      <div className="flex items-center justify-between border-b border-border pb-3 gap-2">
                        <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                          <Eye size={16} className="text-cyan" />
                          Live Website Preview
                        </h3>
                        <span className="text-[11px] text-text-muted">
                          Click any icon, title, or text to edit
                        </span>
                      </div>

                      <div
                        data-tone-preserve="true"
                        className="rounded-2xl border border-[#2D2B22]/10 p-4 space-y-4"
                        style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                      >
                        <div className="max-w-sm mx-auto opacity-85">
                          <div
                            className="flex items-center justify-between gap-2 rounded-2xl pl-3.5 pr-1.5 py-1.5"
                            style={{
                              backgroundColor: "#EEDFC7",
                              boxShadow:
                                "inset 2px 2px 5px rgba(45,43,34,0.12), inset -2px -2px 5px rgba(255,255,255,0.45)",
                            }}
                          >
                            <span className="text-xs truncate" style={{ color: "#6E6A59" }}>
                              {String(settingsForm.heroSearchPlaceholder || "").trim() || "Search country"}
                            </span>
                            <span
                              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white"
                              style={{ backgroundColor: "#607938" }}
                            >
                              <Search size={12} />
                            </span>
                          </div>
                        </div>

                        <div
                          className="rounded-2xl p-4 border border-[#2D2B22]/10"
                          style={{
                            backgroundColor: "#EADAC0",
                            boxShadow:
                              "4px 4px 12px rgba(45,43,34,0.10), -3px -3px 10px rgba(255,255,255,0.42)",
                          }}
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {(settingsForm.landingHeroHighlights || []).map((item, index) => {
                              const iconName = item?.icon || LANDING_HIGHLIGHT_ICONS[index] || "Zap";
                              const Icon = AVAILABLE_ICONS[iconName] || AVAILABLE_ICONS["Zap"];
                              const title = String(item?.title ?? "").trim() || LANDING_HERO_HIGHLIGHTS_DEFAULT[index]?.title;
                              const body = String(item?.body ?? "").trim() || LANDING_HERO_HIGHLIGHTS_DEFAULT[index]?.body;
                              const focusHighlightField = (targetId) => {
                                const el = document.getElementById(targetId);
                                if (!el) return;
                                el.scrollIntoView({ behavior: "smooth", block: "center" });
                                el.focus();
                                if (typeof el.select === "function") el.select();
                              };
                              return (
                                <div
                                  key={`preview-${index}`}
                                  className="flex items-start gap-2.5 rounded-xl p-2 transition hover:bg-[#607938]/10"
                                >
                                  <button
                                    type="button"
                                    onClick={() => focusHighlightField(`landing-highlight-icon-${index}`)}
                                    title={`Edit Card ${index + 1} Icon`}
                                    className="mt-0.5 shrink-0 rounded-lg p-1 transition hover:ring-2 hover:ring-[#607938]/40 cursor-pointer"
                                    style={{ color: "#607938" }}
                                  >
                                    <Icon size={20} strokeWidth={1.9} />
                                  </button>
                                  <div className="min-w-0 flex-1">
                                    <button
                                      type="button"
                                      onClick={() => focusHighlightField(`landing-highlight-title-${index}`)}
                                      title={`Edit Card ${index + 1} Title`}
                                      className="block w-full text-left text-xs font-extrabold leading-snug rounded px-1 -mx-1 transition hover:bg-[#607938]/15 cursor-text"
                                      style={{ color: "#2D2B22" }}
                                    >
                                      {title}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => focusHighlightField(`landing-highlight-body-${index}`)}
                                      title={`Edit Card ${index + 1} Description`}
                                      className="mt-0.5 block w-full text-left text-[11px] leading-relaxed rounded px-1 -mx-1 transition hover:bg-[#607938]/15 cursor-text"
                                      style={{ color: "#6E6A59" }}
                                    >
                                      {body}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
  </>
);
