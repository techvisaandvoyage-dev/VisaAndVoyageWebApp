import { useEffect, useState } from "react";
import { AlertTriangle, Download, FileText, Loader2 } from "lucide-react";
import { api } from "../../store/authStore";
import Modal from "./Modal";

const inferMimeType = (value = "") => {
  const clean = String(value || "").split("?")[0].split("#")[0].toLowerCase();
  if (clean.endsWith(".pdf")) return "application/pdf";
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".gif")) return "image/gif";
  if (clean.endsWith(".bmp")) return "image/bmp";
  if (clean.endsWith(".svg")) return "image/svg+xml";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  return "";
};

export default function FilePreviewModal({ isOpen, onClose, previewFile }) {
  const [resolvedUrl, setResolvedUrl] = useState("");
  const [resolvedType, setResolvedType] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");

  const rawSourcePath = String(previewFile?.sourcePath || previewFile?.url || "").trim();
  const fallbackUrl = String(previewFile?.url || "").trim();
  const explicitType = String(previewFile?.type || "").trim();

  useEffect(() => {
    if (!isOpen || !previewFile) {
      setResolvedUrl("");
      setResolvedType("");
      setLoading(false);
      setLoadError("");
      return undefined;
    }

    const source = rawSourcePath || fallbackUrl;
    if (!source) {
      setLoadError("Document URL is missing.");
      return undefined;
    }

    if (/^(?:blob:|data:)/i.test(source)) {
      setResolvedUrl(source);
      setResolvedType(explicitType || inferMimeType(previewFile?.name || ""));
      setLoading(false);
      setLoadError("");
      return undefined;
    }

    let cancelled = false;
    let objectUrl = "";
    setLoading(true);
    setLoadError("");
    setResolvedUrl("");
    setResolvedType(explicitType || inferMimeType(source));

    api
      .get("/admin/applications/download-document", {
        params: { path: source, inline: 1 },
        responseType: "blob",
      })
      .then((response) => {
        if (cancelled) return;
        const blob = response?.data;
        if (!(blob instanceof Blob) || blob.size === 0) {
          throw new Error("Empty document response.");
        }
        const blobType = String(blob.type || "").trim();
        const inferred = inferMimeType(source);
        const finalType =
          blobType && blobType !== "application/octet-stream"
            ? blobType
            : inferred || explicitType;
        objectUrl = URL.createObjectURL(blob);
        setResolvedUrl(objectUrl);
        setResolvedType(finalType);
        setLoading(false);
      })
      .catch(async (err) => {
        if (cancelled) return;
        let serverMessage = "";
        const errBlob = err?.response?.data;
        if (errBlob instanceof Blob) {
          try {
            const text = await errBlob.text();
            const parsed = JSON.parse(text);
            serverMessage = parsed?.message || "";
          } catch {
            serverMessage = "";
          }
        } else {
          serverMessage = err?.response?.data?.message || "";
        }

        if (/^https?:\/\/(?:storage\.googleapis\.com|firebasestorage\.googleapis\.com)\//i.test(fallbackUrl)) {
          setResolvedUrl(fallbackUrl);
          setResolvedType(inferMimeType(fallbackUrl) || explicitType);
          setLoading(false);
          return;
        }

        setLoadError(serverMessage || "Document file could not be found in storage.");
        setLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [isOpen, previewFile, rawSourcePath, fallbackUrl, explicitType]);

  if (!previewFile) return null;

  const activeUrl = resolvedUrl || "";
  const effectiveType = resolvedType || explicitType || inferMimeType(rawSourcePath || fallbackUrl);
  const extFromSource = inferMimeType(rawSourcePath || fallbackUrl);
  const isImage =
    /^image\//i.test(effectiveType) ||
    /^image\//i.test(extFromSource) ||
    /\.(png|jpe?g|gif|webp|bmp|svg)($|\?)/i.test(rawSourcePath || activeUrl);
  const isPdf =
    !isImage &&
    (effectiveType.toLowerCase().includes("pdf") ||
      extFromSource === "application/pdf" ||
      /\.pdf($|\?)/i.test(rawSourcePath || activeUrl));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={previewFile.name || "Document Preview"}
      size="4xl"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-border bg-surface px-4 py-3 sm:px-6">
          <h3 className="font-semibold text-text-primary">
            {previewFile.name || "Document Preview"}
          </h3>
          {(activeUrl || fallbackUrl) && !loadError && (
            <a
              href={activeUrl || fallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-1.5 text-sm font-medium text-text-primary transition-colors hover:bg-surface-3"
            >
              <Download size={14} />
              Open Original
            </a>
          )}
        </div>
        <div className="relative flex-1 overflow-hidden bg-background">
          {loading ? (
            <div className="flex h-full min-h-[60vh] w-full flex-col items-center justify-center gap-3 p-8 text-text-muted">
              <Loader2 size={32} className="animate-spin text-primary" />
              <p className="text-sm font-medium">Loading document preview...</p>
            </div>
          ) : loadError ? (
            <div className="flex h-full min-h-[60vh] w-full items-center justify-center p-8 text-center text-text-muted">
              <div className="flex max-w-md flex-col items-center gap-3">
                <AlertTriangle size={40} className="text-amber-500" />
                <p className="text-sm font-semibold text-text-primary">Preview unavailable</p>
                <p className="text-xs leading-relaxed text-text-muted">{loadError}</p>
              </div>
            </div>
          ) : isImage ? (
            <div className="flex h-full min-h-[60vh] max-h-[72vh] w-full items-center justify-center overflow-auto p-4">
              <img
                src={activeUrl}
                alt={previewFile.name || "Document Preview"}
                className="max-h-[66vh] max-w-full rounded-lg object-contain shadow-sm"
              />
            </div>
          ) : isPdf ? (
            <iframe
              src={activeUrl}
              title={previewFile.name || "Document Preview"}
              className="h-full min-h-[66vh] w-full border-none bg-white"
            />
          ) : (
            <div className="flex h-full min-h-[60vh] w-full items-center justify-center p-8 text-center text-text-muted">
              <div className="flex max-w-sm flex-col items-center gap-3">
                <FileText size={48} className="text-border" />
                <p>Preview is not available for this file type.</p>
                {activeUrl && (
                  <a
                    href={activeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 text-sm font-medium text-cyan hover:underline"
                  >
                    Download to view
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
