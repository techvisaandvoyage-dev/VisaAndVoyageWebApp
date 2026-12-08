import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  CheckCircle,
  Eye,
  FileText,
  HelpCircle,
  Info,
  ListChecks,
  Save,
  ShieldCheck,
  Type,
} from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import Input, { Textarea } from "../ui/Input";
import DestinationSectionEditor from "./DestinationSectionEditor";

const CARD_ORDER_META = {
  lengthOfStay: { label: "Length of Stay", tag: "Blue Card", example: "e.g. 30 Days" },
  validity: { label: "Validity", tag: "Green Card", example: "e.g. 15 Days" },
  entry: { label: "Entry", tag: "Purple Card", example: "e.g. Double Entry" },
};

const INFO_PREVIEW_LABELS = {
  lengthOfStay: { t: "Length of Stay", v: "30 Days" },
  validity: { t: "Validity", v: "15 Days" },
  entry: { t: "Entry", v: "Double Entry" },
};

const DEFAULT_CARD_ORDER = ["lengthOfStay", "validity", "entry"];

/**
 * Renders all 6 tabs of Body -> Cards -> Visa Information Page:
 * Info, How it works, Why book now?, Documents Required, What's Included, and FAQs.
 */
const VisaInformationPageSections = ({
  isControlSectionVisible,
  settingsForm,
  setSettingsForm,
  displayToggles,
  togglingDisplayKey,
  runToggleDisplay,
  savingSettingsKey,
  saveDestinationContentSection,
  saveSettingsPartial,
  buildDestinationWhyBookNowPayload,
  buildDestinationIncludedPayload,
  buildDestinationFaqsPayload,
  buildDestinationHowItWorksPayload,
  withCountryVisibilityMeta,
  activeCountryOptions,
  activeCountryIds,
  openIconPicker,
  onEditCountryDocuments,
  DisplayToggle,
  IconPickerPreviewButton,
}) => {
  const anyVisible =
    isControlSectionVisible("info-section") ||
    isControlSectionVisible("why-book-now") ||
    isControlSectionVisible("whats-included") ||
    isControlSectionVisible("how-it-works") ||
    isControlSectionVisible("faqs") ||
    isControlSectionVisible("documents");

  const cardOrder =
    Array.isArray(settingsForm.destinationVisaInfo?.cardOrder) &&
    settingsForm.destinationVisaInfo.cardOrder.length > 0
      ? settingsForm.destinationVisaInfo.cardOrder
      : DEFAULT_CARD_ORDER;

  const moveInfoCard = (idx, dir) => {
    const nextOrder = [...cardOrder];
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= nextOrder.length) return;
    const temp = nextOrder[idx];
    nextOrder[idx] = nextOrder[targetIdx];
    nextOrder[targetIdx] = temp;
    setSettingsForm((p) => ({
      ...p,
      destinationVisaInfo: {
        ...p.destinationVisaInfo,
        cardOrder: nextOrder,
      },
    }));
  };

  return (
    <div className={anyVisible ? "w-full min-w-0 max-w-none flex-1 xl:col-span-2 self-stretch" : "hidden"}>
      <div className="min-w-0 w-full space-y-6">
        {/* 1. WHY BOOK NOW */}
        <div className={isControlSectionVisible("why-book-now") ? "" : "hidden"}>
          <DestinationSectionEditor
            icon={BadgeCheck}
            title="Why book now?"
            subtitle="Manage comparison reasons and choose on which countries each reason is displayed."
            visibilityToggle={
              <DisplayToggle
                active={displayToggles.showWhyBookNow}
                busy={togglingDisplayKey === "showWhyBookNow"}
                onClick={() => runToggleDisplay("showWhyBookNow")}
                labelOn="Visible on Site"
                labelOff="Hidden on Site"
              />
            }
            saving={savingSettingsKey === "destination-content"}
            saveLabel="Save This Section"
            onSave={() =>
              saveDestinationContentSection({
                sectionKey: "why-book-now",
                validationLabel: "Each 'Why book now' item",
                payloadBuilder: buildDestinationWhyBookNowPayload,
                payloadKey: "destinationWhyBookNow",
                successMessage: "'Why book now' saved.",
              })
            }
            onAutoSave={(nextItems) =>
              saveDestinationContentSection({
                sectionKey: "why-book-now",
                validationLabel: "Each 'Why book now' item",
                payloadBuilder: buildDestinationWhyBookNowPayload,
                payloadKey: "destinationWhyBookNow",
                successMessage: "'Why book now' saved.",
                overrideItems: nextItems,
              })
            }
            renderHeaderFields={() => (
              <div className="rounded-2xl border border-cyan/25 bg-cyan/[0.04] p-4 space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan/15 text-cyan">
                    <Type size={14} />
                  </span>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                      Section Header &amp; Column Titles
                    </h4>
                    <p className="text-[11px] text-text-muted">
                      Heading and comparison labels shown on destination pages.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    label="Section Heading"
                    value={settingsForm.destinationSectionHeadings?.whyBookNowHeading ?? ""}
                    placeholder="Why book now"
                    onChange={(e) =>
                      setSettingsForm((p) => ({
                        ...p,
                        destinationSectionHeadings: {
                          ...(p.destinationSectionHeadings || {}),
                          whyBookNowHeading: e.target.value,
                        },
                      }))
                    }
                  />
                  <Input
                    label="Col 1 (Our Service)"
                    value={settingsForm.destinationSectionHeadings?.whyBookNowColWeProvides ?? ""}
                    placeholder="We Provides"
                    onChange={(e) =>
                      setSettingsForm((p) => ({
                        ...p,
                        destinationSectionHeadings: {
                          ...(p.destinationSectionHeadings || {}),
                          whyBookNowColWeProvides: e.target.value,
                        },
                      }))
                    }
                  />
                  <Input
                    label="Col 2 (Competitors)"
                    value={settingsForm.destinationSectionHeadings?.whyBookNowColOthers ?? ""}
                    placeholder="Others"
                    onChange={(e) =>
                      setSettingsForm((p) => ({
                        ...p,
                        destinationSectionHeadings: {
                          ...(p.destinationSectionHeadings || {}),
                          whyBookNowColOthers: e.target.value,
                        },
                      }))
                    }
                  />
                </div>
              </div>
            )}
            items={settingsForm.destinationWhyBookNow || []}
            onChangeItems={(nextItems) =>
              setSettingsForm((p) => ({ ...p, destinationWhyBookNow: nextItems }))
            }
            activeCountries={activeCountryOptions}
            createEmptyItem={() => withCountryVisibilityMeta({ text: "" }, activeCountryIds)}
            addLabel="Add Reason"
            listTitle="Comparison Reasons"
            itemBadgeLabel="Reason"
            itemTargetLabel="this reason"
            getItemTitle={(item) => item?.text}
            renderItemFields={(item, _idx, patchItem) => (
              <Input
                value={item?.text ?? ""}
                onChange={(e) => patchItem({ text: e.target.value })}
                placeholder="e.g. Fast document pre-check by visa specialists"
              />
            )}
            renderPreview={({ visibleItems }) => {
              const h = settingsForm.destinationSectionHeadings || {};
              return (
                <div
                  data-tone-preserve="true"
                  className="rounded-2xl border border-[#2D2B22]/10 p-4 space-y-3"
                  style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                >
                  <h4 className="text-sm font-extrabold text-center" style={{ color: "#2D2B22" }}>
                    {String(h.whyBookNowHeading || "").trim() || "Why book now"}
                  </h4>
                  <div
                    className="rounded-xl overflow-hidden border border-[#2D2B22]/10"
                    style={{ backgroundColor: "#E7D6BA" }}
                  >
                    <div className="grid grid-cols-12 px-3 py-2 text-[10px] font-bold uppercase tracking-wider border-b border-[#2D2B22]/10">
                      <span className="col-span-6" style={{ color: "#6E6A59" }}>Benefit</span>
                      <span className="col-span-3 text-center" style={{ color: "#607938" }}>
                        {String(h.whyBookNowColWeProvides || "").trim() || "We Provides"}
                      </span>
                      <span className="col-span-3 text-center" style={{ color: "#6E6A59" }}>
                        {String(h.whyBookNowColOthers || "").trim() || "Others"}
                      </span>
                    </div>
                    {visibleItems.length === 0 ? (
                      <p className="text-[11px] text-center py-4 opacity-70">
                        No reasons visible for this country yet.
                      </p>
                    ) : (
                      visibleItems.map((it, i) => (
                        <div
                          key={i}
                          className="grid grid-cols-12 items-center px-3 py-2 text-[11px] border-b last:border-b-0 border-[#2D2B22]/8"
                        >
                          <span className="col-span-6 font-medium pr-2">
                            {String(it?.text || "").trim() || "Untitled reason"}
                          </span>
                          <span className="col-span-3 text-center font-bold" style={{ color: "#607938" }}>
                            ✓
                          </span>
                          <span className="col-span-3 text-center opacity-45">✕</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            }}
          />
        </div>

        {/* 2. WHAT'S INCLUDED */}
        <div className={isControlSectionVisible("whats-included") ? "" : "hidden"}>
          <DestinationSectionEditor
            icon={CheckCircle}
            title="What's Included"
            subtitle="Manage feature cards shown in the What's Included section and pick which countries see each item."
            visibilityToggle={
              <DisplayToggle
                active={displayToggles.showWhatsIncluded}
                busy={togglingDisplayKey === "showWhatsIncluded"}
                onClick={() => runToggleDisplay("showWhatsIncluded")}
                labelOn="Visible on Site"
                labelOff="Hidden on Site"
              />
            }
            saving={savingSettingsKey === "destination-content"}
            saveLabel="Save This Section"
            onSave={() =>
              saveDestinationContentSection({
                sectionKey: "whats-included",
                validationLabel: "Each included item",
                payloadBuilder: buildDestinationIncludedPayload,
                payloadKey: "destinationIncludedItems",
                successMessage: "'What's included' saved.",
              })
            }
            onAutoSave={(nextItems) =>
              saveDestinationContentSection({
                sectionKey: "whats-included",
                validationLabel: "Each included item",
                payloadBuilder: buildDestinationIncludedPayload,
                payloadKey: "destinationIncludedItems",
                successMessage: "'What's included' saved.",
                overrideItems: nextItems,
              })
            }
            renderHeaderFields={() => (
              <div className="rounded-2xl border border-cyan/25 bg-cyan/[0.04] p-4 space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan/15 text-cyan">
                    <Type size={14} />
                  </span>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                      Section Header Text
                    </h4>
                    <p className="text-[11px] text-text-muted">
                      Main heading shown above the What&apos;s Included cards on destination pages.
                    </p>
                  </div>
                </div>
                <Input
                  label="Section Heading"
                  value={settingsForm.destinationSectionHeadings?.whatsIncludedHeading ?? ""}
                  placeholder="What's Included"
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      destinationSectionHeadings: {
                        ...(p.destinationSectionHeadings || {}),
                        whatsIncludedHeading: e.target.value,
                      },
                    }))
                  }
                />
              </div>
            )}
            items={settingsForm.destinationIncludedItems || []}
            onChangeItems={(nextItems) =>
              setSettingsForm((p) => ({ ...p, destinationIncludedItems: nextItems }))
            }
            activeCountries={activeCountryOptions}
            createEmptyItem={() =>
              withCountryVisibilityMeta(
                { title: "", description: "", icon: "", color: "blue" },
                activeCountryIds
              )
            }
            addLabel="Add Item"
            listTitle="Included Feature Items"
            itemBadgeLabel="Item"
            itemTargetLabel="this feature"
            getItemTitle={(item) => item?.title}
            getItemSubtitle={(item) => item?.description}
            renderItemFields={(item, idx, patchItem) => (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-8">
                    <Input
                      label="Title"
                      value={item?.title ?? ""}
                      onChange={(e) => patchItem({ title: e.target.value })}
                      placeholder="e.g. Dedicated visa specialist review"
                    />
                  </div>
                  <div className="md:col-span-4 flex items-end gap-2">
                    <div className="flex-1 min-w-0">
                      <Input
                        label="Icon"
                        value={item?.icon ?? ""}
                        onChange={(e) => patchItem({ icon: e.target.value })}
                        placeholder="ri-shield-check-line"
                        list="remix-icon-suggestions"
                      />
                    </div>
                    <IconPickerPreviewButton
                      icon={item?.icon}
                      fallbackIcon={ShieldCheck}
                      className="min-w-0 w-10 h-10 rounded-xl bg-surface shrink-0"
                      title={`Pick icon visually for ${item?.title || "item"}`}
                      onClick={() =>
                        openIconPicker({
                          type: "destination-included-item",
                          index: idx,
                        })
                      }
                    />
                  </div>
                </div>
                <Textarea
                  label="Description"
                  rows={2}
                  value={item?.description ?? ""}
                  onChange={(e) => patchItem({ description: e.target.value })}
                  placeholder="Explain what's included..."
                />
              </div>
            )}
            renderPreview={({ visibleItems }) => {
              const h = settingsForm.destinationSectionHeadings || {};
              return (
                <div
                  data-tone-preserve="true"
                  className="rounded-2xl border border-[#2D2B22]/10 p-4 space-y-3"
                  style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                >
                  <h4 className="text-sm font-extrabold" style={{ color: "#2D2B22" }}>
                    {String(h.whatsIncludedHeading || "").trim() || "What's Included"}
                  </h4>
                  {visibleItems.length === 0 ? (
                    <p className="text-[11px] text-center py-4 opacity-70">
                      No included items visible for this country yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {visibleItems.map((it, i) => (
                        <div
                          key={i}
                          className="rounded-xl p-2.5 border border-[#2D2B22]/10 space-y-1.5"
                          style={{ backgroundColor: "#E7D6BA" }}
                        >
                          <ShieldCheck size={15} style={{ color: "#607938" }} />
                          <p className="text-xs font-bold leading-snug" style={{ color: "#2D2B22" }}>
                            {String(it?.title || "").trim() || "Untitled feature"}
                          </p>
                          {String(it?.description || "").trim() && (
                            <p className="text-[10px] leading-relaxed line-clamp-3" style={{ color: "#6E6A59" }}>
                              {it.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            }}
          />
        </div>

        {/* 3. FAQS */}
        <div className={isControlSectionVisible("faqs") ? "" : "hidden"}>
          <DestinationSectionEditor
            icon={HelpCircle}
            title="FAQs"
            subtitle="Question and answer pairs shown on destination pages — customize visibility per country below each FAQ."
            visibilityToggle={
              <DisplayToggle
                active={displayToggles.showFaqs}
                busy={togglingDisplayKey === "showFaqs"}
                onClick={() => runToggleDisplay("showFaqs")}
                labelOn="Visible on Site"
                labelOff="Hidden on Site"
              />
            }
            saving={savingSettingsKey === "destination-content"}
            saveLabel="Save This Section"
            onSave={() =>
              saveDestinationContentSection({
                sectionKey: "faq",
                validationLabel: "Each FAQ",
                payloadBuilder: buildDestinationFaqsPayload,
                payloadKey: "destinationFaqs",
                successMessage: "FAQs saved.",
              })
            }
            onAutoSave={(nextItems) =>
              saveDestinationContentSection({
                sectionKey: "faq",
                validationLabel: "Each FAQ",
                payloadBuilder: buildDestinationFaqsPayload,
                payloadKey: "destinationFaqs",
                successMessage: "FAQs saved.",
                overrideItems: nextItems,
              })
            }
            renderHeaderFields={() => (
              <div className="rounded-2xl border border-cyan/25 bg-cyan/[0.04] p-4 space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan/15 text-cyan">
                    <Type size={14} />
                  </span>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                      Section Header Text
                    </h4>
                    <p className="text-[11px] text-text-muted">
                      Main heading shown above the FAQ accordion list on destination pages.
                    </p>
                  </div>
                </div>
                <Input
                  label="Section Heading"
                  value={settingsForm.destinationSectionHeadings?.faqsHeading ?? ""}
                  placeholder="Frequently Asked Questions"
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      destinationSectionHeadings: {
                        ...(p.destinationSectionHeadings || {}),
                        faqsHeading: e.target.value,
                      },
                    }))
                  }
                />
              </div>
            )}
            items={settingsForm.destinationFaqs || []}
            onChangeItems={(nextItems) =>
              setSettingsForm((p) => ({ ...p, destinationFaqs: nextItems }))
            }
            activeCountries={activeCountryOptions}
            createEmptyItem={() =>
              withCountryVisibilityMeta({ question: "", answer: "" }, activeCountryIds)
            }
            addLabel="Add FAQ"
            listTitle="FAQ Question & Answer Pairs"
            itemBadgeLabel="FAQ"
            itemTargetLabel="this FAQ"
            getItemTitle={(faq) => faq?.question}
            getItemSubtitle={(faq) => faq?.answer}
            renderItemFields={(faq, _idx, patchItem) => (
              <div className="space-y-3">
                <Input
                  label="Question"
                  value={faq?.question ?? ""}
                  onChange={(e) => patchItem({ question: e.target.value })}
                  placeholder="e.g. How long does visa processing take?"
                />
                <Textarea
                  label="Answer"
                  rows={2}
                  value={faq?.answer ?? ""}
                  onChange={(e) => patchItem({ answer: e.target.value })}
                  placeholder="Write a clear, helpful answer..."
                />
              </div>
            )}
            renderPreview={({ visibleItems }) => {
              const h = settingsForm.destinationSectionHeadings || {};
              return (
                <div
                  data-tone-preserve="true"
                  className="rounded-2xl border border-[#2D2B22]/10 p-4 space-y-3"
                  style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                >
                  <h4 className="text-sm font-extrabold text-center" style={{ color: "#2D2B22" }}>
                    {String(h.faqsHeading || "").trim() || "Frequently Asked Questions"}
                  </h4>
                  {visibleItems.length === 0 ? (
                    <p className="text-[11px] text-center py-4 opacity-70">
                      No FAQs visible for this country yet.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                      {visibleItems.map((faq, i) => (
                        <div
                          key={i}
                          className="rounded-xl p-2.5 border border-[#2D2B22]/10 space-y-1"
                          style={{ backgroundColor: "#E7D6BA" }}
                        >
                          <p className="text-xs font-bold" style={{ color: "#2D2B22" }}>
                            Q: {String(faq?.question || "").trim() || "Untitled question"}
                          </p>
                          <p className="text-[11px] leading-relaxed" style={{ color: "#6E6A59" }}>
                            {String(faq?.answer || "").trim() || "Answer preview..."}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            }}
          />
        </div>

        {/* 4. INFO TAB */}
        <div className={isControlSectionVisible("info-section") ? "" : "hidden"}>
          <Card className="w-full min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-6 border-b border-border">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl border border-border bg-surface-2 text-cyan grid place-items-center shrink-0">
                  <Info size={18} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-text-primary">
                    Visa Information (Header &amp; Card Order)
                  </h2>
                  <p className="text-xs text-text-muted mt-1 leading-relaxed">
                    Customize the header text and reorder the 3 summary cards (Length of Stay, Validity, Entry) shown at the top of every destination page.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="shrink-0"
                leftIcon={<Save size={14} />}
                loading={savingSettingsKey === "destination-content"}
                onClick={() => {
                  const payload = {
                    badgeText:
                      String(settingsForm.destinationVisaInfo?.badgeText || "").trim() ||
                      "100% Online Process",
                    title:
                      String(settingsForm.destinationVisaInfo?.title || "").trim() ||
                      "Visa Information",
                    subtitle:
                      String(settingsForm.destinationVisaInfo?.subtitle || "").trim() ||
                      "A 100% online visa application process that is simple, secure and hassle-free.",
                    cardOrder,
                  };
                  saveSettingsPartial(
                    "destination-content",
                    { destinationVisaInfo: payload },
                    "Visa Information saved."
                  );
                }}
              >
                Save Visa Information
              </Button>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-7 space-y-4 min-w-0">
                <div className="rounded-2xl border border-border bg-surface-2/40 p-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="Badge Text"
                      value={settingsForm.destinationVisaInfo?.badgeText ?? ""}
                      placeholder="100% Online Process"
                      onChange={(e) =>
                        setSettingsForm((p) => ({
                          ...p,
                          destinationVisaInfo: {
                            ...p.destinationVisaInfo,
                            badgeText: e.target.value,
                          },
                        }))
                      }
                    />
                    <Input
                      label="Title"
                      value={settingsForm.destinationVisaInfo?.title ?? ""}
                      placeholder="Visa Information"
                      onChange={(e) =>
                        setSettingsForm((p) => ({
                          ...p,
                          destinationVisaInfo: {
                            ...p.destinationVisaInfo,
                            title: e.target.value,
                          },
                        }))
                      }
                    />
                  </div>
                  <Textarea
                    label="Subtitle / Description"
                    rows={2}
                    placeholder="A 100% online visa application process that is simple, secure and hassle-free."
                    value={settingsForm.destinationVisaInfo?.subtitle ?? ""}
                    onChange={(e) =>
                      setSettingsForm((p) => ({
                        ...p,
                        destinationVisaInfo: {
                          ...p.destinationVisaInfo,
                          subtitle: e.target.value,
                        },
                      }))
                    }
                  />
                </div>

                <div className="rounded-2xl border border-border bg-surface-2/40 p-4 space-y-3">
                  <div>
                    <p className="text-sm font-semibold text-text-primary">3 Summary Cards Order</p>
                    <p className="text-xs text-text-muted mt-0.5">
                      Use the arrows to change the order (01, 02, 03) shown to customers.
                    </p>
                  </div>
                  <div className="space-y-2.5">
                    {cardOrder.map((cardId, idx) => {
                      const meta = CARD_ORDER_META[cardId] || { label: cardId, tag: "Card", example: "" };
                      return (
                        <div
                          key={cardId}
                          className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan/15 text-cyan text-xs font-bold">
                              {String(idx + 1).padStart(2, "0")}
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-text-primary">{meta.label}</p>
                              <p className="text-xs text-text-muted">
                                {meta.tag} · {meta.example}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveInfoCard(idx, -1)}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-2 text-text-secondary transition ${
                                idx === 0
                                  ? "opacity-30 cursor-not-allowed"
                                  : "hover:bg-cyan/10 hover:text-cyan hover:border-cyan/30 cursor-pointer"
                              }`}
                              title="Move Up"
                            >
                              <ArrowUp size={15} />
                            </button>
                            <button
                              type="button"
                              disabled={idx === cardOrder.length - 1}
                              onClick={() => moveInfoCard(idx, 1)}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-2 text-text-secondary transition ${
                                idx === cardOrder.length - 1
                                  ? "opacity-30 cursor-not-allowed"
                                  : "hover:bg-cyan/10 hover:text-cyan hover:border-cyan/30 cursor-pointer"
                              }`}
                              title="Move Down"
                            >
                              <ArrowDown size={15} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Live Preview */}
              <div className="xl:col-span-5 rounded-2xl border border-border bg-surface-2/40 p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-2.5">
                  <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                    <Eye size={15} className="text-cyan" />
                    Live Website Preview
                  </h3>
                  <span className="text-[11px] text-text-muted">Applies to all countries</span>
                </div>
                <div
                  data-tone-preserve="true"
                  className="rounded-2xl border border-[#2D2B22]/10 p-4 space-y-4"
                  style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                >
                  <div className="text-center space-y-1.5">
                    <span
                      className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                      style={{ backgroundColor: "#E4D3B7", color: "#607938" }}
                    >
                      {String(settingsForm.destinationVisaInfo?.badgeText || "").trim() ||
                        "100% Online Process"}
                    </span>
                    <h4 className="text-base font-extrabold" style={{ color: "#2D2B22" }}>
                      {String(settingsForm.destinationVisaInfo?.title || "").trim() ||
                        "Visa Information"}
                    </h4>
                    <p className="text-[11px] leading-relaxed" style={{ color: "#6E6A59" }}>
                      {String(settingsForm.destinationVisaInfo?.subtitle || "").trim() ||
                        "A 100% online visa application process that is simple, secure and hassle-free."}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {cardOrder.map((cardId, idx) => {
                      const item = INFO_PREVIEW_LABELS[cardId] || { t: cardId, v: "—" };
                      return (
                        <div
                          key={cardId}
                          className="rounded-xl p-2.5 border border-[#2D2B22]/10"
                          style={{ backgroundColor: "#E7D6BA" }}
                        >
                          <p className="text-[9px] font-bold" style={{ color: "#607938" }}>
                            {String(idx + 1).padStart(2, "0")}
                          </p>
                          <p className="text-[10px] font-medium mt-0.5 truncate" style={{ color: "#6E6A59" }}>
                            {item.t}
                          </p>
                          <p className="text-xs font-extrabold mt-0.5 truncate" style={{ color: "#2D2B22" }}>
                            {item.v}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* 5. HOW IT WORKS */}
        <div className={isControlSectionVisible("how-it-works") ? "" : "hidden"}>
          <DestinationSectionEditor
            icon={ListChecks}
            title="How it works"
            subtitle="Numbered step-by-step instructions shown on destination pages. Choose target countries or bulk assign below."
            visibilityToggle={
              <DisplayToggle
                active={displayToggles.showHowItWorks}
                busy={togglingDisplayKey === "showHowItWorks"}
                onClick={() => runToggleDisplay("showHowItWorks")}
                labelOn="Visible on Site"
                labelOff="Hidden on Site"
              />
            }
            saving={savingSettingsKey === "destination-content"}
            saveLabel="Save This Section"
            onSave={() =>
              saveDestinationContentSection({
                sectionKey: "how-it-works",
                validationLabel: "Each 'How it works' step",
                payloadBuilder: buildDestinationHowItWorksPayload,
                payloadKey: "destinationHowItWorks",
                successMessage: "'How it works' saved.",
              })
            }
            onAutoSave={(nextItems) =>
              saveDestinationContentSection({
                sectionKey: "how-it-works",
                validationLabel: "Each 'How it works' step",
                payloadBuilder: buildDestinationHowItWorksPayload,
                payloadKey: "destinationHowItWorks",
                successMessage: "'How it works' saved.",
                overrideItems: nextItems,
              })
            }
            renderHeaderFields={() => (
              <div className="rounded-2xl border border-cyan/25 bg-cyan/[0.04] p-4 space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan/15 text-cyan">
                    <Type size={14} />
                  </span>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                      Section Header Text
                    </h4>
                    <p className="text-[11px] text-text-muted">
                      Controls the main heading shown at the top of this section on destination pages.
                    </p>
                  </div>
                </div>
                <Input
                  label="Section Heading"
                  value={settingsForm.destinationSectionHeadings?.howItWorksHeading ?? ""}
                  placeholder="How it works"
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      destinationSectionHeadings: {
                        ...(p.destinationSectionHeadings || {}),
                        howItWorksHeading: e.target.value,
                      },
                    }))
                  }
                />
              </div>
            )}
            items={settingsForm.destinationHowItWorks || []}
            onChangeItems={(nextItems) =>
              setSettingsForm((p) => ({ ...p, destinationHowItWorks: nextItems }))
            }
            activeCountries={activeCountryOptions}
            createEmptyItem={() =>
              withCountryVisibilityMeta({ title: "", description: "" }, activeCountryIds)
            }
            addLabel="Add Step"
            listTitle="Step Items"
            itemBadgeLabel="Step"
            itemTargetLabel="this step"
            getItemTitle={(step) => step?.title}
            getItemSubtitle={(step) => step?.description}
            renderItemFields={(step, _idx, patchItem) => (
              <div className="space-y-3">
                <Input
                  label="Title"
                  value={step?.title ?? ""}
                  onChange={(e) => patchItem({ title: e.target.value })}
                  placeholder="e.g. Apply with VisaAndVoyage"
                />
                <Textarea
                  label="Description"
                  rows={2}
                  value={step?.description ?? ""}
                  onChange={(e) => patchItem({ description: e.target.value })}
                  placeholder="Short instruction shown under the title"
                />
              </div>
            )}
            renderPreview={({ visibleItems }) => {
              const h = settingsForm.destinationSectionHeadings || {};
              return (
                <div
                  data-tone-preserve="true"
                  className="rounded-2xl border border-[#2D2B22]/10 p-4 space-y-3"
                  style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                >
                  <h4 className="text-sm font-extrabold text-center" style={{ color: "#2D2B22" }}>
                    {String(h.howItWorksHeading || "").trim() || "How it works"}
                  </h4>
                  {visibleItems.length === 0 ? (
                    <p className="text-[11px] text-center py-4 opacity-70">
                      No steps visible for this country yet.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                      {visibleItems.map((step, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-2.5 rounded-xl p-2.5 border border-[#2D2B22]/10"
                          style={{ backgroundColor: "#E7D6BA" }}
                        >
                          <span
                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold"
                            style={{ backgroundColor: "#E4D3B7", color: "#607938" }}
                          >
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold" style={{ color: "#2D2B22" }}>
                              {String(step?.title || "").trim() || `Step ${i + 1}`}
                            </p>
                            {String(step?.description || "").trim() && (
                              <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "#6E6A59" }}>
                                {step.description}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            }}
          />
        </div>

        {/* 6. DOCUMENTS REQUIRED */}
        <div className={isControlSectionVisible("documents") ? "" : "hidden"}>
          <Card className="w-full min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-6 border-b border-border">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl border border-border bg-surface-2 text-cyan grid place-items-center shrink-0">
                  <FileText size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-bold text-text-primary">
                      Documents Required
                    </h2>
                    <DisplayToggle
                      active={displayToggles.showDestinationDocuments}
                      busy={togglingDisplayKey === "showDestinationDocuments"}
                      onClick={() => runToggleDisplay("showDestinationDocuments")}
                      labelOn="Visible on Site"
                      labelOff="Hidden on Site"
                    />
                  </div>
                  <p className="text-xs text-text-muted mt-1 leading-relaxed">
                    Customize the section heading shown above the document cards on destination pages.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="shrink-0"
                leftIcon={<Save size={14} />}
                loading={savingSettingsKey === "destination-content"}
                onClick={() =>
                  saveDestinationContentSection({
                    sectionKey: "documents",
                    successMessage: "Documents Required heading saved.",
                  })
                }
              >
                Save This Section
              </Button>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-7 space-y-5 min-w-0">
                <div className="rounded-2xl border border-cyan/25 bg-cyan/[0.04] p-5 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan/15 text-cyan">
                      <Type size={14} />
                    </span>
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                        Section Heading
                      </h4>
                      <p className="text-[11px] text-text-muted">
                        Main heading shown directly above the required documents count and grid.
                      </p>
                    </div>
                  </div>
                  <Input
                    label="Section Heading"
                    value={settingsForm.destinationSectionHeadings?.documentsHeading ?? ""}
                    placeholder="Documents Required"
                    onChange={(e) =>
                      setSettingsForm((p) => ({
                        ...p,
                        destinationSectionHeadings: {
                          ...(p.destinationSectionHeadings || {}),
                          documentsHeading: e.target.value,
                        },
                      }))
                    }
                  />
                </div>

                <div className="rounded-2xl border border-border bg-surface-2/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-text-primary">
                      Per-Country Document Checklists
                    </p>
                    <p className="text-xs text-text-muted mt-0.5">
                      Want to pick which documents are Required vs Optional for each country? Manage them directly inside Visa Details.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="shrink-0"
                    onClick={onEditCountryDocuments}
                  >
                    Edit Country Documents →
                  </Button>
                </div>
              </div>

              <div className="xl:col-span-5 rounded-2xl border border-border bg-surface-2/40 p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-2.5">
                  <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                    <Eye size={15} className="text-cyan" />
                    Live Website Preview
                  </h3>
                  <span className="text-[11px] text-text-muted">Applies to all countries</span>
                </div>
                <div
                  data-tone-preserve="true"
                  className="rounded-2xl border border-[#2D2B22]/10 p-4 space-y-3"
                  style={{ backgroundColor: "#EEDFC7", color: "#2D2B22" }}
                >
                  <div>
                    <h4 className="text-base font-extrabold" style={{ color: "#2D2B22" }}>
                      {String(settingsForm.destinationSectionHeadings?.documentsHeading || "").trim() ||
                        "Documents Required"}
                    </h4>
                    <p className="text-[11px] font-bold mt-1" style={{ color: "#607938" }}>
                      11 documents required
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { name: "Passport", desc: "Original valid passport." },
                      { name: "Passport Photo", desc: "Embassy spec photo." },
                    ].map((doc) => (
                      <div
                        key={doc.name}
                        className="rounded-xl p-2.5 border border-[#2D2B22]/10 space-y-0.5"
                        style={{ backgroundColor: "#E7D6BA" }}
                      >
                        <p className="text-xs font-bold truncate" style={{ color: "#2D2B22" }}>
                          {doc.name}
                        </p>
                        <p className="text-[10px] truncate" style={{ color: "#6E6A59" }}>
                          {doc.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default VisaInformationPageSections;
