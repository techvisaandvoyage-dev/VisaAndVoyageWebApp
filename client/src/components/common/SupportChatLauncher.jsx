import { Suspense, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import { readConfigCache, subscribeConfigCache } from "../../utils/configCache";
import { lazyWithRetry } from "../../utils/lazyWithRetry";

const SupportChatWidget = lazyWithRetry(() => import("./SupportChatWidget"));

export default function SupportChatLauncher() {
  const location = useLocation();
  const [widgetLoaded, setWidgetLoaded] = useState(false);
  const [initialAction, setInitialAction] = useState(null);
  const [chatEnabled, setChatEnabled] = useState(() => {
    const cached = readConfigCache("customer-chat", null);
    return cached?.enabled !== false;
  });
  const [hasMobileStickyBar, setHasMobileStickyBar] = useState(false);

  useEffect(() => {
    return subscribeConfigCache("customer-chat", (cfg) => {
      if (cfg && typeof cfg === "object") {
        setChatEnabled(cfg.enabled !== false);
      }
    });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const checkStickyBar = () => {
      const isCompactViewport = window.innerWidth <= 1000;
      const barExists = Boolean(
        document.querySelector(
          '[data-mobile-sticky-bar="true"], #country-details-sticky-bottom-start-application-btn'
        )
      );
      setHasMobileStickyBar(isCompactViewport && barExists);
    };
    const timer = window.setTimeout(checkStickyBar, 120);
    window.addEventListener("resize", checkStickyBar, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", checkStickyBar);
    };
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const onOpenChat = () => {
      setInitialAction("start_chat");
      setWidgetLoaded(true);
    };
    window.addEventListener("open-support-chat", onOpenChat);
    return () => window.removeEventListener("open-support-chat", onOpenChat);
  }, []);

  if (!chatEnabled) return null;

  if (widgetLoaded) {
    return (
      <Suspense fallback={null}>
        <SupportChatWidget initialOpen initialAction={initialAction} />
      </Suspense>
    );
  }

  return (
    <div
      className={`support-chat-widget fixed right-6 z-[9999] font-sans select-none antialiased ${
        hasMobileStickyBar ? "has-mobile-sticky-bar bottom-[90px] sm:bottom-6" : "bottom-6"
      }`}
    >
      <button
        type="button"
        onClick={() => {
          setInitialAction(null);
          setWidgetLoaded(true);
        }}
        className="fab"
        aria-label="Open customer chat"
      >
        <MessageSquare size={28} />
        <i aria-hidden="true" />
      </button>
    </div>
  );
}
