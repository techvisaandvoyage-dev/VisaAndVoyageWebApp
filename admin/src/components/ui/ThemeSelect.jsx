import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check } from "lucide-react";

const ThemeSelect = ({
  id,
  value,
  onChange,
  options = [],
  icon: Icon,
  className = "",
  menuAlign = "left",
}) => {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, minWidth: 190 });
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const minWidth = Math.max(190, rect.width);
      const estimatedHeight = Math.min(340, options.length * 38 + 16);
      const spaceBelow = window.innerHeight - rect.bottom;
      const top =
        spaceBelow >= estimatedHeight || spaceBelow >= rect.top
          ? rect.bottom + 6
          : Math.max(12, rect.top - estimatedHeight - 6);
      const rawLeft = menuAlign === "right" ? rect.right - minWidth : rect.left;
      const left = Math.min(Math.max(12, rawLeft), window.innerWidth - minWidth - 12);
      setMenuPos({ top, left, minWidth });
    };

    updatePosition();

    const onDocClick = (e) => {
      if (
        rootRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, menuAlign, options.length]);

  const activeOption = options.find((o) => o.value === value) || options[0];

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex items-center gap-2 bg-white border rounded-[10px] px-3 py-2 text-[13px] font-medium text-[#0b1220] transition-colors cursor-pointer select-none ${
          open
            ? "border-[#2563eb] ring-2 ring-[#2563eb]/15"
            : "border-[#e9edf3] hover:bg-[#f8fafc]"
        }`}
      >
        {Icon && <Icon size={14} className="text-[#64748b] flex-shrink-0" />}
        <span className="whitespace-nowrap">{activeOption?.label || ""}</span>
        <ChevronDown
          size={14}
          className={`text-[#64748b] flex-shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{ top: menuPos.top, left: menuPos.left, minWidth: menuPos.minWidth }}
            className="fixed z-[9999] rounded-[12px] border border-[#e9edf3] bg-white shadow-xl p-1.5 space-y-0.5"
          >
            {options.map((opt) => {
              const selected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange?.(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-[8px] text-[12.5px] font-semibold text-left transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#eff4ff] text-[#2563eb]"
                      : "text-[#0b1220] hover:bg-[#f8fafc]"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {selected && <Check size={13} className="flex-shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
};

export default ThemeSelect;
