import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Bot,
  Briefcase,
  Check,
  CheckCheck,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Headphones,
  Mail,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Phone,
  Plane,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Smile,
  Sparkles,
  Ticket,
  UserCheck,
  X,
  Zap,
} from "lucide-react";
import { api } from "../../store/authStore";

const STATUS_META = {
  AI_PENDING: {
    label: "Bot Active",
    badgeClass: "bg-sky-500/12 text-sky-400 border-sky-500/25",
    icon: Bot,
  },
  HUMAN_PENDING: {
    label: "Waiting for Agent",
    badgeClass: "bg-amber-500/18 text-amber-300 border-amber-500/35",
    icon: AlertCircle,
  },
  HUMAN_CONNECTED: {
    label: "With Agent",
    badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    icon: UserCheck,
  },
  RESOLVED: {
    label: "Resolved",
    badgeClass: "bg-surface-3 text-text-muted border-border",
    icon: CheckCircle,
  },
};

const QUICK_EMOJIS = ["😊", "👋", "🙏", "👍", "✅", "📄", "✈️", "🛂", "💬", "⚡"];

const CANNED_REPLIES = [
  {
    label: "Greeting + Case Check",
    text: "Hello! Thanks for reaching out to Visa & Voyage Support. Let me check your visa application details right away.",
  },
  {
    label: "Documents Under Review",
    text: "Your submitted documents are currently under review by our verification team. We will notify you as soon as there is an update.",
  },
  {
    label: "Request Passport / Docs",
    text: "Please upload a clear scan of your passport (front & back) on your application dashboard, or share your Google Drive folder link with Viewer access.",
  },
  {
    label: "Payment / Refund Timeline",
    text: "Eligible refunds are processed to your original payment method within 1–3 business days. Please share your Application ID if you'd like me to verify your transaction.",
  },
];

const SYSTEM_EVENT_PREFIXES = [
  "conversation has been resolved.",
  "an agent has closed the conversation.",
  "an agent has joined the chat.",
];

const stripRegionalFlags = (str) =>
  String(str || "")
    .replace(/[\u{1F1E6}-\u{1F1FF}]{2}\s*/gu, "")
    .trim();

const formatReadableText = (text) => {
  const raw = String(text || "");
  if (raw.startsWith("APP_SELECT_")) {
    return `Selected Visa Application #${raw.replace("APP_SELECT_", "").trim()}`;
  }
  return stripRegionalFlags(raw);
};

const formatRelativeTime = (dateValue) => {
  if (!dateValue) return "";
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return "";
  const diffSec = Math.floor((Date.now() - dt.getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24 && dt.getDate() === new Date().getDate()) {
    return dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (dt.toDateString() === yesterday.toDateString()) return "Yesterday";
  return dt.toLocaleDateString([], { day: "2-digit", month: "short" });
};

const getMessageDayLabel = (dateValue) => {
  if (!dateValue) return "Today";
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return "Today";
  const today = new Date();
  if (dt.toDateString() === today.toDateString()) return "Today";
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (dt.toDateString() === yesterday.toDateString()) return "Yesterday";
  return dt.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" });
};

const classifyMessage = (m) => {
  if (!m) return "user";
  if (m.sender === "user") return "user";
  const lower = String(m.text || "").trim().toLowerCase();
  const isSystemSender = m.senderId === "system";
  if (isSystemSender && SYSTEM_EVENT_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return "system_event";
  }
  if (
    isSystemSender ||
    m.type === "chips" ||
    m.type === "application_cards" ||
    m.type === "human_escalation"
  ) {
    return "bot";
  }
  return "agent";
};

const renderAvatar = (name, sizeClass = "w-10 h-10 text-xs") => {
  const initials = (name || "U")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const colors = [
    "bg-[linear-gradient(135deg,#FF6B6B_0%,#FF8E53_100%)]",
    "bg-[linear-gradient(135deg,#4E65FF_0%,#92EFFD_100%)]",
    "bg-[linear-gradient(135deg,#00C6FF_0%,#0072FF_100%)]",
    "bg-[linear-gradient(135deg,#7F00FF_0%,#E100FF_100%)]",
    "bg-[linear-gradient(135deg,#11998e_0%,#38ef7d_100%)]",
    "bg-[linear-gradient(135deg,#f857a6_0%,#ff5858_100%)]",
  ];
  const colorIndex = (initials.charCodeAt(0) || 65) % colors.length;

  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center text-white font-bold uppercase tracking-wider ${colors[colorIndex]} border border-white/15 shadow-sm flex-shrink-0 select-none`}
    >
      {initials || "U"}
    </div>
  );
};

/** Renders a long VisaBot message cleanly with optional expand/collapse so long summaries don't overwhelm the thread. */
function BotMessageCard({ message }) {
  const cleanText = formatReadableText(message.text);
  const isLong = cleanText.length > 340 || cleanText.split("\n").length > 8;
  const [expanded, setExpanded] = useState(!isLong);

  const displayText =
    isLong && !expanded
      ? `${cleanText.split("\n").slice(0, 6).join("\n").slice(0, 280)}...`
      : cleanText;

  return (
    <div className="rounded-2xl rounded-tl-sm border border-indigo-500/25 bg-indigo-500/[0.06] px-4 py-3 text-xs leading-relaxed text-text-primary shadow-xs">
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-indigo-500/15">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-400">
          <Bot size={12} />
          <span>VisaBot • Automated Reply</span>
        </span>
        {isLong && (
          <button
            type="button"
            onClick={() => setExpanded((p) => !p)}
            className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-cyan hover:underline cursor-pointer"
          >
            {expanded ? (
              <>
                Collapse <ChevronUp size={11} />
              </>
            ) : (
              <>
                Show full ({cleanText.split("\n").length} lines) <ChevronDown size={11} />
              </>
            )}
          </button>
        )}
      </div>

      <div style={{ whiteSpace: "pre-line" }}>{displayText}</div>

      {message.type === "application_cards" &&
        Array.isArray(message.applicationsData) &&
        message.applicationsData.length > 0 && (
          <div className="mt-2.5 pt-2 border-t border-indigo-500/15 space-y-1.5">
            <p className="text-[10px] font-semibold text-text-muted">
              Applications shown to customer ({message.applicationsData.length}):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {message.applicationsData.map((app, i) => (
                <span
                  key={app.applicationId || i}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1 text-[10px] font-medium text-text-secondary"
                >
                  <Plane size={10} className="text-cyan" />
                  <span>{app.countryName}</span>
                  <span className="font-mono text-[9px] text-cyan">#{app.applicationId}</span>
                </span>
              ))}
            </div>
          </div>
        )}

      {message.type === "chips" && Array.isArray(message.options) && message.options.length > 0 && (
        <div className="mt-2.5 pt-2 border-t border-indigo-500/15 flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-text-muted mr-0.5">Options offered:</span>
          {message.options.map((opt, idx) => (
            <span
              key={idx}
              className="rounded-full bg-surface border border-border px-2 py-0.5 text-[10px] font-medium text-text-secondary"
            >
              {opt}
            </span>
          ))}
        </div>
      )}

      {message.type === "human_escalation" && (
        <div className="mt-2 pt-2 border-t border-amber-500/20">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 px-2.5 py-0.5 text-[10px] font-semibold">
            <Headphones size={10} /> Escalated to Human Queue
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Industry-standard 3-pane SaaS Customer Support Helpdesk:
 * 1. Priority-sorted Queue (Human Queue, Open, Unread, Closed)
 * 2. Role-separated Conversation Stream (Customer vs VisaBot vs System Event vs Human Agent)
 * 3. Customer Profile + Linked Visa Application Context Inspector
 */
export default function SupportChatWorkspace() {
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState("1");
  const [activeTab, setActiveTab] = useState("all"); // "human" | "all" | "unread" | "resolved"
  const [search, setSearch] = useState("");
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showCannedMenu, setShowCannedMenu] = useState(false);
  const [showInspector, setShowInspector] = useState(true);
  const [copiedField, setCopiedField] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const typingTimeoutRef = useRef(null);
  const messagesEndRef = useRef(null);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) || null,
    [conversations, selectedId]
  );

  const fetchConversations = async (manual = false) => {
    try {
      if (manual) setRefreshing(true);
      const { data } = await api.get("/admin/chat/conversations");
      if (data?.success && Array.isArray(data.conversations)) {
        setConversations(data.conversations);
        if (data.conversations.length > 0) {
          setSelectedId((prev) => {
            if (prev === "1" || !data.conversations.some((c) => c.id === prev)) {
              const priorityFirst =
                data.conversations.find((c) => c.status === "HUMAN_PENDING") ||
                data.conversations.find((c) => c.status !== "RESOLVED") ||
                data.conversations[0];
              return priorityFirst.id;
            }
            return prev;
          });
        }
      }
    } catch (err) {
      console.error("Failed to load live conversations:", err);
    } finally {
      if (manual) setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchConversations(false);
    const interval = setInterval(() => fetchConversations(false), 3000);
    return () => clearInterval(interval);
  }, []);

  // Auto-clear unread badge when an agent opens a thread
  useEffect(() => {
    if (activeConversation && activeConversation.unread > 0) {
      api
        .post(`/support/conversations/${activeConversation.id}`, { unread: 0 })
        .then(({ data }) => {
          if (data?.success && data?.conversation) {
            setConversations((prev) =>
              prev.map((c) => (c.id === activeConversation.id ? data.conversation : c))
            );
          }
        })
        .catch((err) => console.error("Failed to reset unread count:", err));
    }
  }, [selectedId, activeConversation?.id]);

  // Smooth scroll when thread or messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.id, activeConversation?.messages?.length, isTyping]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  const counts = useMemo(() => {
    const isClosed = (c) => c.status === "RESOLVED" || !c.active;
    const openCount = conversations.filter((c) => !isClosed(c)).length;
    const waitingHuman = conversations.filter(
      (c) => !isClosed(c) && c.status === "HUMAN_PENDING"
    ).length;
    const humanQueue = conversations.filter(
      (c) => !isClosed(c) && (c.status === "HUMAN_PENDING" || c.status === "HUMAN_CONNECTED")
    ).length;
    const unreadTotal = conversations.reduce(
      (sum, c) => (!isClosed(c) ? sum + (c.unread || 0) : sum),
      0
    );
    const closedCount = conversations.filter((c) => isClosed(c)).length;
    return { openCount, waitingHuman, humanQueue, unreadTotal, closedCount };
  }, [conversations]);

  const filteredConversations = useMemo(() => {
    const isClosed = (c) => c.status === "RESOLVED" || !c.active;
    const filtered = conversations.filter((c) => {
      if (activeTab === "resolved" && !isClosed(c)) return false;
      if (activeTab === "all" && isClosed(c)) return false;
      if (activeTab === "unread" && (isClosed(c) || !c.unread)) return false;
      if (
        activeTab === "human" &&
        (isClosed(c) || (c.status !== "HUMAN_PENDING" && c.status !== "HUMAN_CONNECTED"))
      ) {
        return false;
      }

      if (search.trim()) {
        const query = search.toLowerCase().trim();
        const ticket = String(
          c.ticketId || `TKT-${String(c.id || "").slice(-6).toUpperCase()}`
        ).toLowerCase();
        return (
          String(c.name || "").toLowerCase().includes(query) ||
          String(c.email || "").toLowerCase().includes(query) ||
          String(c.phone || "").toLowerCase().includes(query) ||
          String(c.subject || "").toLowerCase().includes(query) ||
          ticket.includes(query)
        );
      }
      return true;
    });

    // Prioritize Waiting for Human -> Active Agent -> Unread -> Latest activity
    return [...filtered].sort((a, b) => {
      const rank = (c) => {
        if (c.status === "HUMAN_PENDING") return 0;
        if (c.status === "HUMAN_CONNECTED") return 1;
        if ((c.unread || 0) > 0) return 2;
        return 3;
      };
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
    });
  }, [conversations, activeTab, search]);

  const handleSendMessage = async () => {
    if (!inputText.trim() || !activeConversation) return;

    const textToSend = inputText;
    setInputText("");
    setShowEmojiPicker(false);
    setShowCannedMenu(false);
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    try {
      await api.post(`/admin/chat/conversations/${activeConversation.id}/typing`, {
        isTyping: false,
      });
      const { data } = await api.post(`/admin/chat/conversations/${activeConversation.id}/reply`, {
        text: textToSend,
      });

      if (data?.success && data?.conversation) {
        setConversations((prev) =>
          prev.map((c) => (c.id === activeConversation.id ? data.conversation : c))
        );
      }
    } catch (err) {
      console.error("Failed to send live support reply:", err);
    }
  };

  const handleUpdateStatus = async (status) => {
    if (!activeConversation) return;
    try {
      const { data } = await api.post(
        `/admin/chat/conversations/${activeConversation.id}/status`,
        { status }
      );
      if (data?.success && data?.conversation) {
        setConversations((prev) =>
          prev.map((c) => (c.id === activeConversation.id ? data.conversation : c))
        );
      }
    } catch (err) {
      console.error("Failed to update conversation status:", err);
    }
  };

  const handleComposerChange = async (value) => {
    setInputText(value);
    if (!activeConversation) return;

    try {
      await api.post(`/admin/chat/conversations/${activeConversation.id}/typing`, {
        isTyping: value.trim().length > 0,
      });
    } catch (err) {
      console.error("Failed to update admin typing state:", err);
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(async () => {
      try {
        await api.post(`/admin/chat/conversations/${activeConversation.id}/typing`, {
          isTyping: false,
        });
      } catch (err) {
        console.error("Failed to clear admin typing state:", err);
      }
    }, 6000);
  };

  const handleCopy = (key, value) => {
    if (!value) return;
    navigator.clipboard?.writeText(String(value));
    setCopiedField(key);
    setTimeout(() => setCopiedField(""), 1800);
  };

  const activeTicketId = activeConversation
    ? activeConversation.ticketId ||
      `TKT-${String(activeConversation.id || "").slice(-6).toUpperCase()}`
    : "";

  const activeStatusMeta =
    STATUS_META[activeConversation?.status] || STATUS_META.AI_PENDING;

  // Group timeline messages with real day separators
  const groupedMessages = useMemo(() => {
    const msgs = Array.isArray(activeConversation?.messages) ? activeConversation.messages : [];
    let lastDay = "";
    return msgs.map((m) => {
      const dayLabel = getMessageDayLabel(m.createdAt);
      const showDayDivider = dayLabel !== lastDay;
      lastDay = dayLabel;
      return { ...m, dayLabel, showDayDivider, role: classifyMessage(m) };
    });
  }, [activeConversation?.messages]);

  return (
    <div className="flex w-full bg-surface rounded-3xl border border-border overflow-hidden h-[calc(100vh-170px)] min-h-[660px] shadow-sm">
      {/* PANE 1: PRIORITIZED SUPPORT QUEUE */}
      <div className="w-[330px] xl:w-[355px] border-r border-border flex flex-col bg-surface flex-shrink-0">
        <div className="p-4 border-b border-border space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-base font-bold text-text-primary flex items-center gap-2">
                <span>Support Inbox</span>
                {counts.waitingHuman > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold animate-pulse">
                    {counts.waitingHuman} waiting
                  </span>
                )}
              </h1>
              <p className="text-[11px] text-text-muted mt-0.5">
                {counts.openCount} open • {counts.closedCount} resolved
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchConversations(true)}
              title="Refresh conversations"
              className="p-2 rounded-xl border border-border bg-surface-2 text-text-secondary hover:text-cyan hover:border-cyan/40 transition-colors cursor-pointer"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin text-cyan" : ""} />
            </button>
          </div>

          <div className="relative flex items-center">
            <Search className="absolute left-3 h-3.5 w-3.5 text-text-muted pointer-events-none" />
            <input
              type="text"
              placeholder="Search name, email, topic, TKT..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-surface-2 border border-border rounded-xl py-2 pl-9 pr-8 text-xs focus:outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/15 text-text-primary placeholder:text-text-muted"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 p-1 rounded-md text-text-muted hover:text-text-primary cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Queue Switcher */}
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-surface-2 p-1 border border-border text-[11px] font-semibold">
            {[
              { id: "all", label: "Open", count: counts.openCount },
              { id: "human", label: "Agent", count: counts.humanQueue },
              { id: "unread", label: "Unread", count: counts.unreadTotal },
              { id: "resolved", label: "Closed", count: counts.closedCount },
            ].map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1.5 px-1 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 ${
                    selected
                      ? "bg-surface text-cyan shadow-xs border border-border"
                      : "text-text-muted hover:text-text-primary"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold ${
                        tab.id === "unread" && tab.count > 0
                          ? "bg-red-500 text-white"
                          : tab.id === "human" && counts.waitingHuman > 0
                          ? "bg-amber-500 text-white"
                          : selected
                          ? "bg-cyan/15 text-cyan"
                          : "bg-surface-3 text-text-muted"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto divide-y divide-border/50">
          {filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center text-text-muted h-64">
              <MessageSquare className="h-8 w-8 text-border mb-2" />
              <p className="text-xs font-semibold text-text-secondary">Queue is empty</p>
              <p className="text-[11px] text-text-muted mt-1">
                No tickets match the current filter.
              </p>
            </div>
          ) : (
            filteredConversations.map((c) => {
              const isActive = c.id === selectedId;
              const lastMsg = c.messages?.[c.messages.length - 1];
              const meta = STATUS_META[c.status] || STATUS_META.AI_PENDING;
              const ticketCode =
                c.ticketId || `TKT-${String(c.id || "").slice(-6).toUpperCase()}`;
              const cleanPreview = formatReadableText(
                lastMsg?.text || c.lastMessage || "Started a support chat"
              );
              const cleanSubject = formatReadableText(c.subject || "Support Inquiry");

              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full px-4 py-3.5 flex gap-3 text-left transition-colors relative cursor-pointer border-l-[3px] ${
                    isActive
                      ? "bg-cyan/8 border-cyan"
                      : c.status === "HUMAN_PENDING"
                      ? "bg-amber-500/[0.04] hover:bg-amber-500/[0.08] border-amber-500/70"
                      : "hover:bg-surface-2/60 border-transparent"
                  }`}
                >
                  <div className="relative flex-shrink-0 pt-0.5">
                    {renderAvatar(c.name, "w-9 h-9 text-[11px]")}
                    {c.status !== "RESOLVED" && (
                      <span
                        className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-surface ${
                          c.status === "HUMAN_PENDING"
                            ? "bg-amber-400 animate-ping"
                            : c.status === "HUMAN_CONNECTED"
                            ? "bg-emerald-500"
                            : "bg-sky-400"
                        }`}
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex justify-between items-center gap-2">
                      <h4 className="text-xs font-bold text-text-primary truncate">{c.name}</h4>
                      <span className="text-[10px] text-text-muted shrink-0">
                        {formatRelativeTime(c.updatedAt) || lastMsg?.time || ""}
                      </span>
                    </div>

                    <p className="text-[11px] font-medium text-text-secondary truncate">
                      {cleanSubject}
                    </p>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-mono font-bold text-cyan bg-cyan/10 px-1.5 py-0.5 rounded">
                        {ticketCode}
                      </span>
                      <span
                        className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <p className="text-[11px] text-text-muted truncate">{cleanPreview}</p>
                      {c.unread > 0 && c.status !== "RESOLVED" && (
                        <span className="flex h-4.5 min-w-[18px] px-1.5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shrink-0">
                          {c.unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Sync Indicator */}
        <div className="px-4 py-2.5 border-t border-border bg-surface-2/30 flex items-center justify-between text-[11px] text-text-muted">
          <span>
            {filteredConversations.length} shown ({conversations.length} total)
          </span>
          <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Live Sync
          </span>
        </div>
      </div>

      {/* PANE 2: TICKET CONVERSATION WORKSPACE */}
      <div className="flex-1 flex flex-col bg-surface min-w-0">
        {!activeConversation ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-text-muted bg-surface-2/10">
            <div className="h-14 w-14 rounded-2xl bg-cyan/10 border border-cyan/20 flex items-center justify-center text-cyan mb-3">
              <MessageSquare className="h-7 w-7" />
            </div>
            <h3 className="text-sm font-bold text-text-primary mb-1">Select a Support Ticket</h3>
            <p className="text-xs text-text-muted max-w-[290px]">
              Choose a conversation on the left to inspect VisaBot history, review customer details, or reply live.
            </p>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <div className="px-5 py-3.5 border-b border-border flex flex-wrap items-center justify-between gap-3 bg-surface-2/40 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {renderAvatar(activeConversation.name, "w-10 h-10 text-xs")}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-text-primary truncate">
                      {activeConversation.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleCopy("ticket", activeTicketId)}
                      title="Copy ticket ID"
                      className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-cyan bg-cyan/10 hover:bg-cyan/18 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                    >
                      <span>{activeTicketId}</span>
                      {copiedField === "ticket" ? <Check size={10} /> : <Copy size={10} />}
                    </button>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border ${activeStatusMeta.badgeClass}`}
                    >
                      <activeStatusMeta.icon size={10} />
                      {activeStatusMeta.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-text-muted mt-0.5 flex flex-wrap items-center gap-x-2">
                    <span className="font-medium text-text-secondary truncate max-w-[220px]">
                      {formatReadableText(activeConversation.subject || "Support Inquiry")}
                    </span>
                    <span className="text-text-muted/60">•</span>
                    <span>
                      {activeConversation.messageCount || activeConversation.messages?.length || 0} msgs
                    </span>
                    {activeConversation.updatedAt && (
                      <>
                        <span className="text-text-muted/60">•</span>
                        <span>Active {formatRelativeTime(activeConversation.updatedAt)}</span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {activeConversation.status === "AI_PENDING" && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus("HUMAN_CONNECTED")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-cyan/35 bg-cyan/12 text-cyan hover:bg-cyan/20 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Headphones className="h-3.5 w-3.5" /> Take Over
                  </button>
                )}
                {activeConversation.status === "HUMAN_PENDING" && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus("HUMAN_CONNECTED")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 text-white hover:bg-amber-600 text-xs font-bold transition-colors shadow-sm cursor-pointer"
                  >
                    <Zap className="h-3.5 w-3.5" /> Accept Request
                  </button>
                )}
                {activeConversation.status === "HUMAN_CONNECTED" && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus("AI_PENDING")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-surface-2 text-text-secondary hover:text-text-primary hover:bg-surface-3 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Return to Bot
                  </button>
                )}
                {activeConversation.status !== "RESOLVED" ? (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus("RESOLVED")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/12 text-emerald-400 hover:bg-emerald-500/20 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <CheckCircle className="h-3.5 w-3.5" /> Mark Resolved
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus("AI_PENDING")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-surface-2 text-text-secondary hover:text-text-primary hover:bg-surface-3 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reopen
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowInspector((prev) => !prev)}
                  title={showInspector ? "Hide customer & visa panel" : "Show customer & visa panel"}
                  className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                    showInspector
                      ? "border-cyan/35 bg-cyan/10 text-cyan"
                      : "border-border bg-surface-2 text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {showInspector ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
                </button>
              </div>
            </div>

            {/* Contextual Mode Guidance Bar (Makes Bot vs Agent state immediately clear) */}
            {activeConversation.status === "HUMAN_PENDING" && (
              <div className="px-5 py-2 border-b border-amber-500/30 bg-amber-500/12 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-amber-300 font-medium flex items-center gap-1.5">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>
                    Customer requested human support
                    {activeConversation.escalationReason
                      ? `: "${activeConversation.escalationReason}"`
                      : "."}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => handleUpdateStatus("HUMAN_CONNECTED")}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 text-white font-bold text-[11px] hover:bg-amber-600 cursor-pointer"
                >
                  Accept &amp; Join Chat
                </button>
              </div>
            )}

            {activeConversation.status === "AI_PENDING" && (
              <div className="px-5 py-2 border-b border-sky-500/20 bg-sky-500/[0.07] flex flex-wrap items-center justify-between gap-2 text-[11px] text-sky-300">
                <span className="flex items-center gap-1.5">
                  <Bot size={13} />
                  <span>
                    VisaBot is currently handling this chat automatically. Sending a manual reply below will pause the bot and assign the chat to you.
                  </span>
                </span>
              </div>
            )}

            {/* Clear Role-Separated Message Timeline */}
            <div className="flex-1 px-5 py-4 overflow-y-auto bg-surface-2/15 space-y-4">
              {groupedMessages.map((m) => (
                <div key={m.id} className="space-y-3">
                  {m.showDayDivider && (
                    <div className="flex items-center my-2">
                      <div className="flex-1 border-t border-border/50" />
                      <span className="px-3 text-[10px] text-text-muted font-bold tracking-wider uppercase bg-surface py-0.5 border border-border/60 rounded-full">
                        {m.dayLabel}
                      </span>
                      <div className="flex-1 border-t border-border/50" />
                    </div>
                  )}

                  {m.role === "system_event" ? (
                    <div className="flex justify-center">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-border bg-surface text-[11px] text-text-muted">
                        <Clock size={11} />
                        <span>{m.text}</span>
                        <span className="text-[10px] opacity-70">• {m.time}</span>
                      </span>
                    </div>
                  ) : m.role === "bot" ? (
                    <div className="flex justify-start">
                      <div className="flex gap-2.5 max-w-[82%]">
                        <div className="w-7 h-7 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 grid place-items-center shrink-0 mt-0.5">
                          <Bot size={14} />
                        </div>
                        <div className="min-w-0">
                          <BotMessageCard message={m} />
                          <div className="mt-1 text-[10px] text-text-muted px-1">{m.time}</div>
                        </div>
                      </div>
                    </div>
                  ) : m.role === "user" ? (
                    <div className="flex justify-start">
                      <div className="flex gap-2.5 max-w-[78%]">
                        {renderAvatar(activeConversation.name, "w-7 h-7 text-[10px] mt-0.5")}
                        <div>
                          <div
                            className="rounded-2xl rounded-tl-sm bg-surface border border-border px-4 py-2.5 text-xs leading-relaxed text-text-primary shadow-xs"
                            style={{ whiteSpace: "pre-line" }}
                          >
                            {formatReadableText(m.text)}
                          </div>
                          <div className="mt-1 text-[10px] text-text-muted px-1">
                            {activeConversation.name} • {m.time}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Real Human Support Agent reply */
                    <div className="flex justify-end">
                      <div className="flex gap-2.5 max-w-[78%] flex-row-reverse">
                        <div className="min-w-0">
                          <div
                            className="rounded-2xl rounded-tr-sm bg-blue-600 text-white px-4 py-2.5 text-xs leading-relaxed font-medium shadow-xs"
                            style={{ whiteSpace: "pre-line" }}
                          >
                            {m.text}
                          </div>
                          <div className="flex items-center justify-end gap-1.5 mt-1 text-[10px] text-text-muted">
                            <span>Support Agent • {m.time}</span>
                            <CheckCheck className="h-3.5 w-3.5 text-cyan" />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {isTyping && (
                <div className="flex justify-start">
                  <div className="flex gap-2.5">
                    {renderAvatar(activeConversation.name, "w-7 h-7 text-[10px] mt-0.5 animate-pulse")}
                    <div className="bg-surface border border-border rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-text-muted animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-text-muted animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-text-muted animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Composer or Resolved State Notice */}
            {activeConversation.status === "RESOLVED" ? (
              <div className="p-4 border-t border-border bg-surface-2/40 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-text-secondary flex items-center gap-2">
                  <CheckCircle size={15} className="text-emerald-400" />
                  <span>
                    This ticket is resolved. Reopen it to send a follow-up message.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleUpdateStatus("HUMAN_CONNECTED")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-cyan/35 bg-cyan/10 text-cyan hover:bg-cyan/20 text-xs font-bold transition-colors cursor-pointer"
                >
                  <RotateCcw size={13} /> Reopen &amp; Reply
                </button>
              </div>
            ) : (
              <div className="p-3.5 border-t border-border flex-shrink-0 bg-surface space-y-2.5">
                {showCannedMenu && (
                  <div className="rounded-2xl border border-border bg-surface-2/80 p-2.5 space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[11px] font-bold text-text-secondary flex items-center gap-1.5">
                        <Sparkles size={12} className="text-cyan" /> Canned Quick Replies
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowCannedMenu(false)}
                        className="text-text-muted hover:text-text-primary cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {CANNED_REPLIES.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => {
                            setInputText(item.text);
                            setShowCannedMenu(false);
                          }}
                          className="text-left rounded-xl border border-border bg-surface hover:border-cyan/40 px-2.5 py-2 transition-colors cursor-pointer"
                        >
                          <p className="text-[11px] font-bold text-cyan">{item.label}</p>
                          <p className="text-[10px] text-text-muted truncate mt-0.5">{item.text}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-border bg-surface-2 focus-within:border-cyan focus-within:ring-2 focus-within:ring-cyan/15 transition-all">
                  <textarea
                    rows={2}
                    value={inputText}
                    onChange={(e) => handleComposerChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder={`Reply as Support Agent to ${activeConversation.name}... (Enter to send)`}
                    className="w-full bg-transparent px-4 pt-3 pb-1 text-xs text-text-primary placeholder:text-text-muted focus:outline-none resize-none leading-relaxed"
                  />

                  <div className="px-3 pb-2.5 pt-1 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 relative">
                      <button
                        type="button"
                        onClick={() => {
                          setShowEmojiPicker((prev) => !prev);
                          setShowCannedMenu(false);
                        }}
                        title="Insert emoji"
                        className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-3 transition-colors cursor-pointer"
                      >
                        <Smile className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowCannedMenu((prev) => !prev);
                          setShowEmojiPicker(false);
                        }}
                        title="Insert saved response"
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                          showCannedMenu
                            ? "bg-cyan/15 text-cyan"
                            : "text-text-secondary hover:text-text-primary hover:bg-surface-3"
                        }`}
                      >
                        <Zap size={13} />
                        <span>Canned Replies</span>
                      </button>

                      {showEmojiPicker && (
                        <div className="absolute bottom-10 left-0 z-20 flex items-center gap-1 rounded-2xl border border-border bg-surface p-2 shadow-xl">
                          {QUICK_EMOJIS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => {
                                setInputText((prev) => `${prev}${emoji}`);
                                setShowEmojiPicker(false);
                              }}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-base transition-colors hover:bg-surface-2 cursor-pointer"
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleSendMessage}
                      disabled={!inputText.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold text-white transition-all shadow-sm bg-cyan hover:bg-cyan/90 disabled:opacity-45 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>
                        {activeConversation.status === "AI_PENDING" ? "Take Over & Send" : "Send Reply"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* PANE 3: CUSTOMER PROFILE + LINKED VISA CASE INSPECTOR */}
      {activeConversation && showInspector && (
        <aside className="hidden lg:flex w-[285px] xl:w-[300px] border-l border-border bg-surface-2/25 flex-col flex-shrink-0 overflow-y-auto p-4 space-y-4">
          <div className="text-center pt-1 pb-3 border-b border-border/70">
            <div className="flex justify-center mb-2.5">
              {renderAvatar(activeConversation.name, "w-14 h-14 text-base")}
            </div>
            <h4 className="text-sm font-bold text-text-primary truncate">{activeConversation.name}</h4>
            <p className="text-[11px] text-text-muted mt-0.5 truncate">
              {activeConversation.email || "No email"}
            </p>
            <div className="mt-2.5 flex justify-center">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${activeStatusMeta.badgeClass}`}
              >
                <activeStatusMeta.icon size={11} />
                {activeStatusMeta.label}
              </span>
            </div>
          </div>

          {/* Linked Visa Application Card (when user selected an application in chat) */}
          {activeConversation.selectedApplication && (
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                <Briefcase size={11} className="text-cyan" /> Selected Application
              </p>
              <div className="rounded-xl border border-cyan/30 bg-cyan/[0.06] p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-text-primary flex items-center gap-1.5">
                    <Plane size={13} className="text-cyan" />
                    {activeConversation.selectedApplication.countryName}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy("appId", activeConversation.selectedApplication.applicationId)
                    }
                    className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-cyan hover:underline cursor-pointer"
                  >
                    #{activeConversation.selectedApplication.applicationId}
                    {copiedField === "appId" ? <Check size={9} /> : <Copy size={9} />}
                  </button>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-text-muted">Visa Type</span>
                  <span className="text-text-primary font-medium">
                    {activeConversation.selectedApplication.visaType || "Standard"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-text-muted">App Status</span>
                  <span className="capitalize font-semibold text-text-primary">
                    {activeConversation.selectedApplication.status || "pending"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-text-muted flex items-center gap-1">
                    <CreditCard size={11} /> Payment
                  </span>
                  <span
                    className={`font-semibold capitalize ${
                      activeConversation.selectedApplication.paymentStatus === "completed"
                        ? "text-emerald-400"
                        : "text-amber-400"
                    }`}
                  >
                    {activeConversation.selectedApplication.paymentStatus || "pending"} (₹
                    {activeConversation.selectedApplication.fee || 0})
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Ticket & Contact Details */}
          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
              Ticket Details
            </p>
            <div className="rounded-xl border border-border bg-surface p-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-muted flex items-center gap-1.5">
                  <Ticket size={12} /> Ticket ID
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy("ticket2", activeTicketId)}
                  className="font-mono font-bold text-cyan text-[11px] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  {activeTicketId}
                  {copiedField === "ticket2" ? <Check size={9} /> : <Copy size={9} />}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-muted flex items-center gap-1.5">
                  <Mail size={12} /> Email
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy("email", activeConversation.email)}
                  className="text-text-primary truncate max-w-[145px] hover:text-cyan cursor-pointer text-right"
                  title={`Click to copy: ${activeConversation.email}`}
                >
                  {copiedField === "email"
                    ? "Copied!"
                    : activeConversation.email || "Not provided"}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-muted flex items-center gap-1.5">
                  <Phone size={12} /> Phone
                </span>
                <span className="text-text-primary truncate max-w-[145px]">
                  {activeConversation.phone || "Guest User"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-muted flex items-center gap-1.5">
                  <MessageSquare size={12} /> Messages
                </span>
                <span className="font-semibold text-text-primary">
                  {activeConversation.messageCount || activeConversation.messages?.length || 0}
                </span>
              </div>
            </div>
          </div>

          {/* Ticket Workflow Actions */}
          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
              Ticket Controls
            </p>
            <div className="grid grid-cols-1 gap-2">
              {activeConversation.status !== "HUMAN_CONNECTED" && (
                <button
                  type="button"
                  onClick={() => handleUpdateStatus("HUMAN_CONNECTED")}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-cyan/30 bg-cyan/10 hover:bg-cyan/18 py-2 text-xs font-semibold text-cyan transition-colors cursor-pointer"
                >
                  <Headphones size={13} /> Take Over Chat
                </button>
              )}
              {activeConversation.status !== "AI_PENDING" &&
                activeConversation.status !== "RESOLVED" && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus("AI_PENDING")}
                    className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface hover:bg-surface-2 py-2 text-xs font-semibold text-text-secondary transition-colors cursor-pointer"
                  >
                    <Bot size={13} /> Hand Back to VisaBot
                  </button>
                )}
              {activeConversation.status !== "RESOLVED" ? (
                <button
                  type="button"
                  onClick={() => handleUpdateStatus("RESOLVED")}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/12 hover:bg-emerald-500/20 py-2 text-xs font-semibold text-emerald-400 transition-colors cursor-pointer"
                >
                  <CheckCircle size={13} /> Resolve Ticket
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleUpdateStatus("HUMAN_CONNECTED")}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface hover:bg-surface-2 py-2 text-xs font-semibold text-text-primary transition-colors cursor-pointer"
                >
                  <RotateCcw size={13} /> Reopen Ticket
                </button>
              )}
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
