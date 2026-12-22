// ============================================================
//  Badge Component
//  Displays status labels with color-coded styles.
//  Variants map to BOOKING_STATUS values.
// ============================================================

/**
 * @param {"pending"|"approved"|"review"|"rejected"|"submitted"|"easy"|"moderate"|"hard"} variant
 * @param {boolean} dot  — show animated status dot
 * @param {"sm"|"md"} size
 */
const Badge = ({ children, variant = "pending", dot = false, size = "md", className = "" }) => {
  // ── Variant color map ────────────────────────────────────
  const variants = {
    // Booking statuses
    pending:   "bg-amber-500/15 text-amber-400 border-amber-500/30",
    approved:  "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    review:    "bg-blue-500/15 text-blue-400 border-blue-500/30",
    rejected:  "bg-red-500/15 text-red-400 border-red-500/30",
    submitted: "bg-purple-500/15 text-purple-400 border-purple-500/30",
    cancelled: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
    pending_payment: "bg-orange-500/15 text-orange-400 border-orange-500/30",
    doc_pending: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    drive_link_pending: "bg-cyan/10 text-cyan border-cyan/30",

    // Difficulty levels
    easy:      "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    moderate:  "bg-amber-500/15 text-amber-400 border-amber-500/30",
    hard:      "bg-red-500/15 text-red-400 border-red-500/30",

    // Neutral / general
    default:   "bg-surface-3 text-text-secondary border-border",
    cyan:      "bg-cyan/10 text-cyan border-cyan/30",
    gold:      "bg-gold/10 text-gold border-gold/30",
  };

  // Dot color matches badge color
  const dotColors = {
    pending:   "bg-amber-400",
    approved:  "bg-emerald-400",
    review:    "bg-blue-400",
    rejected:  "bg-red-400",
    submitted: "bg-purple-400",
    cancelled: "bg-zinc-400",
    pending_payment: "bg-orange-400",
    doc_pending: "bg-amber-400",
    drive_link_pending: "bg-cyan",
    easy:      "bg-emerald-400",
    moderate:  "bg-amber-400",
    hard:      "bg-red-400",
    default:   "bg-text-muted",
    cyan:      "bg-cyan",
    gold:      "bg-gold",
  };

  const sizes = {
    sm: "px-2 py-0.5 text-2xs",
    md: "px-2.5 py-1 text-xs",
  };

  return (
    <span
      className={`
        inline-flex items-center gap-1.5 rounded-full font-medium border
        ${variants[variant] || variants.default}
        ${sizes[size]}
        ${className}
      `}
    >
      {/* Optional animated dot */}
      {dot && (
        <span
          className={`
            w-1.5 h-1.5 rounded-full flex-shrink-0 status-dot-pulse
            ${dotColors[variant] || "bg-text-muted"}
          `}
        />
      )}
      {children}
    </span>
  );
};

// ── Convenience exports for specific statuses ──────────────
export const StatusBadge = ({ status, ...props }) => {
  if (status === "dash") {
    return <span className="text-text-muted px-2 py-1">-</span>;
  }

  const raw = String(status || "").trim().toLowerCase();
  const normalizedStatus = raw === "under_review" ? "review" : (raw || "pending");

  const labels = {
    pending:   "Pending",
    approved:  "Approved",
    review:    "Under Review",
    rejected:  "Rejected",
    submitted: "Submitted",
    cancelled: "Cancelled",
    pending_payment: "Pending Payment",
    doc_pending: "Missing Documents",
    drive_link_pending: "Upload Drive Link",
  };
  const fallbackLabel = normalizedStatus
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <Badge variant={normalizedStatus} dot {...props}>
      {labels[normalizedStatus] || fallbackLabel}
    </Badge>
  );
};

import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";

export const StatusDropdown = ({ currentStatus, onChange, disabled, options = ["pending", "review", "submitted", "approved", "rejected"] }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const menuWidth = Math.max(rect.width, 165);
    const estimatedHeight = options.length * 36 + 16;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const left = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));

    setMenuStyle(
      openUpward
        ? {
            position: "fixed",
            left,
            bottom: window.innerHeight - rect.top + 6,
            minWidth: menuWidth,
            zIndex: 9999,
          }
        : {
            position: "fixed",
            left,
            top: rect.bottom + 6,
            minWidth: menuWidth,
            zIndex: 9999,
          }
    );
  }, [options.length]);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleClickOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setIsOpen(false);
    };
    const handleScrollOrResize = () => updatePosition();
    const handleEsc = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen, updatePosition]);

  return (
    <div className="relative inline-block" ref={triggerRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (!isOpen) updatePosition();
          setIsOpen((prev) => !prev);
        }}
        className="flex items-center gap-1.5 focus:outline-none disabled:opacity-50 transition-opacity hover:opacity-80 rounded-full border border-transparent hover:border-cyan/30 p-0.5 cursor-pointer"
      >
        <StatusBadge status={currentStatus || "pending"} />
        <svg className={`w-3.5 h-3.5 text-text-muted transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isOpen && menuStyle && (
              <motion.div
                ref={menuRef}
                style={menuStyle}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.14 }}
                className="bg-surface border border-border rounded-xl shadow-2xl p-1.5 flex flex-col gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                {options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChange(opt);
                      setIsOpen(false);
                    }}
                    className={`flex items-center px-2 py-1.5 rounded-lg text-left text-sm transition-colors hover:bg-surface-2 cursor-pointer ${currentStatus === opt ? "bg-surface-3" : ""}`}
                  >
                    <StatusBadge status={opt} />
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};

export default Badge;
