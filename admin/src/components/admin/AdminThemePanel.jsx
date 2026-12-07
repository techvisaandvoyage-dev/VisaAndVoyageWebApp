import { useState, useEffect } from "react";
import { Sun, RotateCcw, Monitor, Check, Palette, BookmarkPlus, Pencil, Trash2, X } from "lucide-react";
import {
  ADMIN_THEME_EVENT,
  DEFAULT_ADMIN_THEME,
  getStoredAdminTheme,
  saveAndApplyAdminTheme,
} from "../../utils/adminTheme";

const BRIGHTNESS_PRESETS = [
  { label: "100% Bright", value: 100 },
  { label: "92% Soft", value: 92 },
  { label: "85% Comfort", value: 85 },
  { label: "75% Dim", value: 75 },
  { label: "60% Night", value: 60 },
];

const TONE_OPTIONS = [
  {
    key: "white",
    label: "1. Pure White",
    desc: "Crisp default studio background",
    swatch: "#ffffff",
  },
  {
    key: "soft_gray",
    label: "2. Soft Light",
    desc: "Gentle off-white surface to ease glare",
    swatch: "#f1f5f9",
  },
  {
    key: "cool_gray",
    label: "3. Muted Gray",
    desc: "Balanced low-glare neutral surface",
    swatch: "#dde3ec",
  },
  {
    key: "ash_dim",
    label: "4. Ash Dim",
    desc: "Medium-dim surface for bright rooms",
    swatch: "#b8c2d0",
  },
  {
    key: "charcoal",
    label: "5. Deep Slate",
    desc: "Comfortable dark slate workspace",
    swatch: "#273244",
    isDark: true,
  },
  {
    key: "midnight",
    label: "6. Midnight Dark",
    desc: "Deepest dark surface for night work",
    swatch: "#0f172a",
    isDark: true,
  },
];

const getHexLuminance = (hex) => {
  const clean = String(hex || "#ffffff").replace("#", "");
  if (clean.length !== 6) return 1;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

const AdminThemePanel = ({ showToast }) => {
  const [theme, setTheme] = useState(() => getStoredAdminTheme());
  const [customName, setCustomName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");

  useEffect(() => {
    saveAndApplyAdminTheme(theme, { emitEvent: true });
  }, [theme]);

  useEffect(() => {
    const onExternalChange = (e) => {
      if (e?.detail) {
        setTheme((prev) =>
          JSON.stringify(prev) === JSON.stringify(e.detail) ? prev : e.detail
        );
      }
    };
    window.addEventListener(ADMIN_THEME_EVENT, onExternalChange);
    return () => window.removeEventListener(ADMIN_THEME_EVENT, onExternalChange);
  }, []);

  const updateBrightness = (val) => {
    const clamped = Math.max(50, Math.min(100, Number(val) || 100));
    setTheme((prev) => ({ ...prev, brightness: clamped }));
  };

  const updateTone = (tone) => {
    setTheme((prev) => ({ ...prev, tone, activeCustomId: null }));
  };

  const updateCustomColor = (hex) => {
    setTheme((prev) => ({
      ...prev,
      tone: "custom",
      customColor: hex,
      activeCustomId: null,
    }));
  };

  const handleSaveCustomPreset = () => {
    const trimmed = customName.trim();
    const label = trimmed || `Custom ${theme.customColor.toUpperCase()}`;
    const newId = `custom-${Date.now()}`;
    setTheme((prev) => ({
      ...prev,
      tone: "custom",
      activeCustomId: newId,
      savedCustomTones: [
        ...(prev.savedCustomTones || []),
        { id: newId, name: label.slice(0, 32), color: prev.customColor },
      ],
    }));
    setCustomName("");
    showToast?.(`Saved surface tone "${label}".`, "success");
  };

  const handleSelectSavedTone = (item) => {
    setTheme((prev) => ({
      ...prev,
      tone: "custom",
      customColor: item.color,
      activeCustomId: item.id,
    }));
  };

  const startRename = (e, item) => {
    e.stopPropagation();
    setEditingId(item.id);
    setEditingName(item.name);
  };

  const commitRename = (e, id) => {
    e?.stopPropagation();
    const nextName = editingName.trim();
    if (!nextName) {
      setEditingId(null);
      return;
    }
    setTheme((prev) => ({
      ...prev,
      savedCustomTones: (prev.savedCustomTones || []).map((t) =>
        t.id === id ? { ...t, name: nextName.slice(0, 32) } : t
      ),
    }));
    setEditingId(null);
    showToast?.(`Renamed preset to "${nextName}".`, "success");
  };

  const deleteSavedTone = (e, item) => {
    e.stopPropagation();
    setTheme((prev) => {
      const remaining = (prev.savedCustomTones || []).filter((t) => t.id !== item.id);
      const wasActive = prev.activeCustomId === item.id;
      return {
        ...prev,
        savedCustomTones: remaining,
        activeCustomId: wasActive ? null : prev.activeCustomId,
      };
    });
    if (editingId === item.id) setEditingId(null);
    showToast?.(`Removed "${item.name}".`, "success");
  };

  const handleReset = () => {
    setTheme((prev) => {
      const reset = saveAndApplyAdminTheme({
        ...DEFAULT_ADMIN_THEME,
        savedCustomTones: prev.savedCustomTones || [],
      });
      return reset;
    });
    showToast?.("Admin theme reset to default (100% brightness, Pure White).", "success");
  };

  const currentSurfaceHex =
    theme.tone === "custom"
      ? theme.customColor
      : TONE_OPTIONS.find((t) => t.key === theme.tone)?.swatch || "#ffffff";

  const savedTones = theme.savedCustomTones || [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-extrabold tracking-[-0.03em] text-[#0b1220] flex items-center gap-2">
            <Sun size={18} className="text-[#2563eb]" />
            Admin Theme Settings
          </h2>
          <p className="text-[12.5px] text-[#64748b] mt-1">
            Adjust the Admin Portal&apos;s background brightness and surface tone for comfortable viewing (applies only to Admin, not the public website).
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#e9edf3] bg-white px-3.5 py-2 text-[12px] font-bold text-[#0b1220] hover:bg-[#f8fafc] transition-colors cursor-pointer"
        >
          <RotateCcw size={13} />
          <span>Reset Default</span>
        </button>
      </div>

      {/* Brightness Slider */}
      <div className="rounded-[12px] border border-[#e9edf3] bg-[#f8fafc] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[13.5px] font-bold text-[#0b1220]">
              Background Brightness
            </h3>
            <p className="text-[12px] text-[#64748b]">
              Reduce glare during long sessions (50% – 100%).
            </p>
          </div>
          <span className="rounded-full bg-[#eff4ff] border border-[#cfe0ff] text-[#2563eb] px-3 py-1 text-[12.5px] font-extrabold">
            {theme.brightness}%
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-[11.5px] font-semibold text-[#64748b] w-9">50%</span>
          <input
            type="range"
            min={50}
            max={100}
            step={1}
            value={theme.brightness}
            onChange={(e) => updateBrightness(e.target.value)}
            aria-label="Admin background brightness"
            className="flex-1 accent-[#2563eb] cursor-pointer h-2 rounded-lg"
          />
          <span className="text-[11.5px] font-semibold text-[#64748b] w-10 text-right">100%</span>
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {BRIGHTNESS_PRESETS.map((preset) => {
            const active = theme.brightness === preset.value;
            return (
              <button
                key={preset.value}
                type="button"
                onClick={() => updateBrightness(preset.value)}
                className={`px-3 py-1.5 rounded-[9px] text-[12px] font-semibold border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#2563eb] text-white border-[#2563eb]"
                    : "bg-white text-[#475569] border-[#e9edf3] hover:border-[#cfe0ff] hover:text-[#0b1220]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Background Surface Tone */}
      <div className="rounded-[12px] border border-[#e9edf3] bg-[#f8fafc] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Monitor size={15} className="text-[#2563eb]" />
            <div>
              <h3 className="text-[13.5px] font-bold text-[#0b1220]">
                Background Surface Tone
              </h3>
              <p className="text-[11.5px] text-[#64748b]">
                Applies across the Admin workspace, sidebar, cards, and panels.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#e9edf3] px-2.5 py-1 text-[11.5px] font-mono font-bold text-[#475569]">
            <span
              data-tone-preserve="true"
              className="w-3 h-3 rounded-full border border-[#cbd5e1]"
              style={{ backgroundColor: currentSurfaceHex }}
            />
            {currentSurfaceHex.toUpperCase()}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {TONE_OPTIONS.map((opt) => {
            const active = theme.tone === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => updateTone(opt.key)}
                className={`rounded-[12px] border p-3.5 text-left transition-all cursor-pointer flex items-start gap-3 ${
                  active
                    ? "border-[#2563eb] bg-[#eff4ff]/70 shadow-sm"
                    : "border-[#e9edf3] bg-white hover:border-[#cfe0ff]"
                }`}
              >
                <span
                  data-tone-preserve="true"
                  className="w-7 h-7 rounded-lg border border-[#cbd5e1] flex-shrink-0 mt-0.5 grid place-items-center"
                  style={{ backgroundColor: opt.swatch }}
                >
                  {active && (
                    <Check
                      size={14}
                      className={opt.isDark ? "text-white" : "text-[#2563eb]"}
                    />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-[#0b1220]">{opt.label}</div>
                  <div className="text-[11.5px] text-[#64748b] mt-0.5">{opt.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Surface Color Picker + Rename & Save */}
        <div
          className={`rounded-[12px] border p-3.5 space-y-3 transition-all ${
            theme.tone === "custom" && !theme.activeCustomId
              ? "border-[#2563eb] bg-[#eff4ff]/70"
              : "border-[#e9edf3] bg-white"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#2563eb] grid place-items-center flex-shrink-0">
                <Palette size={15} />
              </div>
              <div>
                <div className="text-[13px] font-bold text-[#0b1220]">
                  Custom Surface Color
                </div>
                <div className="text-[11.5px] text-[#64748b]">
                  Pick any exact shade, give it a name, and save it for quick switching
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-2 rounded-[9px] border border-[#e9edf3] bg-[#f8fafc] px-2.5 py-1.5 cursor-pointer">
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(theme.customColor || "") ? theme.customColor : "#e8eef6"}
                  onChange={(e) => updateCustomColor(e.target.value)}
                  aria-label="Custom background surface color"
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="text-[12px] font-mono font-bold text-[#0b1220] uppercase">
                  {theme.customColor}
                </span>
              </label>
              {theme.tone !== "custom" && (
                <button
                  type="button"
                  onClick={() => updateTone("custom")}
                  className="px-3 py-1.5 rounded-[9px] bg-[#eff4ff] text-[#2563eb] border border-[#cfe0ff] text-[12px] font-bold hover:bg-[#dbeafe] transition-colors cursor-pointer"
                >
                  Apply
                </button>
              )}
            </div>
          </div>

          {/* Name & Save Row */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#e9edf3]">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSaveCustomPreset();
                }
              }}
              maxLength={32}
              placeholder="Name this custom tone (e.g. Warm Studio, Night Slate)..."
              className="flex-1 min-w-[200px] rounded-[9px] border border-[#e9edf3] bg-[#f8fafc] px-3 py-1.5 text-[12.5px] text-[#0b1220] placeholder-[#64748b] focus:outline-none focus:border-[#2563eb]"
            />
            <button
              type="button"
              onClick={handleSaveCustomPreset}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[9px] bg-[#2563eb] text-white text-[12px] font-bold hover:bg-[#1d4ed8] transition-colors cursor-pointer"
            >
              <BookmarkPlus size={14} />
              <span>Save Tone</span>
            </button>
          </div>
        </div>

        {/* Saved Custom Tones */}
        {savedTones.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#64748b]">
              Saved Custom Tones ({savedTones.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {savedTones.map((item) => {
                const isActive =
                  theme.tone === "custom" &&
                  (theme.activeCustomId === item.id ||
                    (!theme.activeCustomId && theme.customColor.toLowerCase() === item.color.toLowerCase()));
                const isDark = getHexLuminance(item.color) < 0.45;
                const isEditing = editingId === item.id;

                return (
                  <div
                    key={item.id}
                    onClick={() => !isEditing && handleSelectSavedTone(item)}
                    className={`rounded-[11px] border p-3 transition-all flex items-center justify-between gap-2 ${
                      isEditing ? "cursor-default" : "cursor-pointer"
                    } ${
                      isActive
                        ? "border-[#2563eb] bg-[#eff4ff]/70 shadow-sm"
                        : "border-[#e9edf3] bg-white hover:border-[#cfe0ff]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        data-tone-preserve="true"
                        className="w-6 h-6 rounded-md border border-[#cbd5e1] flex-shrink-0 grid place-items-center"
                        style={{ backgroundColor: item.color }}
                      >
                        {isActive && (
                          <Check size={12} className={isDark ? "text-white" : "text-[#2563eb]"} />
                        )}
                      </span>
                      {isEditing ? (
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitRename(e, item.id);
                            if (e.key === "Escape") setEditingId(null);
                          }}
                          autoFocus
                          maxLength={32}
                          className="w-full rounded border border-[#2563eb] bg-white px-2 py-0.5 text-[12px] font-semibold text-[#0b1220] focus:outline-none"
                        />
                      ) : (
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-bold text-[#0b1220] truncate">
                            {item.name}
                          </div>
                          <div className="text-[10.5px] font-mono text-[#64748b] uppercase">
                            {item.color}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={(e) => commitRename(e, item.id)}
                            className="w-6 h-6 rounded grid place-items-center text-[#15803d] hover:bg-[#dcfce7] cursor-pointer"
                            title="Save name"
                          >
                            <Check size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingId(null);
                            }}
                            className="w-6 h-6 rounded grid place-items-center text-[#64748b] hover:bg-[#f8fafc] cursor-pointer"
                            title="Cancel"
                          >
                            <X size={13} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={(e) => startRename(e, item)}
                            className="w-6 h-6 rounded grid place-items-center text-[#64748b] hover:text-[#2563eb] hover:bg-[#eff4ff] cursor-pointer"
                            title="Rename preset"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => deleteSavedTone(e, item)}
                            className="w-6 h-6 rounded grid place-items-center text-[#64748b] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            title="Delete preset"
                          >
                            <Trash2 size={12} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminThemePanel;
