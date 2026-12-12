import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, X, ZoomIn } from "lucide-react";
import { getFileUrl } from "../../utils/fileUrl";

export function ProfileImageLightbox({ isOpen, onClose, imageUrl, name = "User", subtitle = "" }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isOpen, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && imageUrl ? (
        <motion.div
          key="profile-image-lightbox"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => {
            e.stopPropagation();
            onClose?.();
          }}
          className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`${name} profile photo`}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 12 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex flex-col w-full max-w-lg rounded-[18px] border border-[#e9edf3] bg-white shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#e9edf3] bg-[#f8fafc]">
              <div className="min-w-0">
                <p className="text-[14px] font-bold text-[#0b1220] truncate">{name}</p>
                {subtitle ? (
                  <p className="text-[11.5px] text-[#64748b] truncate">{subtitle}</p>
                ) : null}
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <a
                  href={imageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1.5 rounded-[9px] border border-[#e9edf3] bg-white px-2.5 py-1.5 text-[11.5px] font-bold text-[#0b1220] hover:bg-[#f1f5f9] transition-colors"
                >
                  <ExternalLink size={12} />
                  <span>Open Original</span>
                </a>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose?.();
                  }}
                  className="w-8 h-8 rounded-[9px] bg-[#eff4ff] text-[#2563eb] hover:bg-[#dbeafe] grid place-items-center transition-colors cursor-pointer"
                  aria-label="Close enlarged photo"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-center bg-[#0f172a] p-4 sm:p-6 min-h-[260px]">
              <img
                src={imageUrl}
                alt={name}
                referrerPolicy="no-referrer"
                className="max-h-[70vh] max-w-full rounded-[12px] object-contain shadow-lg"
              />
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}

export default function ProfileAvatar({
  src,
  name = "User",
  subtitle = "",
  sizeClass = "w-9 h-9",
  textClass = "text-[12px]",
  bgClass = "bg-[#eff4ff] text-[#2563eb]",
  ringClass = "",
  enlargeable = true,
  className = "",
}) {
  const resolvedSrc = getFileUrl(src);
  const [imgError, setImgError] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [resolvedSrc]);

  const initial = String(name || "U").trim().charAt(0).toUpperCase() || "U";
  const hasValidImage = Boolean(resolvedSrc) && !imgError;

  if (!hasValidImage) {
    return (
      <div
        className={`${sizeClass} rounded-full ${bgClass} ${ringClass} font-extrabold ${textClass} grid place-items-center flex-shrink-0 select-none ${className}`.trim()}
        aria-label={name}
      >
        {initial}
      </div>
    );
  }

  if (!enlargeable) {
    return (
      <div
        className={`${sizeClass} rounded-full overflow-hidden ${bgClass} ${ringClass} flex-shrink-0 ${className}`.trim()}
      >
        <img
          src={resolvedSrc}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setLightboxOpen(true);
        }}
        title="Click to enlarge profile photo"
        aria-label={`Enlarge ${name} profile photo`}
        className={`group/avatar relative ${sizeClass} rounded-full overflow-hidden ${bgClass} ${ringClass} flex-shrink-0 cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[#2563eb] transition-transform hover:scale-[1.04] ${className}`.trim()}
      >
        <img
          src={resolvedSrc}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center bg-black/35 text-white opacity-0 transition-opacity group-hover/avatar:opacity-100"
        >
          <ZoomIn size={14} />
        </span>
      </button>

      <ProfileImageLightbox
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        imageUrl={resolvedSrc}
        name={name}
        subtitle={subtitle}
      />
    </>
  );
}
