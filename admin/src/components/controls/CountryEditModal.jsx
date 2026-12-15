import {
  BadgeCheck,
  CheckCircle,
  ExternalLink,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  ListChecks,
  Plus,
  Save,
  ScrollText,
  Settings,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
  Zap,
} from "lucide-react";
import Button from "../ui/Button";
import Input, { Select, Textarea } from "../ui/Input";
import Modal from "../ui/Modal";

const CountryEditModal = ({
  countryModalOpen,
  closeCountryModal,
  selectedCountry,
  saveCountry,
  isSavingCountry,
  countryForm,
  setCountryForm,
  isDragging,
  handleDragOver,
  handleDragLeave,
  handleDrop,
  isUploadingImage,
  fileInputRef,
  handleFileSelect,
  syncVisaInfoCoreField,
  updateVisaInformationField,
  updateVisaInformationItem,
  addRequirement,
  updateRequirement,
  removeRequirement,
  toggleRequiredDoc,
  documentCatalog,
  globalDefaults,
  countryModalGlobalDest,
  openIconPicker,
  getDocumentIcon,
  formatPriceINR,
  normDestKey,
  CountryCardActiveToggle,
  DisplayToggle,
  IconPickerPreviewButton,
  DOC_OPTIONS,
  VISA_TYPE_SUGGESTIONS,
  LENGTH_OF_STAY_SUGGESTIONS,
  PROCESSING_DAYS_SUGGESTIONS,
  VALIDITY_SUGGESTIONS,
  ENTRY_TYPE_SUGGESTIONS,
}) => (
      <Modal
        isOpen={countryModalOpen}
        onClose={closeCountryModal}
        title={`Edit ${selectedCountry?.name || "Country"}`}
        size="full"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={closeCountryModal} id="country-modal-cancel">Cancel</Button>
            <Button
              variant="primary"
              leftIcon={<Save size={15} />}
              onClick={saveCountry}
              disabled={isSavingCountry}
              id="country-modal-save"
            >
              {isSavingCountry ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch max-w-[1400px] mx-auto w-full lg:h-[calc(100vh-11.5rem)]">
          {/* ============================================================
              LEFT - country basics, cover image, fees, type, etc.
              Independent scrollbar on lg+ so left + right scroll separately.
              ============================================================ */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-5 lg:h-full lg:overflow-y-auto lg:pr-3 lg:pb-2">
            <div className="flex items-center gap-2">
              <BadgeCheck size={14} className="text-cyan" />
              <h3 className="text-xs font-semibold uppercase tracking-widest text-text-primary">Country basics</h3>
            </div>
          <div className="rounded-2xl border border-border bg-surface-2/70 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-text-primary">Country visibility</p>
                <p className="mt-1 text-xs text-text-muted">
                  {countryForm.isActive !== false
                    ? "Shown on homepage, All Destinations, and search."
                    : "Hidden from public pages and search, but still available here in Admin."}
                </p>
              </div>
              <CountryCardActiveToggle
                active={countryForm.isActive !== false}
                busy={isSavingCountry}
                onClick={() =>
                  setCountryForm((p) => ({ ...p, isActive: p.isActive === false }))
                }
                countryName={countryForm.name || "country"}
              />
            </div>
            <p className="mt-2 text-[11px] text-text-muted">
              Changes here are saved when you click <span className="text-text-primary font-medium">Save Changes</span>.
            </p>
          </div>
          {/* Name + Flag emoji */}
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Flag Emoji"
              value={countryForm.flagEmoji}
              onChange={(e) => setCountryForm((p) => ({ ...p, flagEmoji: e.target.value }))}
              id="country-flag"
              placeholder="??"
            />
            <div className="col-span-2">
              <Input
                label="Country Name"
                value={countryForm.name}
                onChange={(e) => setCountryForm((p) => ({ ...p, name: e.target.value }))}
                id="country-name"
                placeholder="e.g. New Zealand"
              />
            </div>
          </div>

          {/* Visa type (dropdown + editable) + Validity + Continent */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Input
                label="Visa Type"
                value={countryForm.visaType}
                onChange={(e) => setCountryForm((p) => ({ ...p, visaType: e.target.value }))}
                id="country-visa-type"
                placeholder="Pick or type a visa type"
                list="country-visa-type-options"
                helper="Pick from the dropdown or type a custom value."
              />
              <datalist id="country-visa-type-options">
                {VISA_TYPE_SUGGESTIONS.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
              {/* Universal control hint: shows whether this country is following the
                  global default or carrying a per-country override. Toggles
                  automatically based on what the admin types - clear the field or
                  match the global value to revert to global. */}
              {selectedCountry?.useGlobalVisaType === false ? (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Custom override - clear or match the global ({globalDefaults.globalVisaType || "not set"}) to use global again.
                </p>
              ) : (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Using global value{globalDefaults.globalVisaType ? ` (${globalDefaults.globalVisaType})` : ""}. Type something different to override.
                </p>
              )}
            </div>
            <div>
              <Input
                label="Validity"
                value={countryForm.validity}
                onChange={(e) => syncVisaInfoCoreField("validity", e.target.value)}
                id="country-validity"
                placeholder="Pick or type a validity"
                list="country-validity-options"
                helper="Shown between visa type and fee on the country card."
              />
              <datalist id="country-validity-options">
                {VALIDITY_SUGGESTIONS.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
              {selectedCountry?.useGlobalValidity === false ? (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Custom override - clear or match the global ({globalDefaults.globalValidity || "not set"}) to use global again.
                </p>
              ) : (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Using global value{globalDefaults.globalValidity ? ` (${globalDefaults.globalValidity})` : ""}. Type something different to override.
                </p>
              )}
            </div>
            <div>
              <Input
                label="Length of Stay"
                value={countryForm.lengthOfStay}
                onChange={(e) => syncVisaInfoCoreField("lengthOfStay", e.target.value)}
                id="country-length-of-stay"
                placeholder="Pick or type length of stay"
                list="country-length-of-stay-options"
                helper="Shown in the Visa Information section on the destination page."
              />
              <datalist id="country-length-of-stay-options">
                {LENGTH_OF_STAY_SUGGESTIONS.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
              {selectedCountry?.useGlobalLengthOfStay === false ? (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Custom override - clear or match the global ({globalDefaults.globalLengthOfStay || "not set"}) to use global again.
                </p>
              ) : (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Using global value{globalDefaults.globalLengthOfStay ? ` (${globalDefaults.globalLengthOfStay})` : ""}. Type something different to override.
                </p>
              )}
            </div>
            <div>
              <Input
                label="Entry"
                value={countryForm.entryType}
                onChange={(e) => syncVisaInfoCoreField("entryType", e.target.value)}
                id="country-entry-type"
                placeholder="Pick or type entry"
                list="country-entry-type-options"
                helper="Shown in the Visa Information section on the destination page."
              />
              <datalist id="country-entry-type-options">
                {ENTRY_TYPE_SUGGESTIONS.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
              {selectedCountry?.useGlobalEntryType === false ? (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Custom override - clear or match the global ({globalDefaults.globalEntryType || "not set"}) to use global again.
                </p>
              ) : (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Using global value{globalDefaults.globalEntryType ? ` (${globalDefaults.globalEntryType})` : ""}. Type something different to override.
                </p>
              )}
            </div>
            <Input
              label="Continent"
              value={countryForm.continent}
              onChange={(e) => setCountryForm((p) => ({ ...p, continent: e.target.value }))}
              id="country-continent"
              placeholder="e.g. Oceania"
            />
          </div>

          {/* Base price + Processing days + Difficulty */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Input
                label="Service Fee (₹)"
                type="number"
                value={countryForm.basePrice}
                onChange={(e) => setCountryForm((p) => ({ ...p, basePrice: e.target.value }))}
                id="country-price"
                placeholder="150"
              />
              {!selectedCountry ? null : selectedCountry?.useGlobalBasePrice === true ? (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Using global value
                  {Number.isFinite(Number(globalDefaults.globalBasePrice))
                    ? ` (${formatPriceINR(globalDefaults.globalBasePrice)})`
                    : ""}. Type a different amount to override.
                </p>
              ) : (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Custom override - match the global
                  {Number.isFinite(Number(globalDefaults.globalBasePrice))
                    ? ` (${formatPriceINR(globalDefaults.globalBasePrice)})`
                    : " price"} to use global again.
                </p>
              )}
            </div>
            <div>
              <Input
                label="Government Fee (INR)"
                type="number"
                value={countryForm.governmentFee}
                onChange={(e) => setCountryForm((p) => ({ ...p, governmentFee: e.target.value }))}
                id="country-government-fee"
                placeholder="2500"
              />
              {!selectedCountry ? null : selectedCountry?.useGlobalGovernmentFee !== false ? (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Using global value
                  {Number.isFinite(Number(globalDefaults.globalGovernmentFee))
                    ? ` (${formatPriceINR(globalDefaults.globalGovernmentFee)})`
                    : ""}. Type a different amount to override.
                </p>
              ) : (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Custom override - match the global
                  {Number.isFinite(Number(globalDefaults.globalGovernmentFee))
                    ? ` (${formatPriceINR(globalDefaults.globalGovernmentFee)})`
                    : " government fee"} to use global again.
                </p>
              )}
            </div>
            <div>
              <Input
                label="Processing Days"
                value={countryForm.processingDays}
                onChange={(e) => setCountryForm((p) => ({ ...p, processingDays: e.target.value }))}
                id="country-processing"
                placeholder="Pick or type processing days"
                list="country-processing-days-options"
              />
              <datalist id="country-processing-days-options">
                {PROCESSING_DAYS_SUGGESTIONS.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
              {/* Mirrors the Visa Type / Validity hints - flips automatically based
                  on whether this country is currently following the global default
                  (`useGlobalProcessingDays`) or has its own override. */}
              {selectedCountry?.useGlobalProcessingDays === false ? (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Custom override - clear or match the global ({globalDefaults.globalProcessingDays || "not set"}) to use global again.
                </p>
              ) : (
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Using global value{globalDefaults.globalProcessingDays ? ` (${globalDefaults.globalProcessingDays})` : ""}. Type something different to override.
                </p>
              )}
            </div>
            <div className="col-span-3 grid gap-3">
              <label className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs font-medium text-text-primary">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border bg-surface-2 accent-cyan"
                  checked={countryForm.useGlobalGst}
                  onChange={(e) => setCountryForm((p) => ({ ...p, useGlobalGst: e.target.checked }))}
                />
                Use global GST settings
              </label>
              {!countryForm.useGlobalGst && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs font-medium text-text-primary">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-border bg-surface-2 accent-cyan"
                      checked={countryForm.gstEnabled}
                      onChange={(e) => setCountryForm((p) => ({ ...p, gstEnabled: e.target.checked }))}
                    />
                    GST enabled for this country
                  </label>
                  <Input
                    label="GST Rate (%)"
                    type="number"
                    value={countryForm.gstRate}
                    onChange={(e) => setCountryForm((p) => ({ ...p, gstRate: Number(e.target.value) }))}
                    id="country-gst-rate"
                    placeholder="18"
                  />
                </div>
              )}
              <p className="text-[11px] text-text-muted">
                {countryForm.useGlobalGst
                  ? 'This country inherits the global GST toggle and rate from Admin Settings.'
                  : 'This country uses its own GST settings.'}
              </p>
            </div>
            <Select
              label="Difficulty"
              value={countryForm.difficulty}
              onChange={(e) => setCountryForm((p) => ({ ...p, difficulty: e.target.value }))}
              options={[
                { value: "easy", label: "Easy" },
                { value: "moderate", label: "Moderate" },
                { value: "hard", label: "Hard" },
              ]}
              id="country-difficulty"
            />
          </div>

          {/* Success rate */}
          <div className="grid grid-cols-1 gap-3">
            <Input
              label="Success Rate (%)"
              type="number"
              value={countryForm.successRate}
              onChange={(e) => setCountryForm((p) => ({ ...p, successRate: e.target.value }))}
              id="country-success-rate"
              placeholder="80"
            />
          </div>

          {/* Image & Description */}
          <div>
            <label className="text-sm font-medium text-text-secondary mb-2 block">
              Display Image
            </label>
            <div
              className={`
                relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200
                ${isDragging ? "border-cyan bg-cyan/5" : "border-border hover:border-cyan/50 hover:bg-surface-2"}
                ${isUploadingImage ? "pointer-events-none opacity-60" : "cursor-pointer"}
              `}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !isUploadingImage && fileInputRef.current?.click()}
            >
              {isUploadingImage ? (
                <div className="flex flex-col items-center gap-3">
                  <div className="w-10 h-10 rounded-full border-2 border-cyan/40 border-t-cyan animate-spin" />
                  <p className="text-sm text-text-muted">Uploading image...</p>
                </div>
              ) : countryForm.imageUrl ? (
                <div className="relative group mx-auto w-full max-w-[240px] rounded-lg overflow-hidden border border-border shadow-sm">
                  <img src={countryForm.imageUrl} alt="Preview" className="w-full h-32 object-cover" />
                  <div className="absolute inset-0 bg-background/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="text-xs font-semibold text-text-primary px-3 py-1.5 bg-surface-2 rounded-lg cursor-pointer flex items-center gap-2 border border-border hover:border-cyan/50">
                      <ImageIcon size={14} /> Change Image
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-surface-3 flex items-center justify-center">
                    <UploadCloud size={24} className="text-text-muted" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-text-primary">Click to upload or drag and drop</p>
                    <p className="text-xs text-text-muted mt-1">PNG, JPG or GIF (max. 5MB)</p>
                  </div>
                </div>
              )}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept="image/*"
                className="hidden"
                id="country-image-upload"
              />
            </div>

            {/* Also allow pasting a direct URL */}
            <div className="mt-2">
              <input
                type="url"
                value={countryForm.imageUrl?.startsWith("blob:") ? "" : (countryForm.imageUrl || "")}
                onChange={(e) => setCountryForm((p) => ({ ...p, imageUrl: e.target.value }))}
                placeholder="Or paste an image URL (e.g. /images/visa-card-fallback.svg)"
                className="w-full bg-surface-2 border border-border text-text-primary text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan/20 focus:border-cyan placeholder-text-muted"
                id="country-image-url"
              />
            </div>
          </div>
          <Input
            label="Short Description"
            value={countryForm.description}
            onChange={(e) => setCountryForm((p) => ({ ...p, description: e.target.value }))}
            id="country-description"
            placeholder="Brief description of the destination..."
          />
          </div>{/* /LEFT column */}

          {/* ============================================================
              RIGHT - required docs, free-text requirements, destination copy
              Independent scrollbar on lg+.
              ============================================================ */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6 lg:h-full lg:overflow-y-auto lg:pr-3 lg:pb-2">
          <div className="rounded-2xl border border-border bg-surface-2/50 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h4 className="text-sm font-semibold text-text-primary">Visa Information section</h4>
                <p className="mt-1 text-xs leading-relaxed text-text-muted max-w-3xl">
                  This controls the premium visa summary cards on the country details page. The three values stay
                  synced with the base fields above so older data and public cards keep working.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs font-medium text-text-primary">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border bg-surface-2 accent-cyan"
                  checked={countryForm.visaInformation?.enabled !== false}
                  onChange={(e) => updateVisaInformationField("enabled", e.target.checked)}
                />
                Show section
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <Input
                label="Badge Text"
                value={countryForm.visaInformation?.badgeText ?? ""}
                onChange={(e) => updateVisaInformationField("badgeText", e.target.value)}
                id="country-visa-info-badge"
                placeholder="100% Online Process"
              />
              <Input
                label="Section Title"
                value={countryForm.visaInformation?.title ?? ""}
                onChange={(e) => updateVisaInformationField("title", e.target.value)}
                id="country-visa-info-title"
                placeholder="Visa Information"
              />
            </div>

            <Textarea
              label="Subtitle"
              rows={3}
              value={countryForm.visaInformation?.subtitle ?? ""}
              onChange={(e) => updateVisaInformationField("subtitle", e.target.value)}
              id="country-visa-info-subtitle"
              placeholder="A 100% online visa application process that is simple, secure and hassle-free."
            />

            <Textarea
              label="Important Note"
              rows={3}
              value={countryForm.visaInformation?.note ?? ""}
              onChange={(e) => updateVisaInformationField("note", e.target.value)}
              id="country-visa-info-note"
              placeholder="Visa rules and conditions may change. Please check the latest requirements before applying."
            />

            <div className="grid gap-4 xl:grid-cols-3">
              {(countryForm.visaInformation?.items || []).map((item, index) => (
                <div key={item.id || index} className="rounded-2xl border border-border bg-background p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-text-primary">{item.id || `Item ${index + 1}`}</p>
                      <p className="text-[11px] text-text-muted">
                        Icon: {item.icon || "default"} ? Accent: {item.color || "blue"}
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs text-text-primary">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-border bg-surface-2 accent-cyan"
                        checked={item.enabled !== false}
                        onChange={(e) => updateVisaInformationItem(item.id, { enabled: e.target.checked })}
                      />
                      Show card
                    </label>
                  </div>

                  <Input
                    label="Card Label"
                    value={item.label ?? ""}
                    onChange={(e) => updateVisaInformationItem(item.id, { label: e.target.value })}
                    id={`country-visa-item-label-${item.id}`}
                    placeholder="Length of Stay"
                  />
                  <Input
                    label="Card Value"
                    value={item.value ?? ""}
                    onChange={(e) => updateVisaInformationItem(item.id, { value: e.target.value })}
                    id={`country-visa-item-value-${item.id}`}
                    placeholder="30 days"
                  />
                  <Textarea
                    label="Card Description"
                    rows={3}
                    value={item.description ?? ""}
                    onChange={(e) => updateVisaInformationItem(item.id, { description: e.target.value })}
                    id={`country-visa-item-description-${item.id}`}
                    placeholder="Short helper text shown under the visa value."
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Required Documents - universal control aware. The checklist now
              uses the merged catalog (built-in + admin's custom doc types) and
              shows a green/amber badge plus a "Reset to global" helper button
              that mirrors the same pattern as Visa Type / Validity. */}
          <div className="rounded-2xl border border-border bg-surface-2/40 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <label className="text-sm font-semibold text-text-primary">
                Documents Required
                <span className="ml-2 text-xs text-text-muted font-normal">Select which documents applicants must upload</span>
              </label>
              {/* Quick "use global" helper - sets the local list to the global
                  default. Saving with the same set as global will flip the
                  flag back automatically (server-side comparison). */}
              {globalDefaults.globalRequiredDocuments.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setCountryForm((p) => ({
                      ...p,
                      requiredDocuments: [...globalDefaults.globalRequiredDocuments],
                    }))
                  }
                  className="text-[11px] font-medium text-cyan hover:underline"
                >
                  Reset to global ({globalDefaults.globalRequiredDocuments.length})
                </button>
              )}
            </div>
            {(() => {
              const rows = documentCatalog.length
                ? documentCatalog.filter((d) => !d.deleted)
                : DOC_OPTIONS.map((o) => ({ ...o, builtIn: true }));
              const rowByKey = new Map(rows.map((row) => [row.key, row]));
              const globalKeys = (globalDefaults.globalRequiredDocuments || []).filter(Boolean);
              const selectedKeys = Array.isArray(countryForm.requiredDocuments)
                ? countryForm.requiredDocuments.filter(Boolean)
                : [];
              const visibleGlobalKeys = globalKeys.filter((key) => selectedKeys.includes(key));
              const hiddenGlobalKeys = globalKeys.filter((key) => !selectedKeys.includes(key));
              const extraSelectedKeys = selectedKeys.filter((key) => !globalKeys.includes(key));
              const availableCatalogKeys = rows
                .map((row) => row.key)
                .filter((key) => !selectedKeys.includes(key));

              const renderDocChip = (key, actionLabel, actionIcon, onClick, tone = "default") => {
                const row = rowByKey.get(key) || { key, label: key, builtIn: true, icon: "" };
                const DocIcon = getDocumentIcon(key);
                const actionTone =
                  tone === "danger"
                    ? "hover:text-red-400 hover:bg-red-500/10"
                    : "hover:text-cyan hover:bg-cyan/5";

                return (
                  <div
                    key={key}
                    className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-text-primary"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-cyan">
                      {row.icon ? <i className={`${row.icon} text-[15px] leading-none`} aria-hidden="true" /> : <DocIcon size={14} />}
                    </span>
                    <span className="min-w-0 flex-1 truncate" title={row.label}>{row.label}</span>
                    {row.builtIn === false && (
                      <span className="text-[10px] uppercase tracking-wider text-cyan/70">custom</span>
                    )}
                    <button
                      type="button"
                      onClick={onClick}
                      className={`shrink-0 rounded-lg p-1.5 text-text-muted transition-colors ${actionTone}`}
                      aria-label={actionLabel}
                      title={actionLabel}
                    >
                      {actionIcon}
                    </button>
                  </div>
                );
              };

              return (
                <div className="space-y-4">
                  {globalKeys.length > 0 && (
                    <div>
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-text-muted">Global (every country)</p>
                      {visibleGlobalKeys.length === 0 ? (
                        <p className="rounded-xl border border-border bg-background/40 px-3 py-2 text-xs italic text-text-muted">
                          All global documents are hidden on this country. Restore them below.
                        </p>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                          {visibleGlobalKeys.map((key) =>
                            renderDocChip(
                              key,
                              "Hide on this country",
                              <X size={14} />,
                              () => toggleRequiredDoc(key),
                              "danger"
                            )
                          )}
                        </div>
                      )}
                      {hiddenGlobalKeys.length > 0 && (
                        <div className="mt-3 rounded-xl border border-dashed border-border bg-background/40 p-3">
                          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                            Hidden on this country ({hiddenGlobalKeys.length})
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                            {hiddenGlobalKeys.map((key) =>
                              renderDocChip(
                                key,
                                "Show on this country again",
                                <Plus size={14} />,
                                () => toggleRequiredDoc(key)
                              )
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-text-muted">Extra documents for this country</p>
                    {extraSelectedKeys.length === 0 ? (
                      <p className="rounded-xl border border-border bg-background/40 px-3 py-2 text-xs italic text-text-muted">
                        No extra country-only documents selected yet.
                      </p>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {extraSelectedKeys.map((key) =>
                          renderDocChip(
                            key,
                            "Remove extra document",
                            <X size={14} />,
                            () => toggleRequiredDoc(key),
                            "danger"
                          )
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-text-muted">Add from document catalog</p>
                    {availableCatalogKeys.length === 0 ? (
                      <p className="rounded-xl border border-border bg-background/40 px-3 py-2 text-xs italic text-text-muted">
                        Every document in the catalog is already selected for this country.
                      </p>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {availableCatalogKeys.map((key) =>
                          renderDocChip(
                            key,
                            "Add document to this country",
                            <Plus size={14} />,
                            () => toggleRequiredDoc(key)
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
            {countryForm.requiredDocuments.length === 0 && (
              <p className="text-xs text-amber-400 mt-2">?  At least one document type should be selected.</p>
            )}
            {selectedCountry?.useGlobalRequiredDocuments === false ? (
              <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-amber-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Custom override - match the global selection (or click "Reset to global") to use the universal list again.
              </p>
            ) : (
              <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Using global list{globalDefaults.globalRequiredDocuments.length ? ` (${globalDefaults.globalRequiredDocuments.length} document${globalDefaults.globalRequiredDocuments.length === 1 ? "" : "s"})` : ""}. Tick / untick anything to override on this country only.
              </p>
            )}
          </div>

          {/* --------------------------------------------------
              Destination-page copy for THIS country.
              Shows global lines (from Settings → Destinations) with X to
              hide them on this country, then per-country additions below.
              -------------------------------------------------- */}
          {(() => {
            const excludedWhy = new Set(countryForm.excludeDestinationWhyBookNow || []);
            const excludedInc = new Set(countryForm.excludeDestinationIncludedItems || []);
            const excludedFaq = new Set(countryForm.excludeDestinationFaqQuestions || []);
            const excludedVisa = new Set(countryForm.excludeDestinationVisaRequirements || []);

            const toggleExclude = (field, key) => {
              setCountryForm((p) => {
                const list = new Set(p[field] || []);
                if (list.has(key)) list.delete(key);
                else list.add(key);
                return { ...p, [field]: Array.from(list) };
              });
            };

            const visibleGlobalCount = (list, excluded) =>
              (list || []).filter((item) => {
                const k = typeof item === "string" ? item : item?.title;
                return !excluded.has(normDestKey(k));
              }).length;
            const visibleGlobalFaqCount = (list, excluded) =>
              (list || []).filter((f) => !excluded.has(normDestKey(f?.question))).length;

            return (
          <div className="rounded-2xl border border-border bg-surface-2/40 p-5">
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-text-primary">
                Destination page copy - {countryForm.name || "this country"}
              </h3>
              <p className="text-xs text-text-muted mt-1 leading-relaxed">
                <span className="text-text-primary font-medium">Global items</span> from{" "}
                <span className="text-text-primary font-medium">Settings → Destinations</span> are shown first on every country.
                Click the <X size={11} className="inline -mt-0.5" /> next to a global item to hide it on{" "}
                {countryForm.name || "this country"} only - hidden items move to{" "}
                <span className="text-text-primary font-medium">Hidden on this country</span> below each section so you can restore them.
                Anything you add under{" "}
                <span className="text-text-primary font-medium">extras for this country</span> is appended below
                the global items (duplicates skipped).
              </p>
            </div>

            {/* Why book now */}
            <div className="bg-surface-2 border border-border rounded-xl p-4 mb-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-text-primary flex items-center gap-2">
                  <BadgeCheck size={14} className="text-cyan" />
                  Why book now?
                </h4>
                <div className="flex items-center gap-3">
                  <DisplayToggle
                    active={countryForm.useGlobalWhyBookNow}
                    onClick={() => setCountryForm(p => ({ ...p, useGlobalWhyBookNow: !p.useGlobalWhyBookNow }))}
                    labelOn="Merging global"
                    labelOff="Custom only"
                  />
                  <span className="text-[10px] text-text-muted">
                    {countryForm.useGlobalWhyBookNow ? visibleGlobalCount(countryModalGlobalDest.whyBookNow, excludedWhy) : 0} global +{" "}
                    {(countryForm.whyBookNow || []).filter((s) => String(s ?? "").trim()).length} extra
                  </span>
                </div>
              </div>

              {countryForm.useGlobalWhyBookNow && (
              <div className="mb-3">
                <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">Global (every country)</p>
                {countryModalGlobalDest.whyBookNow.length === 0 ? (
                  <p className="text-xs text-text-muted italic px-1">
                    No global items yet - add them in Settings → Destinations.
                  </p>
                ) : (
                  (() => {
                    const all = countryModalGlobalDest.whyBookNow || [];
                    const visible = all.filter((line) => !excludedWhy.has(normDestKey(line)));
                    const hidden = all.filter((line) => excludedWhy.has(normDestKey(line)));
                    return (
                      <>
                        {visible.length === 0 ? (
                          <p className="text-xs text-text-muted italic px-1">
                            All global reasons are hidden on this country. Restore any below.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {visible.map((line) => {
                              const key = normDestKey(line);
                              return (
                                <div
                                  key={`global-why-${key}`}
                                  className="flex gap-2 items-center justify-between rounded-xl border border-border bg-background text-text-primary px-3 py-2 text-sm"
                                >
                                  <span className="flex-1 break-words">{line}</span>
                                  <button
                                    type="button"
                                    onClick={() => toggleExclude("excludeDestinationWhyBookNow", key)}
                                    className="shrink-0 p-1.5 rounded-lg text-text-muted hover:text-red-400 hover:bg-red-500/10 transition-colors"
                                    aria-label={`Hide "${line}" on this country`}
                                    title="Hide on this country"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {hidden.length > 0 && (
                          <div className="mt-3 rounded-xl border border-dashed border-border bg-background/40 p-3">
                            <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">
                              Hidden on this country ({hidden.length})
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {hidden.map((line) => {
                                const key = normDestKey(line);
                                return (
                                  <button
                                    type="button"
                                    key={`hidden-why-${key}`}
                                    onClick={() => toggleExclude("excludeDestinationWhyBookNow", key)}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-[11px] text-text-muted hover:text-cyan hover:border-cyan/40 hover:bg-cyan/5 transition-colors max-w-full"
                                    title="Show on this country again"
                                    aria-label={`Show "${line}" on this country again`}
                                  >
                                    <Plus size={12} className="shrink-0" />
                                    <span className="truncate">{line}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()
                )}
              </div>
              )}



              <div>
                <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">Extras for this country</p>
                <div className="space-y-2">
                  {(countryForm.whyBookNow || []).map((line, idx) => (
                    <div key={`country-why-${idx}`} className="flex gap-2 items-start">
                      <input
                        value={line}
                        onChange={(e) => {
                          const v = e.target.value;
                          setCountryForm((p) => {
                            const next = [...(p.whyBookNow || [])];
                            next[idx] = v;
                            return { ...p, whyBookNow: next };
                          });
                        }}
                        placeholder={`Extra reason ${idx + 1}`}
                        className="flex-1 bg-background border border-border text-text-primary text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan/20 focus:border-cyan placeholder-text-muted"
                        id={`country-why-${idx}`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setCountryForm((p) => ({
                            ...p,
                            whyBookNow: (p.whyBookNow || []).filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-2 rounded-xl hover:bg-red-500/10 text-text-muted hover:text-red-400 transition-colors"
                        aria-label={`Remove extra reason ${idx + 1}`}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<Plus size={14} />}
                    onClick={() =>
                      setCountryForm((p) => ({
                        ...p,
                        whyBookNow: [...(p.whyBookNow || []), ""],
                      }))
                    }
                    id="add-country-why-btn"
                  >
                    Add reason for this country
                  </Button>
                </div>
              </div>
            </div>

            {/* What's included */}
            <div className="bg-surface-2 border border-border rounded-xl p-4 mb-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-text-primary flex items-center gap-2">
                  <ShieldCheck size={14} className="text-cyan" />
                  What&apos;s included
                </h4>
                <div className="flex items-center gap-3">
                  <DisplayToggle
                    active={countryForm.useGlobalIncludedItems}
                    onClick={() => setCountryForm(p => ({ ...p, useGlobalIncludedItems: !p.useGlobalIncludedItems }))}
                    labelOn="Merging global"
                    labelOff="Custom only"
                  />
                  <span className="text-[10px] text-text-muted">
                    {countryForm.useGlobalIncludedItems ? visibleGlobalCount(countryModalGlobalDest.includedItems, excludedInc) : 0} global +{" "}
                    {(countryForm.includedItems || []).filter((s) => String(s?.title ?? "").trim()).length} extra
                  </span>
                </div>
              </div>

              {countryForm.useGlobalIncludedItems && (
              <div className="mb-3">
                <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">Global (every country)</p>
                {countryModalGlobalDest.includedItems.length === 0 ? (
                  <p className="text-xs text-text-muted italic px-1">
                    No global items yet - add them in Settings → Destinations.
                  </p>
                ) : (
                  (() => {
                    const all = countryModalGlobalDest.includedItems || [];
                    const visible = all.filter((line) => !excludedInc.has(normDestKey(line?.title)));
                    const hidden = all.filter((line) => excludedInc.has(normDestKey(line?.title)));
                    return (
                      <>
                        {visible.length === 0 ? (
                          <p className="text-xs text-text-muted italic px-1">
                            All global bullets are hidden on this country. Restore any below.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {visible.map((item) => {
                              const key = normDestKey(item.title);
                              return (
                                <div
                                  key={`global-inc-${key}`}
                                  className="flex gap-3 items-start justify-between rounded-xl border border-border bg-background text-text-primary px-3 py-2.5"
                                >
                                  <div className="flex-1 min-w-0">
                                     <p className="text-sm font-semibold flex items-center gap-2">
                                       {item.icon && <i className={item.icon} />}
                                       {item.title}
                                     </p>
                                     <p className="text-xs text-text-secondary mt-0.5 line-clamp-1">{item.description}</p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => toggleExclude("excludeDestinationIncludedItems", key)}
                                    className="shrink-0 p-1.5 rounded-lg text-text-muted hover:text-red-400 hover:bg-red-500/10 transition-colors"
                                    aria-label={`Hide "${item.title}" on this country`}
                                    title="Hide on this country"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {hidden.length > 0 && (
                          <div className="mt-3 rounded-xl border border-dashed border-border bg-background/40 p-3">
                            <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">
                              Hidden on this country ({hidden.length})
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {hidden.map((item) => {
                                const key = normDestKey(item.title);
                                return (
                                  <button
                                    type="button"
                                    key={`hidden-inc-${key}`}
                                    onClick={() => toggleExclude("excludeDestinationIncludedItems", key)}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-[11px] text-text-muted hover:text-cyan hover:border-cyan/40 hover:bg-cyan/5 transition-colors max-w-full"
                                    title="Show on this country again"
                                    aria-label={`Show "${item.title}" on this country again`}
                                  >
                                    <Plus size={12} className="shrink-0" />
                                    <span className="truncate">{item.title}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()
                )}
              </div>
              )}

              <div>
                <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">Extras for this country</p>
                <div className="space-y-4">
                  {(countryForm.includedItems || []).map((item, idx) => (
                    <div key={`country-inc-${idx}`} className="rounded-xl border border-border bg-background p-3 space-y-3">
                       <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] uppercase tracking-wide font-semibold text-text-muted">Extra Item {idx + 1}</p>
                        <button
                          type="button"
                          onClick={() =>
                            setCountryForm((p) => ({
                              ...p,
                              includedItems: (p.includedItems || []).filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-text-muted hover:text-red-400 transition-colors"
                          aria-label={`Remove extra item ${idx + 1}`}
                          title="Remove this item"
                        >
                          <X size={14} />
                        </button>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          label="Title"
                          value={item.title}
                          onChange={(e) => {
                            const v = e.target.value;
                            setCountryForm((p) => {
                              const next = [...(p.includedItems || [])];
                              next[idx] = { ...next[idx], title: v };
                              return { ...p, includedItems: next };
                            });
                          }}
                          placeholder="e.g. Free Insurance"
                        />
                         <Select
                          label="Color"
                          value={item.color || 'blue'}
                          onChange={(e) => {
                            const v = e.target.value;
                            setCountryForm((p) => {
                              const next = [...(p.includedItems || [])];
                              next[idx] = { ...next[idx], color: v };
                              return { ...p, includedItems: next };
                            });
                          }}
                          options={[
                            { value: 'blue', label: 'Blue' },
                            { value: 'green', label: 'Green' },
                            { value: 'purple', label: 'Purple' },
                          ]}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          label="Icon Class (Remix Icon)"
                          value={item.icon}
                          onChange={(e) => {
                            const v = e.target.value;
                            setCountryForm((p) => {
                              const next = [...(p.includedItems || [])];
                              next[idx] = { ...next[idx], icon: v };
                              return { ...p, includedItems: next };
                            });
                          }}
                          placeholder="ri-shield-line"
                          list="remix-icon-suggestions"
                        />
                        <div className="flex items-end pb-1.5">
                          <IconPickerPreviewButton
                            icon={item.icon}
                            fallbackIcon={ShieldCheck}
                            className="min-w-0 w-10 h-10 rounded-lg bg-surface-2"
                            title={`Choose icon for ${item.title || "included item"}`}
                            onClick={() =>
                              openIconPicker({
                                type: "country-included-item",
                                index: idx,
                              })
                            }
                          />
                        </div>
                      </div>

                      <Textarea
                        label="Description"
                        rows={2}
                        value={item.description}
                        onChange={(e) => {
                          const v = e.target.value;
                          setCountryForm((p) => {
                            const next = [...(p.includedItems || [])];
                            next[idx] = { ...next[idx], description: v };
                            return { ...p, includedItems: next };
                          });
                        }}
                        placeholder="Explain what's included..."
                      />
                    </div>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<Plus size={14} />}
                    onClick={() =>
                      setCountryForm((p) => ({
                        ...p,
                        includedItems: [...(p.includedItems || []), { title: "", description: "", icon: "", color: "blue" }],
                      }))
                    }
                    id="add-country-inc-btn"
                  >
                    Add item for this country
                  </Button>
                </div>
              </div>
            </div>

            {/* FAQs */}
            <div className="bg-surface-2 border border-border rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-text-primary flex items-center gap-2">
                  <HelpCircle size={14} className="text-cyan" />
                  FAQs
                </h4>
                <div className="flex items-center gap-3">
                  <DisplayToggle
                    active={countryForm.useGlobalFaqs}
                    onClick={() => setCountryForm(p => ({ ...p, useGlobalFaqs: !p.useGlobalFaqs }))}
                    labelOn="Merging global"
                    labelOff="Custom only"
                  />
                  <span className="text-[10px] text-text-muted">
                    {countryForm.useGlobalFaqs ? visibleGlobalFaqCount(countryModalGlobalDest.faqs, excludedFaq) : 0} global +{" "}
                    {(countryForm.faqs || []).filter((f) => String(f?.question ?? "").trim() && String(f?.answer ?? "").trim()).length} extra
                  </span>
                </div>
              </div>

              {countryForm.useGlobalFaqs && (
              <div className="mb-3">
                <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">Global (every country)</p>
                {countryModalGlobalDest.faqs.length === 0 ? (
                  <p className="text-xs text-text-muted italic px-1">
                    No global FAQs yet - add them in Settings → Destinations.
                  </p>
                ) : (
                  (() => {
                    const all = countryModalGlobalDest.faqs || [];
                    const visible = all.filter((f) => !excludedFaq.has(normDestKey(f?.question)));
                    const hidden = all.filter((f) => excludedFaq.has(normDestKey(f?.question)));
                    return (
                      <>
                        {visible.length === 0 ? (
                          <p className="text-xs text-text-muted italic px-1">
                            All global FAQs are hidden on this country. Restore any below.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {visible.map((faq) => {
                              const key = normDestKey(faq.question);
                              return (
                                <div
                                  key={`global-faq-${key}`}
                                  className="rounded-xl border border-border bg-background text-text-primary px-3 py-2.5"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-sm font-medium flex-1 break-words">{faq.question}</p>
                                    <button
                                      type="button"
                                      onClick={() => toggleExclude("excludeDestinationFaqQuestions", key)}
                                      className="shrink-0 p-1.5 rounded-lg text-text-muted hover:text-red-400 hover:bg-red-500/10 transition-colors"
                                      aria-label={`Hide "${faq.question}" on this country`}
                                      title="Hide on this country"
                                    >
                                      <X size={14} />
                                    </button>
                                  </div>
                                  <p className="text-xs text-text-secondary mt-1 break-words">{faq.answer}</p>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {hidden.length > 0 && (
                          <div className="mt-3 rounded-xl border border-dashed border-border bg-background/40 p-3">
                            <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">
                              Hidden on this country ({hidden.length})
                            </p>
                            <div className="flex flex-col gap-2">
                              {hidden.map((faq) => {
                                const key = normDestKey(faq.question);
                                return (
                                  <button
                                    type="button"
                                    key={`hidden-faq-${key}`}
                                    onClick={() => toggleExclude("excludeDestinationFaqQuestions", key)}
                                    className="text-left rounded-xl border border-border bg-surface px-3 py-2 text-[11px] text-text-muted hover:text-cyan hover:border-cyan/40 hover:bg-cyan/5 transition-colors"
                                    title="Show on this country again"
                                    aria-label={`Show FAQ "${faq.question}" on this country again`}
                                  >
                                    <span className="inline-flex items-start gap-1.5">
                                      <Plus size={12} className="shrink-0 mt-0.5" />
                                      <span>
                                        <span className="font-medium text-text-secondary block truncate">{faq.question}</span>
                                        <span className="text-text-muted line-clamp-2 mt-0.5">{faq.answer}</span>
                                      </span>
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()
                )}
              </div>
              )}

              <div>
                <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">Extras for this country</p>
                <div className="space-y-4">
                  {(countryForm.faqs || []).map((faq, idx) => (
                    <div
                      key={`country-faq-${idx}`}
                      className="rounded-xl border border-border bg-background p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] uppercase tracking-wide font-semibold text-text-muted">Extra FAQ {idx + 1}</p>
                        <button
                          type="button"
                          onClick={() =>
                            setCountryForm((p) => ({
                              ...p,
                              faqs: (p.faqs || []).filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-text-muted hover:text-red-400 transition-colors"
                          aria-label={`Remove extra FAQ ${idx + 1}`}
                          title="Remove this FAQ"
                        >
                          <X size={14} />
                        </button>
                      </div>
                      <input
                        value={faq.question}
                        onChange={(e) => {
                          const v = e.target.value;
                          setCountryForm((p) => {
                            const next = [...(p.faqs || [])];
                            next[idx] = { ...next[idx], question: v };
                            return { ...p, faqs: next };
                          });
                        }}
                        placeholder="Question"
                        className="w-full bg-surface-2 border border-border text-text-primary text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan/20 focus:border-cyan placeholder-text-muted"
                        id={`country-faq-q-${idx}`}
                      />
                      <textarea
                        rows={3}
                        value={faq.answer}
                        onChange={(e) => {
                          const v = e.target.value;
                          setCountryForm((p) => {
                            const next = [...(p.faqs || [])];
                            next[idx] = { ...next[idx], answer: v };
                            return { ...p, faqs: next };
                          });
                        }}
                        placeholder="Answer"
                        className="w-full bg-surface-2 border border-border text-text-primary text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan/20 focus:border-cyan placeholder-text-muted resize-y"
                        id={`country-faq-a-${idx}`}
                      />
                    </div>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<Plus size={14} />}
                    onClick={() =>
                      setCountryForm((p) => ({
                        ...p,
                        faqs: [...(p.faqs || []), { question: "", answer: "" }],
                      }))
                    }
                    id="add-country-faq-btn"
                  >
                    Add FAQ for this country
                  </Button>
                </div>
              </div>
            </div>

            {/* How it works */}
            <div className="bg-surface-2 border border-border rounded-xl p-4 mt-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-text-primary flex items-center gap-2">
                  <ListChecks size={14} className="text-cyan" />
                  How it works
                </h4>
                <div className="flex items-center gap-3">
                  <DisplayToggle
                    active={countryForm.useGlobalHowItWorks}
                    onClick={() => setCountryForm(p => ({ ...p, useGlobalHowItWorks: !p.useGlobalHowItWorks }))}
                    labelOn="Merging global"
                    labelOff="Custom only"
                  />
                  <span className="text-[10px] text-text-muted">
                    {countryForm.useGlobalHowItWorks ? (countryModalGlobalDest.howItWorks || []).filter((s) => !(new Set(countryForm.excludeDestinationHowItWorksTitles || [])).has(normDestKey(s?.title))).length : 0} global +{" "}
                    {(countryForm.howItWorks || []).filter((s) => String(s?.title ?? "").trim() && String(s?.description ?? "").trim()).length} extra
                  </span>
                </div>
              </div>

              {countryForm.useGlobalHowItWorks && (
              <div className="mb-3">
                <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">Global (every country)</p>
                {(() => {
                  const excludedKeys = new Set(countryForm.excludeDestinationHowItWorksTitles || []);
                  const visibleSteps = (countryModalGlobalDest.howItWorks || []).filter(
                    (s) => !excludedKeys.has(normDestKey(s?.title))
                  );
                  const hiddenSteps = (countryModalGlobalDest.howItWorks || []).filter(
                    (s) => excludedKeys.has(normDestKey(s?.title))
                  );

                  if ((countryModalGlobalDest.howItWorks || []).length === 0) {
                    return (
                      <p className="text-xs text-text-muted italic px-1">
                        No global steps yet - add them in Settings → Destinations.
                      </p>
                    );
                  }

                  return (
                    <>
                      {visibleSteps.length === 0 ? (
                        <p className="text-xs text-text-muted italic px-1">
                          All global steps are hidden on this country. Restore any below.
                        </p>
                      ) : (
                        <ol className="space-y-2">
                          {visibleSteps.map((step, vIdx) => {
                            const key = normDestKey(step.title);
                            return (
                              <li
                                key={`global-how-${key}`}
                                className="flex items-start gap-3 rounded-xl border border-border bg-background text-text-primary px-3 py-2.5"
                              >
                                <span className="shrink-0 mt-0.5 w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center bg-cyan/10 text-cyan border border-cyan/30">
                                  {vIdx + 1}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium break-words">{step.title}</p>
                                  <p className="text-xs text-text-secondary mt-0.5 break-words">{step.description}</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => toggleExclude("excludeDestinationHowItWorksTitles", key)}
                                  className="shrink-0 p-1.5 rounded-lg text-text-muted hover:text-red-400 hover:bg-red-500/10 transition-colors"
                                  aria-label={`Hide "${step.title}" on this country`}
                                  title="Hide on this country"
                                >
                                  <X size={14} />
                                </button>
                              </li>
                            );
                          })}
                        </ol>
                      )}

                      {hiddenSteps.length > 0 && (
                        <div className="mt-3 rounded-xl border border-dashed border-border bg-background/40 p-3">
                          <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">
                            Hidden on this country ({hiddenSteps.length})
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {hiddenSteps.map((step) => {
                              const key = normDestKey(step.title);
                              return (
                                <button
                                  type="button"
                                  key={`hidden-how-${key}`}
                                  onClick={() => toggleExclude("excludeDestinationHowItWorksTitles", key)}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-[11px] text-text-muted hover:text-cyan hover:border-cyan/40 hover:bg-cyan/5 transition-colors"
                                  title="Show on this country again"
                                  aria-label={`Show "${step.title}" on this country again`}
                                >
                                  <Plus size={12} />
                                  <span className="truncate max-w-[200px]">{step.title}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
              )}

              <div>
                <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">Extras for this country</p>
                <div className="space-y-4">
                  {(countryForm.howItWorks || []).map((step, idx) => (
                    <div
                      key={`country-how-${idx}`}
                      className="rounded-xl border border-border bg-background p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] uppercase tracking-wide font-semibold text-text-muted">Extra step {idx + 1}</p>
                        <button
                          type="button"
                          onClick={() =>
                            setCountryForm((p) => ({
                              ...p,
                              howItWorks: (p.howItWorks || []).filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-text-muted hover:text-red-400 transition-colors"
                          aria-label={`Remove extra step ${idx + 1}`}
                          title="Remove this step"
                        >
                          <X size={14} />
                        </button>
                      </div>
                      <input
                        value={step.title}
                        onChange={(e) => {
                          const v = e.target.value;
                          setCountryForm((p) => {
                            const next = [...(p.howItWorks || [])];
                            next[idx] = { ...next[idx], title: v };
                            return { ...p, howItWorks: next };
                          });
                        }}
                        placeholder="Step title (e.g. Pickup at airport)"
                        className="w-full bg-surface-2 border border-border text-text-primary text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan/20 focus:border-cyan placeholder-text-muted"
                        id={`country-how-title-${idx}`}
                      />
                      <textarea
                        rows={2}
                        value={step.description}
                        onChange={(e) => {
                          const v = e.target.value;
                          setCountryForm((p) => {
                            const next = [...(p.howItWorks || [])];
                            next[idx] = { ...next[idx], description: v };
                            return { ...p, howItWorks: next };
                          });
                        }}
                        placeholder="Short instruction shown under the title"
                        className="w-full bg-surface-2 border border-border text-text-primary text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan/20 focus:border-cyan placeholder-text-muted resize-y"
                        id={`country-how-desc-${idx}`}
                      />
                    </div>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<Plus size={14} />}
                    onClick={() =>
                      setCountryForm((p) => ({
                        ...p,
                        howItWorks: [...(p.howItWorks || []), { title: "", description: "" }],
                      }))
                    }
                    id="add-country-how-btn"
                  >
                    Add step for this country
                  </Button>
                </div>
              </div>
            </div>

            {/* Visa Requirements */}
            <div className="bg-surface-2 border border-border rounded-xl p-4 mt-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-text-primary flex items-center gap-2">
                  <ScrollText size={14} className="text-cyan" />
                  Visa Requirements
                </h4>
                <div className="flex items-center gap-3">
                  <DisplayToggle
                    active={countryForm.useGlobalVisaRequirements}
                    onClick={() => setCountryForm(p => ({ ...p, useGlobalVisaRequirements: !p.useGlobalVisaRequirements }))}
                    labelOn="Merging global"
                    labelOff="Custom only"
                  />
                  <span className="text-[10px] text-text-muted">
                    {countryForm.useGlobalVisaRequirements ? visibleGlobalCount(countryModalGlobalDest.visaRequirements, excludedVisa) : 0} global +{" "}
                    {(countryForm.requirements || []).filter((s) => String(s ?? "").trim()).length} extra
                  </span>
                </div>
              </div>

              {countryForm.useGlobalVisaRequirements && (
              <div className="mb-3">
                <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">Global (every country)</p>
                {(countryModalGlobalDest.visaRequirements || []).length === 0 ? (
                  <p className="text-xs text-text-muted italic px-1">
                    No global requirements yet - add them in Settings → Destinations.
                  </p>
                ) : (
                  (() => {
                    const all = countryModalGlobalDest.visaRequirements || [];
                    const visible = all.filter((line) => !excludedVisa.has(normDestKey(line)));
                    const hidden = all.filter((line) => excludedVisa.has(normDestKey(line)));
                    return (
                      <>
                        {visible.length === 0 ? (
                          <p className="text-xs text-text-muted italic px-1">
                            All global requirements are hidden on this country. Restore any below.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {visible.map((line) => {
                              const key = normDestKey(line);
                              return (
                                <div
                                  key={`global-visa-${key}`}
                                  className="flex gap-2 items-center justify-between rounded-xl border border-border bg-background text-text-primary px-3 py-2 text-sm"
                                >
                                  <span className="flex-1 break-words">{line}</span>
                                  <button
                                    type="button"
                                    onClick={() => toggleExclude("excludeDestinationVisaRequirements", key)}
                                    className="shrink-0 p-1.5 rounded-lg text-text-muted hover:text-red-400 hover:bg-red-500/10 transition-colors"
                                    aria-label={`Hide "${line}" on this country`}
                                    title="Hide on this country"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {hidden.length > 0 && (
                          <div className="mt-3 rounded-xl border border-dashed border-border bg-background/40 p-3">
                            <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">
                              Hidden on this country ({hidden.length})
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {hidden.map((line) => {
                                const key = normDestKey(line);
                                return (
                                  <button
                                    type="button"
                                    key={`hidden-visa-${key}`}
                                    onClick={() => toggleExclude("excludeDestinationVisaRequirements", key)}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-[11px] text-text-muted hover:text-cyan hover:border-cyan/40 hover:bg-cyan/5 transition-colors max-w-full"
                                    title="Show on this country again"
                                    aria-label={`Show "${line}" on this country again`}
                                  >
                                    <Plus size={12} className="shrink-0" />
                                    <span className="truncate">{line}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()
                )}
              </div>
              )}

              <div>
                <p className="text-[11px] uppercase tracking-wide font-semibold text-text-muted mb-2">Extras for this country</p>
                <div className="space-y-2">
                  {(countryForm.requirements || []).map((line, idx) => (
                    <div key={`country-visa-${idx}`} className="flex gap-2 items-start">
                      <input
                        value={line}
                        onChange={(e) => updateRequirement(idx, e.target.value)}
                        placeholder={`Extra requirement ${idx + 1}`}
                        className="flex-1 bg-background border border-border text-text-primary text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan/20 focus:border-cyan placeholder-text-muted"
                        id={`country-visa-${idx}`}
                      />
                      <button
                        type="button"
                        onClick={() => removeRequirement(idx)}
                        className="p-2 rounded-xl hover:bg-red-500/10 text-text-muted hover:text-red-400 transition-colors"
                        aria-label={`Remove extra requirement ${idx + 1}`}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<Plus size={14} />}
                    onClick={addRequirement}
                    id="add-country-visa-btn"
                  >
                    Add requirement for this country
                  </Button>
                </div>
              </div>
            </div>
          </div>
            );
          })()}
          </div>{/* /RIGHT column */}
        </div>
      </Modal>
);

export default CountryEditModal;
