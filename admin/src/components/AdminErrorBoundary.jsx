import { Component } from "react";

const CHUNK_RELOAD_KEY = "vv_admin_chunk_reload_at";

const isChunkLoadError = (err) => {
  const msg = String(err?.message || err || "").toLowerCase();
  return (
    msg.includes("dynamically imported module") ||
    msg.includes("failed to fetch dynamically imported module") ||
    msg.includes("importing a module script failed") ||
    msg.includes("chunkloaderror") ||
    msg.includes("loading css chunk")
  );
};

/**
 * Prevents blank white screen in production if a cached tab loads stale /assets/* chunks
 * right after a new deploy or encounters an unexpected render error.
 */
export default class AdminErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("[AdminErrorBoundary]", error, info?.componentStack);
    if (typeof window !== "undefined" && isChunkLoadError(error)) {
      try {
        const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
        if (Date.now() - lastReload > 15000) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
          window.location.reload();
        }
      } catch {
        // fallback to manual Reload UI below
      }
    }
  }

  render() {
    if (this.state.error) {
      const msg = String(this.state.error?.message || this.state.error || "Unknown error");
      return (
        <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center px-6 py-10 font-sans">
          <div className="w-full max-w-lg rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-sm text-left">
            <h1 className="text-xl font-bold text-[#0b1220] mb-2">
              Admin Panel could not load
            </h1>
            <p className="text-sm text-[#475569] mb-4">
              This usually happens when your browser holds an older cached build right after a new deployment.
            </p>
            <pre className="text-xs text-[#b91c1c] whitespace-pre-wrap break-words mb-5 bg-[#fef2f2] p-3 rounded-xl border border-[#fecaca]">
              {msg}
            </pre>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="px-4 py-2 rounded-xl bg-[#2563eb] text-white text-sm font-semibold hover:bg-[#1d4ed8] cursor-pointer"
                onClick={() => window.location.reload()}
              >
                Reload Admin
              </button>
              <span className="text-xs text-[#64748b]">
                Or press Ctrl+Shift+R for a hard refresh.
              </span>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
