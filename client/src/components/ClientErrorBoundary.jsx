import { Component } from "react";
import AtlasLoader from "./ui/AtlasLoader";
import { isStaleChunkError, triggerStaleAssetReload } from "../utils/lazyWithRetry";

/**
 * Catches lazy-route chunk failures and render errors so stale deploy tabs
 * auto-reload cleanly and unexpected errors show a themed recovery view.
 */
export default class ClientErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, reloading: false };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("[ClientErrorBoundary]", error, info?.componentStack);
    if (isStaleChunkError(error) && triggerStaleAssetReload()) {
      this.setState({ reloading: true });
    }
  }

  render() {
    if (this.state.reloading) {
      return <AtlasLoader />;
    }
    if (this.state.error) {
      const msg = String(this.state.error?.message || this.state.error || "Unknown error");
      return (
        <div className="min-h-screen w-full bg-[var(--bg,#EEDFC7)] text-[var(--ink,#2D2B22)] flex items-center justify-center px-6 py-10 font-sans">
          <div className="w-full max-w-lg rounded-2xl border border-[#2D2B22]/15 bg-[#FAF3E8] p-6 shadow-lg text-left">
            <h1 className="text-xl font-bold text-[#2D2B22] mb-2">This page couldn’t load</h1>
            <p className="text-sm text-[#6E6A59] mb-4">
              Often happens when the browser loads an old cached site after a new deploy, or when{" "}
              <code className="text-[#556832] font-semibold">/assets/*.js</code> returns HTML instead of JavaScript.
            </p>
            <pre className="text-xs text-[#991b1b] whitespace-pre-wrap break-words mb-6 bg-[#fef2f2] p-3 rounded-xl border border-[#fecaca]">
              {msg}
            </pre>
            <button
              type="button"
              className="px-4 py-2.5 rounded-xl bg-[var(--ac,#607938)] text-white text-sm font-semibold hover:brightness-95 cursor-pointer"
              onClick={() => window.location.reload()}
            >
              Reload
            </button>
            <p className="text-xs text-[#6E6A59] mt-5">
              Try a hard refresh (Ctrl+Shift+R) or open DevTools → Network → disable cache → reload.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
