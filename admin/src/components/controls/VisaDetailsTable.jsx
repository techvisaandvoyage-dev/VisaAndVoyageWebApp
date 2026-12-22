import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { api, useAuthStore } from "../../store/authStore";
import { hasAdminPermission } from "../../utils/adminPermissions";
import { useDataStore } from "../../store/dataStore";
import SectionAuditStrip from "../admin/SectionAuditStrip";
import { useUIStore } from "../../store/uiStore";
import Button from "../ui/Button";
import Card from "../ui/Card";
import Modal from "../ui/Modal";
import {
  Loader2,
  Save,
  Search,
  Edit3,
  ChevronDown,
  X,
  Check,
  Globe,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  AlertCircle,
} from "lucide-react";
import {
  VISA_TYPE_SUGGESTIONS,
  ENTRY_TYPE_SUGGESTIONS,
  VALIDITY_SUGGESTIONS,
  PROCESSING_DAYS_SUGGESTIONS,
  LENGTH_OF_STAY_SUGGESTIONS,
} from "../../constants/suggestions";
import { REMIX_ICON_SUGGESTIONS } from "../../constants/documentIcons";

const FIELD_SUGGESTIONS = {
  visaType: VISA_TYPE_SUGGESTIONS,
  entryType: ENTRY_TYPE_SUGGESTIONS,
  validity: VALIDITY_SUGGESTIONS,
  processingDays: PROCESSING_DAYS_SUGGESTIONS,
  lengthOfStay: LENGTH_OF_STAY_SUGGESTIONS,
};

const FIELD_LABELS = {
  visaType: "Default Visa Type",
  entryType: "Entry",
  validity: "Validity",
  processingDays: "Processing Days",
  lengthOfStay: "Length of Stay",
  requiredDocuments: "Required Documents",
  optionalDocuments: "Optional Documents",
};

const resolveEffectiveValue = (country, field, overrides, defConfig) => {
  const id = String(country._id || country.slug || country.id);
  const overrideDoc = overrides && overrides[id];
  const useGlobalKey = `useGlobal${field.charAt(0).toUpperCase() + field.slice(1)}`;

  if (overrideDoc && overrideDoc[useGlobalKey] === false) {
    return overrideDoc[field] || "";
  }
  return defConfig ? defConfig[field] || "" : "";
};

const isUsingGlobal = (country, field, overrides) => {
  const id = String(country._id || country.slug || country.id);
  const overrideDoc = overrides && overrides[id];
  if (!overrideDoc) return true;
  const useGlobalKey = `useGlobal${field.charAt(0).toUpperCase() + field.slice(1)}`;
  return overrideDoc[useGlobalKey] !== false;
};

const findCountry = (allCountries, id) =>
  allCountries.find(
    (c) =>
      String(c._id) === String(id) ||
      String(c.slug) === String(id) ||
      String(c.id) === String(id)
  );

const useFloatingMenuPosition = (open, setOpen, triggerRef, { minWidth = 220, maxHeight = 280, openDirection = "auto" } = {}) => {
  const [menuStyle, setMenuStyle] = useState(null);

  const computeStyle = useCallback(() => {
    if (!triggerRef.current) return null;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, minWidth), window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const shouldDropUp =
      openDirection === "up"
        ? true
        : openDirection === "down"
        ? false
        : spaceBelow < maxHeight && spaceAbove > spaceBelow;

    return shouldDropUp
      ? {
          position: "fixed",
          left,
          bottom: window.innerHeight - rect.top + 6,
          width,
          zIndex: 60,
        }
      : {
          position: "fixed",
          left,
          top: rect.bottom + 6,
          width,
          zIndex: 60,
        };
  }, [triggerRef, minWidth, maxHeight, openDirection]);

  useEffect(() => {
    if (!open) {
      setMenuStyle(null);
      return;
    }
    setMenuStyle(computeStyle());
    const handleKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    const handleReposition = () => {
      setMenuStyle(computeStyle());
    };
    window.addEventListener("keydown", handleKey);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, setOpen, computeStyle]);

  return menuStyle;
};

const ThemedSelect = ({
  value = "",
  options = [],
  onChange,
  placeholder = "Select value...",
  emptyOptionLabel = "",
  allowCustom = false,
  onAddToCatalog,
  editable = true,
  className = "",
  buttonClassName = "",
  minMenuWidth = 210,
  openDirection = "auto",
}) => {
  const [open, setOpen] = useState(false);
  const [filterText, setFilterText] = useState("");
  const [customMode, setCustomMode] = useState(false);
  const [customDraft, setCustomDraft] = useState("");
  const triggerRef = useRef(null);
  const menuStyle = useFloatingMenuPosition(open, setOpen, triggerRef, {
    minWidth: minMenuWidth,
    maxHeight: 280,
    openDirection,
  });

  const inSuggestions = options.includes(value);
  const filteredOptions = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => String(opt).toLowerCase().includes(q));
  }, [options, filterText]);

  const handleOpen = () => {
    if (!editable) return;
    setFilterText("");
    setCustomMode(false);
    setCustomDraft("");
    setOpen((prev) => !prev);
  };

  const commitCustom = () => {
    const trimmed = customDraft.trim();
    if (!trimmed) return;
    onAddToCatalog?.(trimmed);
    onChange?.(trimmed);
    setCustomMode(false);
    setCustomDraft("");
    setOpen(false);
  };

  return (
    <div ref={triggerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={handleOpen}
        disabled={!editable}
        className={`w-full flex items-center justify-between gap-1.5 rounded-xl border bg-surface px-2.5 py-1.5 text-xs text-left min-h-[34px] transition-colors group ${
          !editable
            ? "border-border/50 opacity-60 cursor-not-allowed"
            : open
            ? "border-cyan ring-2 ring-cyan/20 cursor-pointer"
            : "border-border hover:border-cyan/60 cursor-pointer"
        } ${buttonClassName}`}
      >
        <span
          className={`flex-1 truncate ${
            !value
              ? "text-text-muted italic"
              : inSuggestions
              ? "text-text-primary font-medium"
              : "text-cyan font-semibold"
          }`}
        >
          {value || placeholder}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {!inSuggestions && value && (
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan/15 text-cyan font-semibold">
              custom
            </span>
          )}
          {editable && (
            <ChevronDown
              size={13}
              className={`text-text-muted transition-transform ${
                open ? "rotate-180 text-cyan" : "group-hover:text-cyan"
              }`}
            />
          )}
        </span>
      </button>

      {open && menuStyle && (
        <>
          <div className="fixed inset-0 z-50" onClick={() => setOpen(false)} />
          <div
            style={menuStyle}
            role="listbox"
            className="rounded-2xl border border-border bg-surface shadow-2xl p-2"
          >
            {options.length >= 6 && (
              <div className="relative mb-2">
                <Search
                  size={13}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted"
                />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Search options..."
                  autoFocus
                  className="w-full rounded-lg border border-border bg-surface-2 pl-8 pr-7 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-cyan/60"
                />
                {filterText && (
                  <button
                    type="button"
                    onClick={() => setFilterText("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            )}

            <div className="max-h-52 overflow-y-auto space-y-0.5 pr-0.5">
              {emptyOptionLabel && (
                <button
                  type="button"
                  role="option"
                  aria-selected={!value}
                  onClick={() => {
                    onChange?.("");
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                    !value
                      ? "bg-cyan/15 text-cyan font-semibold"
                      : "text-text-muted hover:bg-surface-2 hover:text-text-primary"
                  }`}
                >
                  <span className="truncate">{emptyOptionLabel}</span>
                  {!value && <Check size={13} className="shrink-0 text-cyan" />}
                </button>
              )}

              {filteredOptions.length === 0 ? (
                <p className="text-xs text-text-muted text-center py-3">
                  No matching options
                </p>
              ) : (
                filteredOptions.map((opt) => {
                  const selected = value === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onChange?.(opt);
                        setOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                        selected
                          ? "bg-cyan/15 text-cyan font-semibold"
                          : "text-text-primary hover:bg-surface-2"
                      }`}
                    >
                      <span className="truncate">{opt}</span>
                      {selected && <Check size={13} className="shrink-0 text-cyan" />}
                    </button>
                  );
                })
              )}
            </div>

            {allowCustom && (
              <div className="border-t border-border mt-2 pt-2">
                {customMode ? (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={customDraft}
                      onChange={(e) => setCustomDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commitCustom();
                        } else if (e.key === "Escape") {
                          setCustomMode(false);
                          setCustomDraft("");
                        }
                      }}
                      placeholder="Type custom value..."
                      autoFocus
                      className="flex-1 min-w-0 rounded-lg border border-cyan/60 bg-surface-2 px-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-cyan/20"
                    />
                    <button
                      type="button"
                      onClick={commitCustom}
                      disabled={!customDraft.trim()}
                      className="shrink-0 px-2.5 py-1.5 rounded-lg bg-cyan text-white text-xs font-semibold hover:bg-cyan/90 disabled:opacity-50 cursor-pointer"
                    >
                      <Check size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomMode(true);
                      setCustomDraft("");
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-cyan/10 text-xs text-cyan font-semibold hover:bg-cyan/15 transition-colors cursor-pointer"
                  >
                    <Plus size={13} />
                    Add custom value
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

const DocMultiSelect = ({
  selectedKeys = [],
  catalog = [],
  onChange,
  placeholder = "Select documents",
  onAddDocument,
  onEditDocument,
  disabled = false,
  openDirection = "auto",
}) => {
  const [open, setOpen] = useState(false);
  const [docSearch, setDocSearch] = useState("");
  const triggerRef = useRef(null);
  const menuStyle = useFloatingMenuPosition(open, setOpen, triggerRef, {
    minWidth: 280,
    maxHeight: 320,
    openDirection,
  });

  const handleToggleOpen = () => {
    if (disabled) return;
    setDocSearch("");
    setOpen((prev) => !prev);
  };

  const toggle = (key) => {
    if (disabled) return;
    const next = selectedKeys.includes(key)
      ? selectedKeys.filter((k) => k !== key)
      : [...selectedKeys, key];
    onChange(next);
  };

  const filteredCatalog = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter((doc) => {
      const label = String(doc.label || doc.key || doc).toLowerCase();
      return label.includes(q);
    });
  }, [catalog, docSearch]);

  return (
    <div ref={triggerRef} className="relative">
      <button
        type="button"
        onClick={handleToggleOpen}
        disabled={disabled}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs text-left min-h-[34px] transition-colors ${
          disabled
            ? "opacity-55 cursor-not-allowed"
            : open
            ? "border-cyan ring-2 ring-cyan/20 cursor-pointer"
            : "hover:border-cyan/50 cursor-pointer"
        }`}
      >
        <span
          className={`flex-1 truncate font-medium ${
            selectedKeys.length === 0 ? "text-text-muted" : "text-text-primary"
          }`}
        >
          {selectedKeys.length === 0 ? placeholder : `${selectedKeys.length} selected`}
        </span>
        <ChevronDown
          size={13}
          className={`shrink-0 text-text-muted transition-transform ${
            open ? "rotate-180 text-cyan" : ""
          }`}
        />
      </button>

      {open && menuStyle && (
        <>
          <div className="fixed inset-0 z-50" onClick={() => setOpen(false)} />
          <div
            style={menuStyle}
            className="rounded-2xl border border-border bg-surface shadow-2xl p-2.5"
          >
            <div className="relative mb-2">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                type="text"
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                placeholder="Search document..."
                autoFocus
                className="w-full rounded-lg border border-border bg-surface-2 pl-8 pr-7 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-cyan/60"
              />
              {docSearch && (
                <button
                  type="button"
                  onClick={() => setDocSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="max-h-56 overflow-y-auto space-y-0.5 pr-0.5">
              {filteredCatalog.length === 0 ? (
                <p className="text-xs text-text-muted text-center py-4">
                  {docSearch ? "No matching documents." : "No documents in catalog"}
                </p>
              ) : (
                filteredCatalog.map((doc) => {
                  const key = doc.key || doc;
                  const label = doc.label || doc;
                  const checked = selectedKeys.includes(key);
                  return (
                    <div
                      key={key}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs transition-colors group ${
                        checked
                          ? "bg-cyan/10 text-text-primary font-medium"
                          : "text-text-primary hover:bg-surface-2"
                      }`}
                    >
                      <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggle(key)}
                          className="h-3.5 w-3.5 rounded border-border accent-cyan shrink-0"
                        />
                        <span className="truncate">{label}</span>
                      </label>
                      {onEditDocument && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditDocument(doc);
                            setOpen(false);
                          }}
                          className="shrink-0 p-1 rounded text-text-muted opacity-0 group-hover:opacity-100 hover:text-cyan hover:bg-cyan/10 transition-all"
                          title={`Edit ${label}`}
                        >
                          <Edit3 size={12} />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {onAddDocument && (
              <div className="border-t border-border mt-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onAddDocument();
                    setOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-cyan/10 text-xs text-cyan font-semibold hover:bg-cyan/15 transition-colors cursor-pointer"
                >
                  <Plus size={13} />
                  Add New Document
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

const DocumentEditModal = ({ isOpen, onClose, editDoc, onDocumentAdded }) => {
  const { showToast } = useUIStore();
  const isEditing = !!editDoc;
  const [label, setLabel] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editDoc) {
      setLabel(editDoc.label || "");
      setDescription(editDoc.description || "");
      setIcon(editDoc.icon || "");
    } else {
      setLabel("");
      setDescription("");
      setIcon("");
    }
  }, [editDoc]);

  const handleSave = async () => {
    const trimmed = label.trim();
    if (!trimmed) {
      showToast("Document name is required.", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        action: isEditing ? "save" : "add",
        label: trimmed,
        description: description.trim(),
        icon: icon.trim(),
      };
      if (isEditing) payload.key = editDoc.key;
      const { data } = await api.post("/admin/control/custom-documents", payload);
      if (data?.success) {
        showToast(
          isEditing ? `"${trimmed}" updated` : `"${trimmed}" added to catalog`,
          "success"
        );
        onDocumentAdded?.(data.documentCatalog || []);
        onClose();
      } else {
        showToast(data?.message || "Operation failed.", "error");
      }
    } catch (err) {
      showToast(err?.response?.data?.message || "Operation failed.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? "Edit Document" : "Add New Document"}
      size="md"
    >
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-text-primary mb-1.5">
            Document Name *
          </label>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Vaccination Certificate"
            className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-cyan/20"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-text-primary mb-1.5">
            Icon
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              placeholder="ri-file-list-3-line"
              className="flex-1 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-cyan/20"
            />
            {icon && (
              <span className="flex items-center justify-center w-10 h-10 rounded-xl border border-border bg-surface-2 text-lg text-cyan">
                <i className={icon} />
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {REMIX_ICON_SUGGESTIONS.map((remix) => (
              <button
                key={remix}
                type="button"
                onClick={() => setIcon(remix)}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs border transition-colors cursor-pointer ${
                  icon === remix
                    ? "border-cyan bg-cyan/15 text-cyan"
                    : "border-border text-text-muted hover:border-cyan/40"
                }`}
              >
                <i className={remix} />
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-text-primary mb-1.5">
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief description of this document..."
            rows={3}
            className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-cyan/20 resize-none"
          />
        </div>
      </div>
      <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-border">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={handleSave} loading={saving} disabled={saving || !label.trim()}>
          {isEditing ? "Save Changes" : "Add to Catalog"}
        </Button>
      </div>
    </Modal>
  );
};

const InlineSelect = ({
  value,
  suggestions,
  onChange,
  allowCustom = false,
  onAddToCatalog,
  editable = true,
}) => (
  <ThemedSelect
    value={value}
    options={suggestions}
    onChange={onChange}
    placeholder="Not set"
    allowCustom={allowCustom}
    onAddToCatalog={onAddToCatalog}
    editable={editable}
    buttonClassName="border-border/70 bg-surface-2/45 hover:bg-surface-2"
  />
);

const modalSuggestions = (field, existing) => {
  const base = FIELD_SUGGESTIONS[field] || [];
  const fromData = existing[field] || [];
  return [...new Set([...base, ...fromData])];
};

const VisaTypeMultiSelect = ({
  selectedNames = [],
  visaTypes = [],
  onSelect,
  onAddVisaType,
  disabled = false,
  openDirection = "auto",
}) => {
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const triggerRef = useRef(null);
  const menuStyle = useFloatingMenuPosition(open, setOpen, triggerRef, {
    minWidth: 280,
    maxHeight: 280,
    openDirection,
  });

  const handleToggleOpen = () => {
    if (disabled) return;
    setOpen((prev) => !prev);
  };

  const toggle = (name) => {
    if (disabled) return;
    const next = selectedNames.includes(name)
      ? selectedNames.filter((n) => n !== name)
      : [...selectedNames, name];
    onSelect(next);
  };

  const handleAdd = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setAdding(true);
    await onAddVisaType(trimmed, () => {
      toggle(trimmed);
      setNewName("");
    });
    setAdding(false);
  };

  const activeVisaTypes = visaTypes.filter((vt) => vt.active);

  return (
    <div ref={triggerRef} className="relative min-w-[140px]">
      <button
        type="button"
        onClick={handleToggleOpen}
        disabled={disabled}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs text-left min-h-[34px] transition-colors ${
          disabled
            ? "opacity-55 cursor-not-allowed"
            : open
            ? "border-cyan ring-2 ring-cyan/20 cursor-pointer"
            : "hover:border-cyan/50 cursor-pointer"
        }`}
      >
        <span
          className={`flex-1 truncate font-medium ${
            selectedNames.length === 0 ? "text-text-muted" : "text-text-primary"
          }`}
        >
          {selectedNames.length === 0 ? "Select types" : `${selectedNames.length} selected`}
        </span>
        <ChevronDown
          size={13}
          className={`shrink-0 text-text-muted transition-transform ${
            open ? "rotate-180 text-cyan" : ""
          }`}
        />
      </button>
      {open && menuStyle && (
        <>
          <div className="fixed inset-0 z-50" onClick={() => setOpen(false)} />
          <div
            style={menuStyle}
            className="rounded-2xl border border-border bg-surface shadow-2xl p-2.5"
          >
            <div className="max-h-52 overflow-y-auto space-y-0.5 pr-0.5">
              {activeVisaTypes.length === 0 ? (
                <p className="text-xs text-text-muted p-2 text-center">
                  No visa types available.
                </p>
              ) : (
                activeVisaTypes.map((vt) => {
                  const checked = selectedNames.includes(vt.name);
                  return (
                    <label
                      key={vt._id}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                        checked
                          ? "bg-cyan/10 text-text-primary font-medium"
                          : "text-text-primary hover:bg-surface-2"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(vt.name)}
                        className="h-3.5 w-3.5 rounded border-border accent-cyan"
                      />
                      <span className="truncate">{vt.name}</span>
                    </label>
                  );
                })
              )}
            </div>
            <div className="border-t border-border mt-2 pt-2">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAdd();
                    }
                  }}
                  placeholder="Add new visa type..."
                  className="flex-1 min-w-0 rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-cyan/60"
                />
                <button
                  type="button"
                  onClick={handleAdd}
                  disabled={adding || !newName.trim()}
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-cyan text-white text-xs font-semibold hover:bg-cyan/90 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {adding ? <Loader2 size={12} className="animate-spin" /> : "Add"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

const CountryEditModal = ({
  country,
  catalog,
  visaConfigDefault,
  visaTypes = [],
  allCountryValues = {},
  onClose,
  onSave,
  onAddVisaType,
}) => {
  const [form, setForm] = useState({ ...country });

  const selectedVisaTypeNames = useMemo(() => {
    if (Array.isArray(form.customVisaTypes)) {
      return form.customVisaTypes.filter((vt) => vt.active !== false).map((vt) => vt.name);
    }
    return [];
  }, [form.customVisaTypes]);

  const setField = (field, value) => {
    const useGlobalKey = `useGlobal${field.charAt(0).toUpperCase() + field.slice(1)}`;
    const globalVal = visaConfigDefault[field];
    setForm((prev) => ({
      ...prev,
      [field]: value,
      [useGlobalKey]: value === globalVal,
    }));
  };

  const setSelectedVisaTypes = (names) => {
    setForm((prev) => ({
      ...prev,
      customVisaTypes: names.map((name) => ({ id: name, name, active: true })),
      useCustomVisaTypes: names.length > 0,
    }));
  };

  const handleSave = () => {
    onSave(form);
    onClose();
  };

  if (!country) return null;

  const fields = ["visaType", "entryType", "validity", "processingDays", "lengthOfStay"];

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Edit Visa Details — ${country.name || country.slug}`}
      size="lg"
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-surface-2/60 px-3.5 py-2.5 text-xs text-text-secondary">
          Pick from standard options or type your own custom value on the right. Leaving a field at the global default keeps it synced with global settings.
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {fields.map((f) => {
            const suggestions =
              f === "visaType"
                ? [
                    ...new Set([
                      ...(visaTypes || []).filter((vt) => vt.active).map((vt) => vt.name),
                      ...modalSuggestions(f, allCountryValues),
                    ]),
                  ]
                : modalSuggestions(f, allCountryValues);
            const usingGlobal = form[`useGlobal${f.charAt(0).toUpperCase() + f.slice(1)}`] !== false;
            return (
              <div key={f} className="rounded-xl border border-border bg-surface-2/35 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-text-primary">
                    {FIELD_LABELS[f]}
                  </label>
                  <span
                    className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                      usingGlobal
                        ? "bg-surface-2 text-text-muted border border-border"
                        : "bg-cyan/15 text-cyan"
                    }`}
                  >
                    {usingGlobal ? "Global default" : "Custom"}
                  </span>
                </div>
                <ThemedSelect
                  value={form[f] || ""}
                  options={suggestions}
                  onChange={(val) => setField(f, val)}
                  placeholder="Select..."
                  allowCustom
                />
                {usingGlobal && (
                  <p className="text-[10px] text-text-muted">
                    Default: <span className="text-cyan font-medium">{visaConfigDefault[f] || "Not set"}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-border bg-surface-2/35 p-3.5 space-y-2">
          <label className="block text-xs font-semibold text-text-primary">
            Available Visa Types (shown in country visa selector)
          </label>
          <VisaTypeMultiSelect
            selectedNames={selectedVisaTypeNames}
            visaTypes={visaTypes}
            onSelect={setSelectedVisaTypes}
            onAddVisaType={onAddVisaType}
            openDirection="up"
          />
          {selectedVisaTypeNames.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {selectedVisaTypeNames.map((name) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan/10 text-[11px] font-medium text-cyan"
                >
                  {name}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-text-muted">
              Uses global visa types. Pick specific types above to customize this country.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border bg-surface-2/35 p-3.5 space-y-2">
            <label className="block text-xs font-semibold text-text-primary">
              Required Documents ({(form.requiredDocuments || []).length})
            </label>
            <DocMultiSelect
              selectedKeys={form.requiredDocuments || []}
              catalog={catalog}
              onChange={(keys) =>
                setForm((prev) => ({
                  ...prev,
                  requiredDocuments: keys,
                  useGlobalRequiredDocuments: false,
                }))
              }
              placeholder="Select required documents"
              openDirection="up"
            />
          </div>

          <div className="rounded-xl border border-border bg-surface-2/35 p-3.5 space-y-2">
            <label className="block text-xs font-semibold text-text-primary">
              Optional Documents ({(form.optionalDocuments || []).length})
            </label>
            <DocMultiSelect
              selectedKeys={form.optionalDocuments || []}
              catalog={catalog}
              onChange={(keys) =>
                setForm((prev) => ({
                  ...prev,
                  optionalDocuments: keys,
                  useGlobalOptionalDocuments: false,
                }))
              }
              placeholder="Select optional documents"
              openDirection="up"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-border">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={handleSave} leftIcon={<Save size={14} />}>
          Save Country Details
        </Button>
      </div>
    </Modal>
  );
};

const renderCompactTags = (items = [], getLabel, tone = "cyan") => {
  if (!items.length) return null;
  const visible = items.slice(0, 2);
  const remaining = items.length - visible.length;
  const toneClass =
    tone === "amber"
      ? "bg-amber-500/15 text-amber-500 border-amber-500/20"
      : tone === "purple"
      ? "bg-violet-500/15 text-violet-400 border-violet-500/20"
      : "bg-cyan/12 text-cyan border-cyan/20";

  return (
    <div className="flex flex-wrap gap-1 mt-1.5">
      {visible.map((item) => (
        <span
          key={item}
          className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-medium truncate max-w-[140px] ${toneClass}`}
          title={getLabel(item)}
        >
          {getLabel(item)}
        </span>
      ))}
      {remaining > 0 && (
        <span
          className="inline-flex items-center px-1.5 py-0.5 rounded-md border border-border bg-surface-2 text-[10px] font-semibold text-text-secondary"
          title={items.slice(2).map(getLabel).join(", ")}
        >
          +{remaining} more
        </span>
      )}
    </div>
  );
};

const VisaDetailsTable = () => {
  const { showToast } = useUIStore();
  const currentAdminUser = useAuthStore((state) => state.user);
  const canManageCountries = hasAdminPermission(currentAdminUser, "countries.manage");
  const canEditVisaInfo = hasAdminPermission(currentAdminUser, "visa_info.edit");
  const canEditCountryTable = canManageCountries || canEditVisaInfo;
  const { countries, fetchCountries, patchCountryLocal, patchAllCountriesLocal } = useDataStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showActiveOnly, setShowActiveOnly] = useState(true);
  const [showFiltersRow, setShowFiltersRow] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [globalDefaults, setGlobalDefaults] = useState({});
  const [visaConfigDefault, setVisaConfigDefault] = useState({});
  const [visaConfigOverrides, setVisaConfigOverrides] = useState({});
  const [visaTypes, setVisaTypes] = useState([]);
  const [documentCatalog, setDocumentCatalog] = useState([]);
  const [dirtyRows, setDirtyRows] = useState({});
  const [editingCountry, setEditingCountry] = useState(null);
  const [bulkValues, setBulkValues] = useState({});
  const [dynamicSuggestions, setDynamicSuggestions] = useState({});
  const [showAddDocumentModal, setShowAddDocumentModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [batchActivating, setBatchActivating] = useState(false);
  const [confirmBatchAction, setConfirmBatchAction] = useState(null);
  const [pendingToggleIds, setPendingToggleIds] = useState(() => new Set());
  const [columnFilters, setColumnFilters] = useState({
    visaType: "",
    customVisaTypes: "",
    validity: "",
    processingDays: "",
    lengthOfStay: "",
    entryType: "",
    requiredDocuments: "",
    optionalDocuments: "",
  });

  const activeCountries = useMemo(
    () => (Array.isArray(countries) ? countries : []).filter((c) => c?.isActive !== false),
    [countries]
  );

  const hasActiveColumnFilters = useMemo(
    () => Object.values(columnFilters).some((v) => String(v || "").trim().length > 0),
    [columnFilters]
  );

  const displayCountries = useMemo(() => {
    let list = showActiveOnly ? activeCountries : Array.isArray(countries) ? countries : [];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (c) =>
          String(c.name || "").toLowerCase().includes(q) ||
          String(c.slug || "").toLowerCase().includes(q)
      );
    }

    Object.entries(columnFilters).forEach(([col, filterValue]) => {
      if (!filterValue) return;
      const q = filterValue.toLowerCase();
      list = list.filter((c) => {
        const id = String(c._id || c.slug || c.id);
        const draft = dirtyRows[id] || {};

        if (col === "customVisaTypes") {
          const names =
            "customVisaTypes" in draft
              ? draft.customVisaTypes || []
              : Array.isArray(c.customVisaTypes)
              ? c.customVisaTypes.filter((vt) => vt.active !== false).map((vt) => vt.name)
              : [];
          return names.some((n) => String(n).toLowerCase().includes(q));
        }

        if (col === "requiredDocuments" || col === "optionalDocuments") {
          const docs = col in draft ? draft[col] : c[col] || [];
          return docs.some((d) => String(d).toLowerCase().includes(q));
        }

        const effective =
          col in draft
            ? draft[col]
            : resolveEffectiveValue(c, col, visaConfigOverrides, visaConfigDefault);
        return String(effective || "").toLowerCase().includes(q);
      });
    });

    return list;
  }, [
    countries,
    activeCountries,
    showActiveOnly,
    searchQuery,
    columnFilters,
    dirtyRows,
    visaConfigOverrides,
    visaConfigDefault,
  ]);

  const allIds = useMemo(
    () => displayCountries.map((c) => String(c._id || c.slug || c.id)),
    [displayCountries]
  );
  const allSelected = selectedIds.length === displayCountries.length && displayCountries.length > 0;
  const dirtyCount = Object.keys(dirtyRows).length;
  const hasDirty = dirtyCount > 0;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      await fetchCountries();
      const [visaRes, defaultsRes, visaTypesRes] = await Promise.all([
        api.get("/admin/visa"),
        api.get("/admin/control/country-defaults"),
        api.get("/visa-types"),
      ]);
      if (visaRes.data?.success) {
        setVisaConfigDefault(visaRes.data.default || {});
        const map = {};
        (visaRes.data.overrides || []).forEach((o) => {
          map[o.countryId] = o;
        });
        setVisaConfigOverrides(map);
      }
      if (defaultsRes.data?.success) {
        setGlobalDefaults(defaultsRes.data.defaults || {});
        if (defaultsRes.data.documentCatalog) {
          setDocumentCatalog(defaultsRes.data.documentCatalog);
        }
      }
      if (visaTypesRes.data?.success) {
        setVisaTypes(visaTypesRes.data.visaTypes || []);
      }
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to load visa details data", "error");
    } finally {
      setLoading(false);
    }
  }, [fetchCountries, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const catalogOptions = useMemo(
    () =>
      documentCatalog.length > 0
        ? documentCatalog.map((d) => ({
            key: d.key,
            label: d.label || d.key,
            description: d.description || "",
            icon: d.icon || "",
          }))
        : [],
    [documentCatalog]
  );

  const catalogLabelMap = useMemo(() => {
    const map = {};
    catalogOptions.forEach((d) => {
      map[d.key] = d.label || d.key;
    });
    return map;
  }, [catalogOptions]);

  const setCellValue = useCallback(
    (country, field, value) => {
      const id = String(country._id || country.slug || country.id);
      const useGlobalKey = `useGlobal${field.charAt(0).toUpperCase() + field.slice(1)}`;
      const globalVal = visaConfigDefault[field];
      const useGlobal = value === globalVal;
      setDirtyRows((prev) => {
        const row = { ...(prev[id] || {}) };
        row[field] = value;
        row[useGlobalKey] = useGlobal;
        return { ...prev, [id]: row };
      });
    },
    [visaConfigDefault]
  );

  const handleBulkApply = useCallback(async () => {
    const fieldsWithValues = Object.entries(bulkValues).filter(
      ([, v]) => v !== "" && v !== undefined && v !== null
    );
    if (fieldsWithValues.length === 0) {
      showToast("Set at least one field value before applying.", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = { selectedCountries: selectedIds };
      fieldsWithValues.forEach(([field, value]) => {
        if (field === "customVisaTypes") {
          payload.customVisaTypes = (value || []).map((name) => ({
            id: name,
            name,
            active: true,
          }));
        } else {
          payload[field] = value;
        }
      });
      const { data } = await api.post("/admin/visa/default", payload);
      if (data?.success) {
        showToast("Default visa configuration updated successfully", "success");
        setBulkValues({});
        setSelectedIds([]);
        await loadData();
      }
    } catch {
      showToast("Failed to apply bulk update", "error");
    } finally {
      setSaving(false);
    }
  }, [bulkValues, selectedIds, loadData, showToast]);

  const handleSave = useCallback(async () => {
    const dirtyIds = Object.keys(dirtyRows);
    if (dirtyIds.length === 0) {
      showToast("No changes to save.", "info");
      return;
    }
    setSaving(true);
    let successCount = 0;
    let failCount = 0;

    for (const id of dirtyIds) {
      const country = findCountry(countries, id);
      if (!country) {
        failCount++;
        continue;
      }
      const changes = dirtyRows[id];
      const payload = {};

      for (const [key, value] of Object.entries(changes)) {
        if (key.startsWith("_original_")) continue;
        if (key === "customVisaTypes") {
          payload.customVisaTypes = (value || []).map((name) => ({
            id: name,
            name,
            active: true,
          }));
          continue;
        }
        payload[key] = value;
      }

      try {
        const { data } = await api.put(`/admin/visa/${id}`, payload);
        if (data?.success) successCount++;
        else failCount++;
      } catch {
        failCount++;
      }
    }

    if (successCount > 0) {
      await fetchCountries();
      await loadData();
      setDirtyRows({});
      showToast(
        `${successCount} countr${successCount === 1 ? "y" : "ies"} updated.${
          failCount > 0 ? ` ${failCount} failed.` : ""
        }`,
        failCount > 0 ? "warning" : "success"
      );
    } else {
      showToast("Failed to save changes.", "error");
    }
    setSaving(false);
  }, [dirtyRows, countries, fetchCountries, loadData, showToast]);

  const handleAddVisaType = useCallback(
    async (name, onAdded) => {
      try {
        const { data } = await api.post("/visa-types", {
          name,
          active: true,
          applyToAllActiveCountries: true,
          selectedCountries: [],
        });
        if (data?.success) {
          setVisaTypes((prev) => {
            const exists = prev.findIndex(
              (vt) => String(vt?.name ?? "").trim().toLowerCase() === name.toLowerCase()
            );
            if (exists >= 0) {
              const next = [...prev];
              next[exists] = data.visaType;
              return next;
            }
            return [data.visaType, ...prev];
          });
          onAdded();
          showToast(`"${name}" added to visa types`, "success");
        }
      } catch (err) {
        showToast(err?.response?.data?.message || "Failed to add visa type", "error");
      }
    },
    [showToast]
  );

  const addToCatalog = useCallback((field, value) => {
    const trimmed = String(value ?? "").trim();
    if (!trimmed) return;
    setDynamicSuggestions((prev) => {
      const existing = prev[field] || [];
      if (existing.includes(trimmed)) return prev;
      return { ...prev, [field]: [...existing, trimmed] };
    });
  }, []);

  const handleDocumentAdded = useCallback(
    (newCatalog) => {
      if (newCatalog) {
        setDocumentCatalog(newCatalog);
      } else {
        loadData();
      }
    },
    [loadData]
  );

  const handleBatchActivate = useCallback(
    async (active) => {
      const list = Array.isArray(countries) ? countries : [];
      if (list.length === 0) {
        showToast("No countries to update.", "info");
        return;
      }
      // Instant optimistic update across all rows
      patchAllCountriesLocal({ isActive: active });
      setConfirmBatchAction(null);
      setBatchActivating(true);
      try {
        const CHUNK_SIZE = 15;
        let success = 0;
        let fail = 0;
        for (let i = 0; i < list.length; i += CHUNK_SIZE) {
          const chunk = list.slice(i, i + CHUNK_SIZE);
          const results = await Promise.all(
            chunk.map(async (c) => {
              const id = String(c._id || c.slug || c.id);
              try {
                const { data } = await api.put(`/admin/countries/${id}`, { isActive: active });
                if (!data?.success) {
                  patchCountryLocal(id, { isActive: !active });
                  return false;
                }
                return true;
              } catch {
                patchCountryLocal(id, { isActive: !active });
                return false;
              }
            })
          );
          success += results.filter(Boolean).length;
          fail += results.filter((ok) => !ok).length;
        }
        showToast(
          `${success} countr${success === 1 ? "y" : "ies"} ${
            active ? "activated" : "deactivated"
          }.${fail > 0 ? ` ${fail} failed.` : ""}`,
          fail > 0 ? "warning" : "success"
        );
      } catch {
        await fetchCountries();
        showToast("Batch update failed.", "error");
      } finally {
        setBatchActivating(false);
      }
    },
    [countries, fetchCountries, patchAllCountriesLocal, patchCountryLocal, showToast]
  );

  const handleRowSelect = useCallback((id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  }, []);

  const handleToggleActive = useCallback(
    async (country) => {
      if (!canManageCountries) return;
      const id = String(country._id || country.slug || country.id);
      if (pendingToggleIds.has(id)) return;
      const prevActive = country.isActive !== false;
      const newActive = !prevActive;

      // Immediate 0ms optimistic state update
      patchCountryLocal(id, { isActive: newActive });
      setPendingToggleIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });

      try {
        const { data } = await api.put(`/admin/countries/${id}`, { isActive: newActive });
        if (data?.success) {
          if (data.country) {
            patchCountryLocal(id, data.country);
          }
        } else {
          patchCountryLocal(id, { isActive: prevActive });
          showToast(data?.message || "Failed to update active status", "error");
        }
      } catch {
        patchCountryLocal(id, { isActive: prevActive });
        showToast("Failed to update active status", "error");
      } finally {
        setPendingToggleIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
    },
    [patchCountryLocal, pendingToggleIds, showToast]
  );

  const handleSelectAll = useCallback(() => {
    setSelectedIds(allSelected ? [] : [...allIds]);
  }, [allSelected, allIds]);

  const handleCountryEditSave = useCallback(
    async (updated) => {
      const id = String(updated._id || updated.slug || updated.id);
      const country = findCountry(countries, id);
      if (!country) return;

      const payload = {};
      const fields = [
        "visaType",
        "entryType",
        "validity",
        "processingDays",
        "lengthOfStay",
        "requiredDocuments",
        "optionalDocuments",
      ];
      for (const key of fields) {
        if (updated[key] !== undefined) payload[key] = updated[key];
        const useGlobalKey = `useGlobal${key.charAt(0).toUpperCase() + key.slice(1)}`;
        if (updated[useGlobalKey] !== undefined) payload[useGlobalKey] = updated[useGlobalKey];
      }
      if (updated.customVisaTypes) {
        payload.customVisaTypes = updated.customVisaTypes;
        payload.useCustomVisaTypes = updated.useCustomVisaTypes;
        if (updated.useGlobalCustomVisaTypes !== undefined) {
          payload.useGlobalCustomVisaTypes = updated.useGlobalCustomVisaTypes;
        }
      }

      try {
        if (payload.visaType) {
          const knownVisaTypeNames = new Set(
            (visaTypes || []).map((vt) => vt.name.toLowerCase().trim())
          );
          if (!knownVisaTypeNames.has(payload.visaType.toLowerCase().trim())) {
            await api.post("/visa-types", {
              name: payload.visaType,
              active: true,
              applyToAllActiveCountries: true,
              selectedCountries: [],
            });
          }
        }
        const { data } = await api.put(`/admin/visa/${id}`, payload);
        if (data?.success) {
          await fetchCountries();
          await loadData();
          showToast(`${country.name || id} updated successfully.`, "success");
        }
      } catch (err) {
        showToast(err?.response?.data?.message || "Failed to update country.", "error");
      }
      setEditingCountry(null);
    },
    [countries, fetchCountries, loadData, showToast, visaTypes]
  );

  const allCountryValues = useMemo(() => {
    const vals = {};
    const fields = ["visaType", "entryType", "validity", "processingDays", "lengthOfStay"];
    for (const f of fields) {
      const set = new Set();
      if (Array.isArray(countries)) {
        for (const c of countries) {
          const useGlobalKey = `useGlobal${f.charAt(0).toUpperCase() + f.slice(1)}`;
          if (c[useGlobalKey] === false && c[f]) set.add(c[f]);
        }
      }
      for (const id of Object.keys(dirtyRows)) {
        if (dirtyRows[id][f]) set.add(dirtyRows[id][f]);
      }
      vals[f] = set;
    }
    return vals;
  }, [countries, dirtyRows]);

  const getFieldSuggestions = useCallback(
    (field) => {
      const predefined = FIELD_SUGGESTIONS[field] || [];
      const fromCountries = allCountryValues[field] || new Set();
      const fromVisaTypes =
        field === "visaType"
          ? (visaTypes || []).filter((vt) => vt.active).map((vt) => vt.name)
          : [];
      const fromDynamic = dynamicSuggestions[field] || [];
      return [...new Set([...fromVisaTypes, ...predefined, ...fromCountries, ...fromDynamic])];
    },
    [allCountryValues, visaTypes, dynamicSuggestions]
  );

  if (loading) {
    return (
      <Card>
        <div className="flex flex-col items-center justify-center gap-3 p-12">
          <Loader2 className="w-8 h-8 text-cyan animate-spin" />
          <p className="text-xs text-text-muted">Loading country visa details...</p>
        </div>
      </Card>
    );
  }

  const renderCell = (country, field) => {
    const id = String(country._id || country.slug || country.id);
    const draft = dirtyRows[id] || {};
    const draftVal = draft[field];
    const hasDraftVal = field in draft;
    const effective = hasDraftVal
      ? draftVal
      : resolveEffectiveValue(country, field, visaConfigOverrides, visaConfigDefault);
    const usingGlobal = hasDraftVal ? false : isUsingGlobal(country, field, visaConfigOverrides);
    const suggestions = getFieldSuggestions(field);

    return (
      <div className={`group relative min-w-[125px] ${hasDraftVal ? "ring-1 ring-cyan rounded-xl" : ""}`}>
        {hasDraftVal && (
          <span
            className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-cyan ring-2 ring-surface z-10"
            title="Unsaved change"
          />
        )}
        {canEditCountryTable ? (
          <InlineSelect
            value={effective}
            suggestions={suggestions}
            onChange={(val) => setCellValue(country, field, val)}
            allowCustom
            onAddToCatalog={(val) => addToCatalog(field, val)}
          />
        ) : (
          <div className="w-full rounded-xl border border-border bg-surface-2/50 px-3 py-2 text-xs font-medium text-text-primary truncate">
            {effective || <span className="text-text-muted">—</span>}
          </div>
        )}
        {usingGlobal && (
          <div className="flex items-center gap-1 mt-1 px-1">
            <Globe size={9} className="text-text-muted" />
            <span className="text-[10px] text-text-muted">Global default</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 min-w-0">
      {/* Header & Non-technical Guidance + Actions */}
      <Card className="w-full min-w-0">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-border">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-base font-bold text-text-primary">
                  Country Visa Details
                </h2>
                <span className="inline-flex items-center rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                  {displayCountries.length} of {(countries || []).length} countries
                </span>
                <span className="inline-flex items-center rounded-full bg-emerald-500/12 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500">
                  {activeCountries.length} Active
                </span>
                {!canEditCountryTable && (
                  <span className="inline-flex items-center rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                    Read-Only View
                  </span>
                )}
                {hasDirty && canEditCountryTable && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan/15 border border-cyan/30 px-2.5 py-0.5 text-[11px] font-semibold text-cyan">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan animate-pulse" />
                    {dirtyCount} unsaved {dirtyCount === 1 ? "country" : "countries"}
                  </span>
                )}
              </div>
              <p className="text-xs text-text-muted leading-relaxed">
                {canEditCountryTable ? (
                  <>
                    Click any cell directly to update it, click <span className="text-text-primary font-medium">Edit</span> for a clean full-country form, or tick checkboxes to update multiple countries at once.
                  </>
                ) : (
                  "Browse active countries, default visa types, validity, processing days, and document requirements."
                )}
              </p>
            </div>

            {canEditCountryTable && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {hasDirty && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    leftIcon={<RotateCcw size={14} />}
                    onClick={() => setDirtyRows({})}
                  >
                    Discard ({dirtyCount})
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={!hasDirty || saving}
                  loading={saving}
                  leftIcon={<Save size={14} />}
                >
                  Save Changes{hasDirty ? ` (${dirtyCount})` : ""}
                </Button>
              </div>
            )}
          </div>

          {/* Search & Quick Filter Bar */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[210px] max-w-xs">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search country by name..."
                  className="w-full rounded-xl border border-border bg-surface-2/60 pl-9 pr-8 py-2 text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-cyan/20 focus:border-cyan/50"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Active / All Segmented Filter */}
              <div className="inline-flex rounded-xl border border-border bg-surface-2 p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setShowActiveOnly(true)}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    showActiveOnly
                      ? "bg-cyan text-white shadow-sm"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  Active Only
                </button>
                <button
                  type="button"
                  onClick={() => setShowActiveOnly(false)}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    !showActiveOnly
                      ? "bg-cyan text-white shadow-sm"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  All Countries
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowFiltersRow((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  showFiltersRow || hasActiveColumnFilters
                    ? "border-cyan/50 bg-cyan/10 text-cyan"
                    : "border-border bg-surface-2/60 text-text-secondary hover:text-text-primary"
                }`}
              >
                <SlidersHorizontal size={13} />
                <span>Column Filters</span>
                {hasActiveColumnFilters && (
                  <span className="ml-0.5 rounded-full bg-cyan text-white px-1.5 py-0 text-[10px]">
                    on
                  </span>
                )}
              </button>

              {hasActiveColumnFilters && (
                <button
                  type="button"
                  onClick={() =>
                    setColumnFilters({
                      visaType: "",
                      customVisaTypes: "",
                      validity: "",
                      processingDays: "",
                      lengthOfStay: "",
                      entryType: "",
                      requiredDocuments: "",
                      optionalDocuments: "",
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-text-muted hover:text-cyan cursor-pointer"
                >
                  <X size={13} />
                  Clear filters
                </button>
              )}
            </div>

            {canEditCountryTable && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button variant="secondary" size="sm" onClick={handleSelectAll}>
                  {allSelected ? "Deselect All" : "Select All Visible"}
                </Button>
                {canManageCountries && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setConfirmBatchAction("activate")}
                      loading={batchActivating}
                      disabled={batchActivating}
                    >
                      Activate All
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => setConfirmBatchAction("deactivate")}
                      loading={batchActivating}
                      disabled={batchActivating}
                    >
                      Deactivate All
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </Card>

      <SectionAuditStrip
        module="countries"
        title="Recent Country & Visa Rule Changes"
        limit={6}
      />

      {/* Bulk Edit Panel — shown only when checkboxes are ticked */}
      {canEditCountryTable && selectedIds.length > 0 && (
        <Card className="border-cyan/40 bg-surface">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border/70">
              <div>
                <p className="text-sm font-bold text-text-primary">
                  Bulk Update: <span className="text-cyan">{selectedIds.length}</span> Selected{" "}
                  {selectedIds.length === 1 ? "Country" : "Countries"}
                </p>
                <p className="text-xs text-text-muted">
                  Only fill the fields you want to change for all ticked countries, then click Apply.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-xs font-medium text-text-muted hover:text-red-400 transition-colors cursor-pointer self-start sm:self-auto"
              >
                Clear selection
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              {[
                "visaType",
                "customVisaTypes",
                "validity",
                "processingDays",
                "lengthOfStay",
                "entryType",
              ].map((field) => {
                if (field === "customVisaTypes") {
                  return (
                    <div key="customVisaTypes" className="flex flex-col gap-1">
                      <span className="text-[11px] font-semibold text-text-secondary">
                        Available Visa Types
                      </span>
                      <VisaTypeMultiSelect
                        selectedNames={bulkValues.customVisaTypes || []}
                        visaTypes={visaTypes}
                        onSelect={(names) =>
                          setBulkValues((prev) => ({ ...prev, customVisaTypes: names }))
                        }
                        onAddVisaType={handleAddVisaType}
                      />
                    </div>
                  );
                }

                const suggestions = getFieldSuggestions(field);
                return (
                  <div key={field} className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-text-secondary">
                      {FIELD_LABELS[field]}
                    </span>
                    <ThemedSelect
                      value={bulkValues[field] || ""}
                      options={suggestions}
                      onChange={(val) =>
                        setBulkValues((prev) => ({ ...prev, [field]: val }))
                      }
                      placeholder="Keep unchanged"
                      emptyOptionLabel="Keep unchanged"
                      allowCustom
                      onAddToCatalog={(val) => addToCatalog(field, val)}
                      buttonClassName="bg-surface-2"
                    />
                  </div>
                );
              })}

              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-text-secondary">
                  Required Documents
                </span>
                <DocMultiSelect
                  selectedKeys={bulkValues.requiredDocuments || []}
                  catalog={catalogOptions}
                  onChange={(keys) =>
                    setBulkValues((prev) => ({ ...prev, requiredDocuments: keys }))
                  }
                  placeholder="Select docs"
                  onAddDocument={() => setShowAddDocumentModal(true)}
                  onEditDocument={(doc) => setEditingDoc(doc)}
                />
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-text-secondary">
                  Optional Documents
                </span>
                <DocMultiSelect
                  selectedKeys={bulkValues.optionalDocuments || []}
                  catalog={catalogOptions}
                  onChange={(keys) =>
                    setBulkValues((prev) => ({ ...prev, optionalDocuments: keys }))
                  }
                  placeholder="Select docs"
                  onAddDocument={() => setShowAddDocumentModal(true)}
                  onEditDocument={(doc) => setEditingDoc(doc)}
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <Button variant="primary" size="sm" onClick={handleBulkApply} loading={saving}>
                Apply Changes to {selectedIds.length} Selected
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Table Container */}
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-sm">
        <table className="w-full text-left border-collapse min-w-[1160px]">
          <thead className="sticky top-0 z-10">
            <tr className="bg-surface-2 border-b border-border">
              {canEditCountryTable && (
                <th className="py-3 px-3 w-10 sticky left-0 z-20 bg-surface-2">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={handleSelectAll}
                    aria-label="Select all visible countries"
                    className="h-4 w-4 rounded border-border accent-cyan cursor-pointer"
                  />
                </th>
              )}
              <th className={`py-3 px-3 min-w-[190px] sticky ${canEditCountryTable ? "left-10" : "left-0"} z-20 bg-surface-2 border-r border-border text-[11px] font-bold text-text-secondary uppercase tracking-wider`}>
                Country
              </th>
              {canEditCountryTable && (
                <th className="py-3 px-2.5 w-20 text-[11px] font-bold text-text-secondary uppercase tracking-wider text-center">
                  Edit
                </th>
              )}
              <th className="py-3 px-2.5 w-24 text-[11px] font-bold text-text-secondary uppercase tracking-wider text-center">
                Status
              </th>
              <th className="py-3 px-3 text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Default Visa Type
              </th>
              <th className="py-3 px-3 text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Available Visa Types
              </th>
              <th className="py-3 px-3 text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Validity
              </th>
              <th className="py-3 px-3 text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Processing Days
              </th>
              <th className="py-3 px-3 text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Length of Stay
              </th>
              <th className="py-3 px-3 text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Entry
              </th>
              <th className="py-3 px-3 text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Required Docs
              </th>
              <th className="py-3 px-3 text-[11px] font-bold text-text-secondary uppercase tracking-wider">
                Optional Docs
              </th>
            </tr>

            {showFiltersRow && (
              <tr className="bg-surface-3 border-b border-border">
                {canEditCountryTable && <th className="py-2 px-3 sticky left-0 z-20 bg-surface-3"></th>}
                <th className={`py-2 px-3 sticky ${canEditCountryTable ? "left-10" : "left-0"} z-20 bg-surface-3 border-r border-border text-[11px] text-text-muted font-normal`}>
                  Filter columns →
                </th>
                {canEditCountryTable && <th className="py-2 px-2"></th>}
                <th className="py-2 px-2"></th>
                {[
                  ["visaType", "Filter visa type..."],
                  ["customVisaTypes", "Filter types..."],
                  ["validity", "Filter validity..."],
                  ["processingDays", "Filter days..."],
                  ["lengthOfStay", "Filter stay..."],
                  ["entryType", "Filter entry..."],
                  ["requiredDocuments", "Filter docs..."],
                  ["optionalDocuments", "Filter docs..."],
                ].map(([colKey, ph]) => (
                  <th key={colKey} className="py-2 px-3">
                    <input
                      type="text"
                      placeholder={ph}
                      value={columnFilters[colKey]}
                      onChange={(e) =>
                        setColumnFilters((p) => ({ ...p, [colKey]: e.target.value }))
                      }
                      className="w-full text-xs rounded-lg border border-border bg-surface px-2.5 py-1.5 text-text-primary placeholder:text-text-muted focus:outline-none focus:border-cyan/60"
                    />
                  </th>
                ))}
              </tr>
            )}
          </thead>

          <tbody className="divide-y divide-border">
            {displayCountries.length === 0 ? (
              <tr>
                <td colSpan={12} className="py-12 text-center text-text-muted text-sm">
                  {searchQuery || hasActiveColumnFilters
                    ? "No countries match your search or filters."
                    : "No countries found."}
                </td>
              </tr>
            ) : (
              displayCountries.map((country) => {
                const id = String(country._id || country.slug || country.id);
                const checked = selectedIds.includes(id);
                const hasChanges = id in dirtyRows;
                const isActive = country.isActive !== false;
                const rowStickyBg = hasChanges
                  ? "bg-surface"
                  : checked
                  ? "bg-surface-2"
                  : "bg-surface";

                return (
                  <tr
                    key={id}
                    className={`transition-colors hover:bg-surface-2/50 ${
                      hasChanges
                        ? "bg-cyan/5"
                        : checked
                        ? "bg-cyan/[0.03]"
                        : ""
                    }`}
                  >
                    {canEditCountryTable && (
                      <td className={`py-3 px-3 align-top sticky left-0 z-10 ${rowStickyBg}`}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleRowSelect(id)}
                          aria-label={`Select ${country.name || id}`}
                          className="mt-1.5 h-4 w-4 rounded border-border accent-cyan cursor-pointer"
                        />
                      </td>
                    )}

                    <td
                      className={`py-3 px-3 align-top sticky ${canEditCountryTable ? "left-10" : "left-0"} z-10 border-r border-border ${rowStickyBg}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-text-primary truncate">
                            {country.name || country.slug}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {hasChanges ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan">
                                <span className="w-1.5 h-1.5 rounded-full bg-cyan" />
                                Unsaved edit
                              </span>
                            ) : (
                              <span className="text-[11px] text-text-muted truncate">
                                {country.slug || id}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {canEditCountryTable && (
                      <td className="py-3 px-2.5 align-top text-center">
                        <button
                          type="button"
                          onClick={() => setEditingCountry(country)}
                          className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-2/70 px-2.5 py-1.5 text-xs font-semibold text-text-secondary hover:border-cyan/60 hover:text-cyan transition-colors cursor-pointer"
                          title={`Edit all fields for ${country.name || id}`}
                        >
                          <Edit3 size={12} />
                          <span>Edit</span>
                        </button>
                      </td>
                    )}

                    <td className="py-3 px-2.5 align-top text-center">
                      {canManageCountries ? (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isActive}
                          disabled={pendingToggleIds.has(id)}
                          onClick={() => handleToggleActive(country)}
                          className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-all duration-200 ease-out active:scale-95 cursor-pointer select-none ${
                            isActive
                              ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/35 hover:bg-emerald-500/25"
                              : "bg-surface-2 text-text-muted border-border hover:text-text-primary hover:border-border"
                          } ${pendingToggleIds.has(id) ? "opacity-80" : ""}`}
                          title={isActive ? "Visible on website (click to hide)" : "Hidden on website (click to activate)"}
                        >
                          <span
                            className={`w-2 h-2 rounded-full transition-transform duration-200 ${
                              isActive ? "bg-emerald-500 scale-110" : "bg-text-muted scale-90"
                            }`}
                          />
                          {isActive ? "Active" : "Hidden"}
                        </button>
                      ) : (
                        <span
                          className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border select-none ${
                            isActive
                              ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/35"
                              : "bg-surface-2 text-text-muted border-border"
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isActive ? "bg-emerald-500" : "bg-text-muted"
                            }`}
                          />
                          {isActive ? "Active" : "Hidden"}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top">{renderCell(country, "visaType")}</td>

                    <td className="py-3 px-3 align-top">
                      <div className="min-w-[175px]">
                        {(() => {
                          const draft = dirtyRows[id] || {};
                          let selectedVisaNames;
                          if ("customVisaTypes" in draft) {
                            selectedVisaNames = draft.customVisaTypes || [];
                          } else {
                            const effectiveCVT = resolveEffectiveValue(
                              country,
                              "customVisaTypes",
                              visaConfigOverrides,
                              visaConfigDefault
                            );
                            selectedVisaNames = (Array.isArray(effectiveCVT) ? effectiveCVT : [])
                              .filter((vt) => vt && vt.active !== false)
                              .map((vt) => vt.name || vt);
                          }
                          return (
                            <>
                              {canEditCountryTable ? (
                                <VisaTypeMultiSelect
                                  selectedNames={selectedVisaNames}
                                  visaTypes={visaTypes}
                                  onSelect={(names) => setCellValue(country, "customVisaTypes", names)}
                                  onAddVisaType={handleAddVisaType}
                                />
                              ) : (
                                <span className="text-[11px] font-semibold text-text-secondary">
                                  {selectedVisaNames.length} selected
                                </span>
                              )}
                              {renderCompactTags(selectedVisaNames, (n) => n, "purple")}
                            </>
                          );
                        })()}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top">{renderCell(country, "validity")}</td>
                    <td className="py-3 px-3 align-top">{renderCell(country, "processingDays")}</td>
                    <td className="py-3 px-3 align-top">{renderCell(country, "lengthOfStay")}</td>
                    <td className="py-3 px-3 align-top">{renderCell(country, "entryType")}</td>

                    <td className="py-3 px-3 align-top">
                      <div className="min-w-[165px]">
                        {(() => {
                          const draft = dirtyRows[id] || {};
                          let reqDocs = [];
                          if ("requiredDocuments" in draft) {
                            reqDocs = draft.requiredDocuments;
                          } else {
                            const effective = resolveEffectiveValue(
                              country,
                              "requiredDocuments",
                              visaConfigOverrides,
                              visaConfigDefault
                            );
                            reqDocs = Array.isArray(effective) ? effective : [];
                          }
                          return (
                            <>
                              {canEditCountryTable ? (
                                <DocMultiSelect
                                  selectedKeys={reqDocs}
                                  catalog={catalogOptions}
                                  onChange={(keys) => setCellValue(country, "requiredDocuments", keys)}
                                  placeholder="Select docs"
                                  onAddDocument={() => setShowAddDocumentModal(true)}
                                  onEditDocument={(doc) => setEditingDoc(doc)}
                                />
                              ) : (
                                <span className="text-[11px] font-semibold text-text-secondary">
                                  {reqDocs.length} required
                                </span>
                              )}
                              {renderCompactTags(
                                reqDocs,
                                (key) => catalogLabelMap[key] || key,
                                "cyan"
                              )}
                              {isUsingGlobal(country, "requiredDocuments", visaConfigOverrides) &&
                                !("requiredDocuments" in draft) && (
                                  <div className="flex items-center gap-1 mt-1 px-1">
                                    <Globe size={9} className="text-text-muted" />
                                    <span className="text-[10px] text-text-muted">Global default</span>
                                  </div>
                                )}
                            </>
                          );
                        })()}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top">
                      <div className="min-w-[165px]">
                        {(() => {
                          const draft = dirtyRows[id] || {};
                          let optDocs = [];
                          if ("optionalDocuments" in draft) {
                            optDocs = draft.optionalDocuments;
                          } else {
                            const effective = resolveEffectiveValue(
                              country,
                              "optionalDocuments",
                              visaConfigOverrides,
                              visaConfigDefault
                            );
                            optDocs = Array.isArray(effective) ? effective : [];
                          }
                          return (
                            <>
                              {canEditCountryTable ? (
                                <DocMultiSelect
                                  selectedKeys={optDocs}
                                  catalog={catalogOptions}
                                  onChange={(keys) => setCellValue(country, "optionalDocuments", keys)}
                                  placeholder="Select docs"
                                  onAddDocument={() => setShowAddDocumentModal(true)}
                                  onEditDocument={(doc) => setEditingDoc(doc)}
                                />
                              ) : (
                                <span className="text-[11px] font-semibold text-text-secondary">
                                  {optDocs.length} optional
                                </span>
                              )}
                              {renderCompactTags(
                                optDocs,
                                (key) => catalogLabelMap[key] || key,
                                "amber"
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-text-muted text-center">
        Showing {displayCountries.length} countr{displayCountries.length === 1 ? "y" : "ies"}
        {hasDirty &&
          ` · ${dirtyCount} countr${dirtyCount === 1 ? "y" : "ies"} with unsaved changes (click Save Changes above)`}
      </p>

      {/* Single Country Edit Modal */}
      {canEditCountryTable && editingCountry && (
        <CountryEditModal
          country={editingCountry}
          catalog={catalogOptions}
          globalDefaults={globalDefaults}
          visaConfigDefault={visaConfigDefault}
          visaTypes={visaTypes}
          allCountryValues={allCountryValues}
          onClose={() => setEditingCountry(null)}
          onSave={handleCountryEditSave}
          onAddVisaType={handleAddVisaType}
        />
      )}

      {/* Add / Edit Document Modal */}
      <DocumentEditModal
        isOpen={showAddDocumentModal || !!editingDoc}
        onClose={() => {
          setShowAddDocumentModal(false);
          setEditingDoc(null);
        }}
        editDoc={editingDoc}
        onDocumentAdded={handleDocumentAdded}
      />

      {/* Safe Confirmation Modal for Activate All / Deactivate All */}
      <Modal
        isOpen={!!confirmBatchAction}
        onClose={() => !batchActivating && setConfirmBatchAction(null)}
        title={
          confirmBatchAction === "activate"
            ? "Activate All Countries?"
            : "Deactivate All Countries?"
        }
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-2 p-3.5">
            <AlertCircle
              size={18}
              className={`shrink-0 mt-0.5 ${
                confirmBatchAction === "activate" ? "text-emerald-500" : "text-red-400"
              }`}
            />
            <p className="text-xs text-text-secondary leading-relaxed">
              {confirmBatchAction === "activate"
                ? `This will make all ${(countries || []).length} countries visible on your public website.`
                : `This will hide all ${(countries || []).length} countries from your public website. You can re-enable individual countries anytime.`}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setConfirmBatchAction(null)}
              disabled={batchActivating}
            >
              Cancel
            </Button>
            <Button
              variant={confirmBatchAction === "activate" ? "primary" : "danger"}
              size="sm"
              loading={batchActivating}
              onClick={() => handleBatchActivate(confirmBatchAction === "activate")}
            >
              {confirmBatchAction === "activate" ? "Yes, Activate All" : "Yes, Deactivate All"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default VisaDetailsTable;
