import {
  CheckCircle,
  Edit3,
  FileText,
  IndianRupee,
  Landmark,
  Plus,
  Save,
  ScrollText,
  Trash2,
  X,
} from "lucide-react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import Input, { Select, Textarea } from "../ui/Input";
import CountryVisibilitySelector from "./CountryVisibilitySelector";
import FeeScopeConfigSection from "./FeeScopeConfigSection";

export const LegacyPricingFeeSections = ({
  isControlSectionVisible,
  globalDefaults,
  setGlobalDefaults,
  serviceFeeHasUnsavedChanges,
  singleServiceFeeDraft,
  setSingleServiceFeeDraft,
  serviceFeeOverridesLoading,
  serviceFeeCountryOverrides,
  saveSingleServiceFeeOverride,
  removeSingleServiceFeeOverride,
  serviceFeeOverrideBusyId,
  serviceFeeSaveAllDraft,
  setServiceFeeSaveAllDraft,
  savingControlKey,
  openFeeSaveModal,
  governmentFeeHasUnsavedChanges,
  singleGovernmentFeeDraft,
  setSingleGovernmentFeeDraft,
  governmentFeeOverridesLoading,
  governmentFeeCountryOverrides,
  saveSingleGovernmentFeeOverride,
  removeSingleGovernmentFeeOverride,
  governmentFeeOverrideBusyId,
  governmentFeeSaveAllDraft,
  setGovernmentFeeSaveAllDraft,
  allCountryOptions,
  formatPriceINR,
  globalDefaultStats,
}) => (
  <>
              <div
                className={
                  isControlSectionVisible("base-price")
                    ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch"
                    : "hidden"
                }
              >
              <Card className="w-full max-w-none flex-1 self-stretch">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-semibold text-text-primary flex items-center gap-2">
                        <IndianRupee size={18} className="text-cyan" />
                        Update Service Fee (universal)
                      </h2>
                      {serviceFeeHasUnsavedChanges && (
                        <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
                          <span className="h-2 w-2 rounded-full bg-amber-300" />
                          Unsaved Changes
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-muted mt-1.5 max-w-2xl leading-relaxed">
                      Sets one global <span className="text-text-primary font-medium">Service Fee</span> for every country.
                      Configure all three scopes first, then save them together in one final action.
                    </p>
                    <p className="text-[11px] text-text-muted mt-2">
                      Current global:{" "}
                      <span className="text-text-primary font-medium">
                        {formatPriceINR(globalDefaults.globalBasePrice)}
                      </span>
                      {globalDefaultStats.totalCountries > 0 && (
                        <>
                          {" "}· {globalDefaultStats.usingGlobalBasePrice}/{globalDefaultStats.totalCountries} countries use the global,{" "}
                          <span className="text-amber-400/90">{globalDefaultStats.overridingBasePrice}</span> override it.
                        </>
                        )}
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 xl:grid-cols-3">
                  <div className="space-y-4">
                    <FeeScopeConfigSection
                      title="Single Country"
                      description="Pick one active country and define its service-fee override."
                      mode="single"
                      countries={allCountryOptions}
                      countryId={singleServiceFeeDraft.countryId}
                      onCountryIdChange={(countryId) =>
                        setSingleServiceFeeDraft((prev) => ({ ...prev, countryId }))
                      }
                      amount={singleServiceFeeDraft.amount}
                      onAmountChange={(value) =>
                        setSingleServiceFeeDraft((prev) => ({ ...prev, amount: value }))
                      }
                    />
                    <div className="rounded-2xl border border-border bg-surface/70 p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs text-text-muted">
                          Save one country at a time here. Existing custom overrides stay independent and always win over the default all-countries fee.
                        </p>
                        <Button
                          variant="primary"
                          size="sm"
                          className="shrink-0"
                          leftIcon={<Save size={15} />}
                          loading={Boolean(
                            serviceFeeOverrideBusyId &&
                            serviceFeeOverrideBusyId === String(singleServiceFeeDraft.countryId || "").trim()
                          )}
                          disabled={serviceFeeOverridesLoading}
                          onClick={saveSingleServiceFeeOverride}
                        >
                          Save / Update
                        </Button>
                      </div>

                      <div className="mt-4 rounded-xl border border-border bg-background">
                        <div className="border-b border-border px-4 py-3">
                          <p className="text-sm font-medium text-text-primary">Selected Country Fee List</p>
                          <p className="mt-1 text-xs text-text-muted">
                            Removing an override makes that country use the default all-countries service fee again.
                          </p>
                        </div>
                        {serviceFeeOverridesLoading ? (
                          <div className="px-4 py-5 text-sm text-text-muted">Loading custom country fees...</div>
                        ) : serviceFeeCountryOverrides.length === 0 ? (
                          <div className="px-4 py-5 text-sm text-text-muted">No custom country service fees added yet.</div>
                        ) : (
                          <div className="divide-y divide-border">
                            {serviceFeeCountryOverrides.map((override) => {
                              const isBusy = serviceFeeOverrideBusyId === override.countryId;
                              return (
                                <div key={override.countryId} className="flex items-center justify-between gap-3 px-4 py-3">
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-text-primary">{override.countryName}</p>
                                    <p className="mt-1 text-xs text-text-muted">{formatPriceINR(override.amount)}</p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      disabled={Boolean(serviceFeeOverrideBusyId && !isBusy)}
                                      onClick={() =>
                                        setSingleServiceFeeDraft({
                                          countryId: override.countryId,
                                          amount: String(override.amount),
                                        })
                                      }
                                    >
                                      Edit
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="text-rose-300 hover:text-rose-200"
                                      loading={isBusy}
                                      disabled={Boolean(serviceFeeOverrideBusyId && !isBusy)}
                                      onClick={() => removeSingleServiceFeeOverride(override.countryId)}
                                    >
                                      X Remove
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <FeeScopeConfigSection
                    title="Some Countries"
                    description="Choose multiple active countries that should share the same service fee."
                    mode="some"
                    countries={allCountryOptions}
                    countryIds={serviceFeeSaveAllDraft.someCountries.countryIds}
                    onCountryIdsChange={(countryIds) =>
                      setServiceFeeSaveAllDraft((prev) => ({
                        ...prev,
                        someCountries: { ...prev.someCountries, countryIds },
                      }))
                    }
                    amount={serviceFeeSaveAllDraft.someCountries.amount}
                    onAmountChange={(value) =>
                      setServiceFeeSaveAllDraft((prev) => ({
                        ...prev,
                        someCountries: { ...prev.someCountries, amount: value },
                      }))
                    }
                  />
                  <FeeScopeConfigSection
                    title="All Countries"
                    description="Set the shared service fee applied across all active countries."
                    mode="all"
                    countries={allCountryOptions}
                    amount={serviceFeeSaveAllDraft.allCountries.amount}
                    onAmountChange={(value) =>
                      setServiceFeeSaveAllDraft((prev) => ({
                        ...prev,
                        allCountries: { ...prev.allCountries, amount: value },
                      }))
                    }
                  />
                </div>

                <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-text-muted">
                    Review the shared service-fee sections here, then save those changes together. Single-country custom overrides save instantly from the card above.
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    className="shrink-0"
                    leftIcon={<Save size={15} />}
                    loading={savingControlKey === "base-price"}
                    disabled={!serviceFeeHasUnsavedChanges}
                    onClick={() => openFeeSaveModal("serviceFee")}
                  >
                    Save All Changes
                  </Button>
                </div>
              </Card>
              </div>

              <div
                className={
                  isControlSectionVisible("government-fee")
                    ? "w-full max-w-none flex-1 xl:col-span-2 self-stretch"
                    : "hidden"
                }
              >
              <Card className="w-full max-w-none flex-1 self-stretch">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-semibold text-text-primary flex items-center gap-2">
                        <IndianRupee size={18} className="text-cyan" />
                        Update Government Fee (universal)
                      </h2>
                      {governmentFeeHasUnsavedChanges && (
                        <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
                          <span className="h-2 w-2 rounded-full bg-amber-300" />
                          Unsaved Changes
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-muted mt-1.5 max-w-2xl leading-relaxed">
                      Sets one global <span className="text-text-primary font-medium">Government Fee</span> for every country.
                      Configure all three scopes first, then save them together in one final action.
                    </p>
                    <p className="text-[11px] text-text-muted mt-2">
                      Current global:{" "}
                      <span className="text-text-primary font-medium">
                        {formatPriceINR(globalDefaults.globalGovernmentFee)}
                      </span>
                      {globalDefaultStats.totalCountries > 0 && (
                        <>
                          {" "}· {globalDefaultStats.usingGlobalGovernmentFee}/{globalDefaultStats.totalCountries} countries use the global,{" "}
                          <span className="text-amber-400/90">{globalDefaultStats.overridingGovernmentFee}</span> override it.
                        </>
                        )}
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 xl:grid-cols-3">
                  <div className="space-y-4">
                    <FeeScopeConfigSection
                      title="Single Country"
                      description="Pick one active country and define its government-fee override."
                      mode="single"
                      countries={allCountryOptions}
                      countryId={singleGovernmentFeeDraft.countryId}
                      onCountryIdChange={(countryId) =>
                        setSingleGovernmentFeeDraft((prev) => ({ ...prev, countryId }))
                      }
                      amount={singleGovernmentFeeDraft.amount}
                      onAmountChange={(value) =>
                        setSingleGovernmentFeeDraft((prev) => ({ ...prev, amount: value }))
                      }
                    />
                    <div className="rounded-2xl border border-border bg-surface/70 p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs text-text-muted">
                          Save one country at a time here. Existing custom overrides stay independent and always win over the default all-countries government fee.
                        </p>
                        <Button
                          variant="primary"
                          size="sm"
                          className="shrink-0"
                          leftIcon={<Save size={15} />}
                          loading={Boolean(
                            governmentFeeOverrideBusyId &&
                            governmentFeeOverrideBusyId === String(singleGovernmentFeeDraft.countryId || "").trim()
                          )}
                          disabled={governmentFeeOverridesLoading}
                          onClick={saveSingleGovernmentFeeOverride}
                        >
                          Save / Update
                        </Button>
                      </div>

                      <div className="mt-4 rounded-xl border border-border bg-background">
                        <div className="border-b border-border px-4 py-3">
                          <p className="text-sm font-medium text-text-primary">Selected Country Fee List</p>
                          <p className="mt-1 text-xs text-text-muted">
                            Removing an override makes that country use the default all-countries government fee again.
                          </p>
                        </div>
                        {governmentFeeOverridesLoading ? (
                          <div className="px-4 py-5 text-sm text-text-muted">Loading custom country fees...</div>
                        ) : governmentFeeCountryOverrides.length === 0 ? (
                          <div className="px-4 py-5 text-sm text-text-muted">No custom country government fees added yet.</div>
                        ) : (
                          <div className="divide-y divide-border">
                            {governmentFeeCountryOverrides.map((override) => {
                              const isBusy = governmentFeeOverrideBusyId === override.countryId;
                              return (
                                <div key={override.countryId} className="flex items-center justify-between gap-3 px-4 py-3">
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-text-primary">{override.countryName}</p>
                                    <p className="mt-1 text-xs text-text-muted">{formatPriceINR(override.amount)}</p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      disabled={Boolean(governmentFeeOverrideBusyId && !isBusy)}
                                      onClick={() =>
                                        setSingleGovernmentFeeDraft({
                                          countryId: override.countryId,
                                          amount: String(override.amount),
                                        })
                                      }
                                    >
                                      Edit
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="text-rose-300 hover:text-rose-200"
                                      loading={isBusy}
                                      disabled={Boolean(governmentFeeOverrideBusyId && !isBusy)}
                                      onClick={() => removeSingleGovernmentFeeOverride(override.countryId)}
                                    >
                                      X Remove
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <FeeScopeConfigSection
                    title="Some Countries"
                    description="Choose multiple active countries that should share the same government fee."
                    mode="some"
                    countries={allCountryOptions}
                    countryIds={governmentFeeSaveAllDraft.someCountries.countryIds}
                    onCountryIdsChange={(countryIds) =>
                      setGovernmentFeeSaveAllDraft((prev) => ({
                        ...prev,
                        someCountries: { ...prev.someCountries, countryIds },
                      }))
                    }
                    amount={governmentFeeSaveAllDraft.someCountries.amount}
                    onAmountChange={(value) =>
                      setGovernmentFeeSaveAllDraft((prev) => ({
                        ...prev,
                        someCountries: { ...prev.someCountries, amount: value },
                      }))
                    }
                  />
                  <FeeScopeConfigSection
                    title="All Countries"
                    description="Set the shared government fee applied across all active countries."
                    mode="all"
                    countries={allCountryOptions}
                    amount={governmentFeeSaveAllDraft.allCountries.amount}
                    onAmountChange={(value) =>
                      setGovernmentFeeSaveAllDraft((prev) => ({
                        ...prev,
                        allCountries: { ...prev.allCountries, amount: value },
                      }))
                    }
                  />
                </div>

                <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-text-muted">
                    Review all three government fee sections, then save everything together.
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    className="shrink-0"
                    leftIcon={<Save size={15} />}
                    loading={savingControlKey === "government-fee"}
                    disabled={!governmentFeeHasUnsavedChanges}
                    onClick={() => openFeeSaveModal("governmentFee")}
                  >
                    Save All Changes
                  </Button>
                </div>
              </Card>
              </div>
  </>
);

export const LegacyGlobalDocsSections = ({
  isControlSectionVisible,
  getControlCardExpansionProps,
  ExpandableAdminControlCard,
  DisplayToggle,
  displayToggles,
  togglingDisplayKey,
  runToggleDisplay,
  savingControlKey,
  runUpdateDocumentSectionCopy,
  globalDefaults,
  setGlobalDefaults,
  globalDefaultStats,
  withCountryVisibilityMeta,
  activeCountryOptions,
  activeCountryIds,
  runUpdateGlobalRequiredDocuments,
  runUpdateGlobalOptionalDocuments,
  documentCatalog,
  setDocumentCatalog,
  selectedCatalogDocs,
  setSelectedCatalogDocs,
  editingCatalogDocKey,
  setEditingCatalogDocKey,
  runSaveDocumentCatalogEntry,
  savingDocumentMetaKey,
  runUpdateCatalogVisibility,
  runRemoveCustomDocument,
  savingCustomDoc,
  newCustomDocLabel,
  setNewCustomDocLabel,
  newCustomDocIcon,
  setNewCustomDocIcon,
  newCustomDocDescription,
  setNewCustomDocDescription,
  openIconPicker,
  IconPickerPreviewButton,
  runAddCustomDocument,
  requiredDocsDraft,
  setRequiredDocsDraft,
  optionalDocsDraft,
  setOptionalDocsDraft,
  editingDocKey,
  setEditingDocKey,
  getDocumentIcon,
  REMIX_ICON_SUGGESTIONS,
}) => (
  <>
              <div className={isControlSectionVisible("required-docs") ? "" : "hidden"}>
              <ExpandableAdminControlCard {...getControlCardExpansionProps("required-docs")}>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-semibold text-text-primary flex items-center gap-2">
                        <FileText size={18} className="text-cyan" />
                        Documents Required (global)
                      </h2>
                      <DisplayToggle
                        active={displayToggles.showRequiredDocuments}
                        busy={togglingDisplayKey === "showRequiredDocuments"}
                        onClick={() => runToggleDisplay("showRequiredDocuments")}
                        labelOn="Visible on client"
                        labelOff="Hidden on client"
                      />
                    </div>
                    <p className="text-xs text-text-muted mt-1.5 max-w-2xl leading-relaxed">
                      Tick every document type applicants must upload globally. Click{" "}
                      <span className="text-text-primary font-medium">Update All Documents Required</span>{" "}
                      to apply it to every country. Per-country edits in{" "}
                      <span className="text-text-primary font-medium">Country Manager</span> are restored to the
                      global list. Need a new document type? Add it at the top - it appears in this checklist and on
                      every country edit modal instantly.
                    </p>
                    <p className="text-[11px] text-text-muted mt-2">
                      Current global:{" "}
                      <span className="text-text-primary font-medium">
                        {globalDefaults.globalRequiredDocuments.length
                          ? `${globalDefaults.globalRequiredDocuments.length} document${
                              globalDefaults.globalRequiredDocuments.length === 1 ? "" : "s"
                            }`
                          : "Not set yet (countries fall back to their stored override)"}
                      </span>
                      {globalDefaultStats.totalCountries > 0 && (
                        <>
                          {" "}? {globalDefaultStats.usingGlobalRequiredDocuments}/{globalDefaultStats.totalCountries} countries use the global,{" "}
                          <span className="text-amber-400/90">{globalDefaultStats.overridingRequiredDocuments}</span> override it.
                        </>
                      )}
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    className="shrink-0"
                    leftIcon={<Save size={15} />}
                    loading={savingControlKey === "required-documents"}
                    onClick={runUpdateGlobalRequiredDocuments}
                  >
                    Update All Documents Required
                  </Button>
                </div>

                <div className="mb-4 rounded-2xl border border-border bg-surface-2/40 p-4">
                  <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Required section copy</p>
                      <p className="mt-1 text-xs text-text-muted">Edits the main required-document heading and description on the public document section.</p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Save size={14} />}
                      loading={savingControlKey === "document-section-copy"}
                      onClick={runUpdateDocumentSectionCopy}
                    >
                      Save Copy
                    </Button>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <Input
                      label="Heading"
                      value={globalDefaults.documentSectionCopy?.requiredHeading || ""}
                      onChange={(e) =>
                        setGlobalDefaults((prev) => ({
                          ...prev,
                          documentSectionCopy: {
                            ...prev.documentSectionCopy,
                            requiredHeading: e.target.value,
                          },
                        }))
                      }
                      placeholder="Documents Required"
                    />
                    <Textarea
                      label="Description"
                      rows={2}
                      value={globalDefaults.documentSectionCopy?.requiredDescription || ""}
                      onChange={(e) =>
                        setGlobalDefaults((prev) => ({
                          ...prev,
                          documentSectionCopy: {
                            ...prev.documentSectionCopy,
                            requiredDescription: e.target.value,
                          },
                        }))
                      }
                      placeholder="These are the country documents required for this application."
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const keys = documentCatalog.filter((d) => !d.deleted).map((d) => d.key);
                      setRequiredDocsDraft(keys);
                      setGlobalDefaults((prev) => {
                        const existing = Array.isArray(prev.globalRequiredDocumentEntries)
                          ? prev.globalRequiredDocumentEntries
                          : [];
                        const merged = [...existing];
                        keys.forEach((key) => {
                          if (!merged.some((entry) => entry.key === key)) {
                            merged.push(withCountryVisibilityMeta({ key }, activeCountryIds));
                          }
                        });
                        return { ...prev, globalRequiredDocumentEntries: merged };
                      });
                    }}
                  >
                    Select All
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setRequiredDocsDraft([])}
                  >
                    Deselect All
                  </Button>
                </div>

                {/* Add custom document - admin types a label, server slugifies + prefixes. */}
                {/* Checkbox grid built from the merged catalog. */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {documentCatalog.filter((d) => !d.deleted).length === 0 && (
                    <p className="col-span-full text-sm text-text-muted">
                      No active documents available.
                    </p>
                  )}
                  {documentCatalog.filter((d) => !d.deleted).map((doc, index) => {
                    const { key, label, description, builtIn, icon } = doc;
                    const checked = requiredDocsDraft.includes(key);
                    const visibilityEntry =
                      (globalDefaults.globalRequiredDocumentEntries || []).find((item) => item.key === key) ||
                      withCountryVisibilityMeta({ key }, activeCountryIds);
                    const DocIcon = getDocumentIcon(key);
                    const isEditing = editingDocKey === key;
                    return (
                      <div
                        key={key}
                        className={`group relative rounded-2xl border p-4 transition-all duration-150 ${
                          checked
                            ? "border-cyan/60 bg-cyan/10"
                            : "border-border bg-surface-2 hover:border-cyan/30"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setRequiredDocsDraft((prev) => {
                              const exists = prev.includes(key);
                              if (!exists) {
                                setGlobalDefaults((current) => {
                                  const entries = Array.isArray(current.globalRequiredDocumentEntries)
                                    ? current.globalRequiredDocumentEntries
                                    : [];
                                  if (entries.some((entry) => entry.key === key)) return current;
                                  return {
                                    ...current,
                                    globalRequiredDocumentEntries: [
                                      ...entries,
                                      withCountryVisibilityMeta({ key }, activeCountryIds),
                                    ],
                                  };
                                });
                              }
                              return exists ? prev.filter((k) => k !== key) : [...prev, key];
                            })
                          }
                          className="flex w-full items-start gap-3 text-left pr-8"
                          id={`control-doc-toggle-${key}`}
                        >
                          <span
                            className={`mt-1 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border transition-colors ${
                              checked ? "bg-cyan border-cyan" : "border-border"
                            }`}
                          >
                            {checked && <CheckCircle size={10} className="text-background" />}
                          </span>
                          <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${checked ? "bg-cyan/15 text-cyan" : "bg-background text-text-muted"}`}>
                            {icon ? (
                              <i className={`${icon} text-lg leading-none`} aria-hidden="true" />
                            ) : (
                              <DocIcon size={18} />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className={`truncate text-sm font-semibold ${checked ? "text-cyan" : "text-text-primary"}`} title={label}>
                                {label}
                              </span>
                              <span className={`rounded-full px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] ${builtIn ? "bg-background text-text-muted" : "bg-cyan/12 text-cyan"}`}>
                                {builtIn ? "built in" : "custom"}
                              </span>
                            </span>
                            <span className="mt-1 block text-xs leading-relaxed text-text-muted">
                              {description || "No helper description yet."}
                            </span>
                          </span>
                        </button>

                        {/* Absolutely positioned Edit Toggle button */}
                        <div className={`absolute right-3 top-3 flex items-center gap-1.5 transition-opacity duration-150 ${
                          isEditing ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover:opacity-100"
                        }`}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingDocKey((prev) => (prev === key ? null : key));
                            }}
                            className={`flex h-7 w-7 items-center justify-center rounded-full border bg-background transition-colors ${
                              isEditing
                                ? "border-cyan/40 text-cyan bg-cyan/5"
                                : "border-border text-text-muted hover:text-text-primary hover:bg-surface"
                            }`}
                            title={isEditing ? "Close Editor" : "Edit Metadata"}
                            aria-label="Edit Document Type"
                          >
                            {isEditing ? <X size={12} /> : <Edit3 size={12} />}
                          </button>
                        </div>

                        {/* Expandable Inline Editing Section */}
                        {isEditing && (
                          <div className="mt-4 pt-4 border-t border-border/40 grid gap-3" onClick={(e) => e.stopPropagation()}>
                            <Input
                              label="Document Title"
                              value={label}
                              onChange={(e) => {
                                const value = e.target.value;
                                setDocumentCatalog(prev => prev.map(d => d.key === key ? { ...d, label: value } : d));
                              }}
                              placeholder="Document name"
                            />
                            <Textarea
                              label="Description / Helper Text"
                              rows={2}
                              value={description}
                              onChange={(e) => {
                                const value = e.target.value;
                                setDocumentCatalog(prev => prev.map(d => d.key === key ? { ...d, description: value } : d));
                              }}
                              placeholder="Short document description shown to applicants"
                            />
                            {checked && (
                              <CountryVisibilitySelector
                                item={visibilityEntry}
                                activeCountries={activeCountryOptions}
                                itemLabel="this document"
                                onChange={(nextItem) =>
                                  setGlobalDefaults((prev) => {
                                    const nextEntries = Array.isArray(prev.globalRequiredDocumentEntries)
                                      ? [...prev.globalRequiredDocumentEntries]
                                      : [];
                                    const existingIndex = nextEntries.findIndex((entry) => entry.key === key);
                                    if (existingIndex >= 0) nextEntries[existingIndex] = nextItem;
                                    else nextEntries.push(nextItem);
                                    return { ...prev, globalRequiredDocumentEntries: nextEntries };
                                  })
                                }
                              />
                            )}
                            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
                              <div className="w-full">
                                <Input
                                  label="Remix Icon Class"
                                  value={icon}
                                  onChange={(e) => {
                                    const value = e.target.value;
                                    setDocumentCatalog(prev => prev.map(d => d.key === key ? { ...d, icon: value } : d));
                                  }}
                                  placeholder="ri-passport-line"
                                  list="custom-document-icon-suggestions"
                                />
                              </div>
                              <IconPickerPreviewButton
                                icon={icon}
                                fallbackIcon={DocIcon}
                                title={`Choose icon for ${label || "document type"}`}
                                onClick={() =>
                                  openIconPicker({
                                    type: "document-catalog",
                                    key,
                                  })
                                }
                              />
                              <div className="flex gap-2 shrink-0">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  className="h-[46px] px-4"
                                  loading={savingDocumentMetaKey === key}
                                  onClick={() => runSaveDocumentCatalogEntry(doc)}
                                  leftIcon={<Save size={14} />}
                                >
                                  Save
                                </Button>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  className="h-[46px] px-4"
                                  disabled={savingCustomDoc}
                                  onClick={() => runRemoveCustomDocument(key, label)}
                                >
                                  Delete
                                </Button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {requiredDocsDraft.length === 0 && (
                  <p className="text-xs text-amber-400 mt-3">
                    ?  With zero documents selected the public site will fall back to each country's stored override.
                  </p>
                )}

                {/* Add custom document - admin types a label, server slugifies + prefixes. */}
                <div className="mt-5 rounded-2xl border border-dashed border-border bg-surface-2/40 p-5 space-y-4">
                  <div>
                    <h4 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                      <Plus size={16} className="text-cyan" />
                      Add a custom document type
                    </h4>
                    <p className="text-xs text-text-muted mt-1 leading-relaxed">
                      Custom document types will be added globally to the document library and can be assigned as a requirement for any country.
                    </p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <Input
                      label="Document Label / Title"
                      placeholder='e.g. "Medical Insurance Certificate"'
                      value={newCustomDocLabel}
                      onChange={(e) => setNewCustomDocLabel(e.target.value)}
                      id="control-custom-doc-label"
                      className="w-full"
                    />
                    <Input
                      label="Description / Helper Text (Optional)"
                      placeholder="Optional short description shown to applicants"
                      value={newCustomDocDescription}
                      onChange={(e) => setNewCustomDocDescription(e.target.value)}
                      id="control-custom-doc-description"
                      className="w-full"
                    />
                  </div>

                  <div className="grid gap-4 md:grid-cols-[1fr_auto_auto] items-end">
                    <div className="space-y-1.5 w-full">
                      <Input
                        label="Remix Icon Class (Optional)"
                        placeholder="ri-passport-line"
                        value={newCustomDocIcon}
                        onChange={(e) => setNewCustomDocIcon(e.target.value)}
                        id="control-custom-doc-icon"
                        list="custom-document-icon-suggestions"
                        className="w-full"
                      />
                      <datalist id="custom-document-icon-suggestions">
                        {REMIX_ICON_SUGGESTIONS.map((icon) => (
                          <option key={icon} value={icon} />
                        ))}
                      </datalist>
                    </div>

                    <IconPickerPreviewButton
                      icon={newCustomDocIcon}
                      fallbackIcon={FileText}
                      title="Choose icon for custom document"
                      onClick={() =>
                        openIconPicker({
                          type: "new-custom-document",
                        })
                      }
                    />

                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-[46px] px-6 shrink-0"
                      leftIcon={<Plus size={14} />}
                      loading={savingCustomDoc}
                      disabled={!newCustomDocLabel.trim()}
                      onClick={runAddCustomDocument}
                    >
                      Add to catalog
                    </Button>
                  </div>

                  <p className="text-[11px] text-text-muted leading-relaxed">
                    Custom types use a <span className="font-mono text-text-primary">custom_xxx</span> key under the hood. 
                    Removing a custom document type strips it from the catalog <span className="text-text-primary font-medium">and</span> every country referencing it.
                  </p>
                </div>
              </ExpandableAdminControlCard>
              </div>

              <div className={isControlSectionVisible("other-docs") ? "" : "hidden"}>
              <ExpandableAdminControlCard {...getControlCardExpansionProps("other-docs")}>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/40 pb-4 mb-5">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-semibold text-text-primary flex items-center gap-2">
                        <ScrollText size={18} className="text-cyan" />
                        Optional Documents (global)
                      </h2>
                    </div>
                    <p className="text-xs text-text-muted mt-1.5 max-w-2xl leading-relaxed">
                      Select optional supporting documents globally, then choose whether each one appears for all active countries or only selected countries. Catalog visibility still controls which document types are active anywhere.
                    </p>
                    <p className="text-[11px] text-text-muted mt-2">
                      Current optional:{" "}
                      <span className="text-text-primary font-medium">
                        {optionalDocsDraft.length
                          ? `${optionalDocsDraft.length} document${optionalDocsDraft.length === 1 ? "" : "s"}`
                          : "None selected"}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="shrink-0"
                      leftIcon={<Save size={15} />}
                      loading={savingControlKey === "catalog-visibility"}
                      onClick={runUpdateCatalogVisibility}
                    >
                      Save Catalog Visibility
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      className="shrink-0"
                      leftIcon={<Save size={15} />}
                      loading={savingControlKey === "optional-documents"}
                      onClick={runUpdateGlobalOptionalDocuments}
                    >
                      Update Optional Documents
                    </Button>
                  </div>
                </div>

                <div className="mb-4 rounded-2xl border border-border bg-surface-2/40 p-4">
                  <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Optional section copy</p>
                      <p className="mt-1 text-xs text-text-muted">Edits the main optional-document heading and description on the public document section.</p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Save size={14} />}
                      loading={savingControlKey === "document-section-copy"}
                      onClick={runUpdateDocumentSectionCopy}
                    >
                      Save Copy
                    </Button>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <Input
                      label="Heading"
                      value={globalDefaults.documentSectionCopy?.optionalHeading || ""}
                      onChange={(e) =>
                        setGlobalDefaults((prev) => ({
                          ...prev,
                          documentSectionCopy: {
                            ...prev.documentSectionCopy,
                            optionalHeading: e.target.value,
                          },
                        }))
                      }
                      placeholder="Optional Documents"
                    />
                    <Textarea
                      label="Description"
                      rows={2}
                      value={globalDefaults.documentSectionCopy?.optionalDescription || ""}
                      onChange={(e) =>
                        setGlobalDefaults((prev) => ({
                          ...prev,
                          documentSectionCopy: {
                            ...prev.documentSectionCopy,
                            optionalDescription: e.target.value,
                          },
                        }))
                      }
                      placeholder="You can also attach other documents in the same Drive link."
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const keys = documentCatalog.filter((d) => !d.deleted).map((d) => d.key);
                      setOptionalDocsDraft(keys);
                      setGlobalDefaults((prev) => {
                        const existing = Array.isArray(prev.globalOptionalDocumentEntries)
                          ? prev.globalOptionalDocumentEntries
                          : [];
                        const merged = [...existing];
                        keys.forEach((key) => {
                          if (!merged.some((entry) => entry.key === key)) {
                            merged.push(withCountryVisibilityMeta({ key }, activeCountryIds));
                          }
                        });
                        return { ...prev, globalOptionalDocumentEntries: merged };
                      });
                    }}
                  >
                    Select All Optional
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setOptionalDocsDraft([])}
                  >
                    Deselect All Optional
                  </Button>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {documentCatalog.length === 0 && (
                    <p className="col-span-full text-sm text-text-muted">
                      Loading document catalog...
                    </p>
                  )}
                  {documentCatalog.map((doc, index) => {
                    const { key, label, description, builtIn, icon } = doc;
                    const catalogActive = selectedCatalogDocs.includes(key);
                    const checked = optionalDocsDraft.includes(key);
                    const visibilityEntry =
                      (globalDefaults.globalOptionalDocumentEntries || []).find((item) => item.key === key) ||
                      withCountryVisibilityMeta({ key }, activeCountryIds);
                    const DocIcon = getDocumentIcon(key);
                    const isEditing = editingCatalogDocKey === key;
                    return (
                      <div
                        key={key}
                        className={`group relative rounded-2xl border p-4 transition-all duration-150 ${
                          checked
                            ? "border-cyan/60 bg-cyan/10"
                            : "border-border bg-surface-2 hover:border-cyan/30"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOptionalDocsDraft((prev) => {
                              const exists = prev.includes(key);
                              if (!exists) {
                                setGlobalDefaults((current) => {
                                  const entries = Array.isArray(current.globalOptionalDocumentEntries)
                                    ? current.globalOptionalDocumentEntries
                                    : [];
                                  if (entries.some((entry) => entry.key === key)) return current;
                                  return {
                                    ...current,
                                    globalOptionalDocumentEntries: [
                                      ...entries,
                                      withCountryVisibilityMeta({ key }, activeCountryIds),
                                    ],
                                  };
                                });
                              }
                              return exists ? prev.filter((k) => k !== key) : [...prev, key];
                            });
                            setSelectedCatalogDocs((prev) => (prev.includes(key) ? prev : [...prev, key]));
                          }}
                          className="flex w-full items-start gap-3 text-left pr-8"
                          id={`control-catalog-doc-toggle-${key}`}
                        >
                          <span
                            className={`mt-1 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border transition-colors ${
                              checked ? "bg-cyan border-cyan" : "border-border"
                            }`}
                          >
                            {checked && <CheckCircle size={10} className="text-background" />}
                          </span>
                          <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${checked ? "bg-cyan/15 text-cyan" : "bg-background text-text-muted"}`}>
                            {icon ? (
                              <i className={`${icon} text-lg leading-none`} aria-hidden="true" />
                            ) : (
                              <DocIcon size={18} />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className={`truncate text-sm font-semibold ${checked ? "text-cyan" : "text-text-primary"}`} title={label}>
                                {label}
                              </span>
                              <span className={`rounded-full px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] ${builtIn ? "bg-background text-text-muted" : "bg-cyan/12 text-cyan"}`}>
                                {builtIn ? "built in" : "custom"}
                              </span>
                              {!catalogActive && (
                                <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-amber-300">
                                  hidden
                                </span>
                              )}
                            </span>
                            <span className="mt-1 block text-xs leading-relaxed text-text-muted">
                              {description || "No helper description yet."}
                            </span>
                          </span>
                        </button>

                        {/* Absolutely positioned Edit Toggle button */}
                        <div className={`absolute right-3 top-3 flex items-center gap-1.5 transition-opacity duration-150 ${
                          isEditing ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover:opacity-100"
                        }`}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingCatalogDocKey((prev) => (prev === key ? null : key));
                            }}
                            className={`flex h-7 w-7 items-center justify-center rounded-full border bg-background transition-colors ${
                              isEditing
                                ? "border-cyan/40 text-cyan bg-cyan/5"
                                : "border-border text-text-muted hover:text-text-primary hover:bg-surface"
                            }`}
                            title={isEditing ? "Close Editor" : "Edit Metadata"}
                            aria-label="Edit Document Type"
                          >
                            {isEditing ? <X size={12} /> : <Edit3 size={12} />}
                          </button>
                        </div>

                        {/* Expandable Inline Editing Section */}
                        {isEditing && (
                          <div className="mt-4 pt-4 border-t border-border/40 grid gap-3" onClick={(e) => e.stopPropagation()}>
                            <Input
                              label="Document Title"
                              value={label}
                              onChange={(e) => {
                                const value = e.target.value;
                                setDocumentCatalog(prev => prev.map(d => d.key === key ? { ...d, label: value } : d));
                              }}
                              placeholder="Document name"
                            />
                            <Textarea
                              label="Description / Helper Text"
                              rows={2}
                              value={description}
                              onChange={(e) => {
                                const value = e.target.value;
                                setDocumentCatalog(prev => prev.map(d => d.key === key ? { ...d, description: value } : d));
                              }}
                              placeholder="Short document description shown to applicants"
                            />
                            {checked && (
                              <CountryVisibilitySelector
                                item={visibilityEntry}
                                activeCountries={activeCountryOptions}
                                itemLabel="this optional document"
                                onChange={(nextItem) =>
                                  setGlobalDefaults((prev) => {
                                    const nextEntries = Array.isArray(prev.globalOptionalDocumentEntries)
                                      ? [...prev.globalOptionalDocumentEntries]
                                      : [];
                                    const existingIndex = nextEntries.findIndex((entry) => entry.key === key);
                                    if (existingIndex >= 0) nextEntries[existingIndex] = nextItem;
                                    else nextEntries.push(nextItem);
                                    return { ...prev, globalOptionalDocumentEntries: nextEntries };
                                  })
                                }
                              />
                            )}
                            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
                              <div className="w-full">
                                <Input
                                  label="Remix Icon Class"
                                  value={icon}
                                  onChange={(e) => {
                                    const value = e.target.value;
                                    setDocumentCatalog(prev => prev.map(d => d.key === key ? { ...d, icon: value } : d));
                                  }}
                                  placeholder="ri-passport-line"
                                  list="custom-document-icon-suggestions"
                                />
                              </div>
                              <IconPickerPreviewButton
                                icon={icon}
                                fallbackIcon={DocIcon}
                                title={`Choose icon for ${label || "document type"}`}
                                onClick={() =>
                                  openIconPicker({
                                    type: "document-catalog",
                                    key,
                                  })
                                }
                              />
                              <div className="flex gap-2 shrink-0">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  className="h-[46px] px-4"
                                  loading={savingDocumentMetaKey === key}
                                  onClick={() => runSaveDocumentCatalogEntry(doc)}
                                  leftIcon={<Save size={14} />}
                                >
                                  Save
                                </Button>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  className="h-[46px] px-4"
                                  disabled={savingCustomDoc}
                                  onClick={() => runRemoveCustomDocument(key, label)}
                                >
                                  Delete
                                </Button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </ExpandableAdminControlCard>

              </div>
  </>
);
