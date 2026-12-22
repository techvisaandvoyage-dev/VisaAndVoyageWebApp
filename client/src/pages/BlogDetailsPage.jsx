// ============================================================
//  Blog Details Page
//  Public single-post view. Banner image + dynamic sections
//  (heading / paragraph / image / gallery / list / quote / faq
//  / video / table) rendered from the BlogPost.sections array.
//  Adds: Like toggle, related posts, and a paginated nested
//  comment thread powered by /api/blog/:id/comments.
// ============================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  CornerDownRight,
  Eye,
  Heart,
  Link as LinkIcon,
  Loader2,
  MessageCircle,
  Pencil,
  Send,
  Sparkles,
  Tag as TagIcon,
  Trash2,
  X,
  User as UserIcon,
} from "lucide-react";
import Navbar from "../components/layout/Navbar";
import { formatOrdinalDate } from "../utils/dateUtils";
import "./blogDetails.css";
import Footer from "../components/layout/Footer";
import Button from "../components/ui/Button";
import ImageWithShimmer from "../components/ui/ImageWithShimmer";
import { api, SERVER_URL, useAuthStore } from "../store/authStore";
import { useUIStore } from "../store/uiStore";

const FALLBACK_BANNER =
  "https://images.unsplash.com/photo-1493558103817-58b2924bce98?auto=format&fit=crop&w=1600&q=70";

const resolveAssetUrl = (value) => {
  const url = String(value || "").trim();
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("/")) return `${SERVER_URL}${url}`;
  return `${SERVER_URL}/${url}`;
};

/** Strip obvious XSS vectors from admin-authored HTML (not a full sanitizer). */
const stripUnsafeBlogHtml = (html) => {
  let s = String(html || "");
  s = s.replace(/<script\b[\s\S]*?<\/script>/gi, "");
  s = s.replace(/<style\b[\s\S]*?<\/style>/gi, "");
  s = s.replace(/<\/?(iframe|object|embed|form|input|button|meta|link|base)\b[^>]*>/gi, "");
  s = s.replace(/\son\w+\s*=\s*(["']).*?\1/gi, "");
  s = s.replace(/\son\w+\s*=\s*[^\s>]+/gi, "");
  s = s.replace(/javascript:/gi, "");
  return s;
};

const formatDateLong = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return formatOrdinalDate(d);
};

const formatRelative = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 2592000) return `${Math.floor(diff / 86400)}d ago`;
  return formatOrdinalDate(d);
};

const formatDayBadge = (iso) => {
  if (!iso) return { day: "", month: "" };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { day: "", month: "" };
  return {
    day: String(d.getDate()).padStart(2, "0"),
    month: d.toLocaleString("en-US", { month: "short" }).toUpperCase(),
  };
};

/**
 * Rough reading time. Concatenates all text-bearing section payloads then
 * divides by ~220 words per minute. Avoids importing a heavy NLP library.
 */
const estimateReadingTime = (post) => {
  if (!post) return 1;
  const parts = [];
  parts.push(post.title || "");
  parts.push(post.shortDescription || "");
  (post.sections || []).forEach((s) => {
    const p = s.payload || {};
    if (s.type === "paragraph") {
      if (typeof p.html === "string" && p.html.trim()) {
        parts.push(p.html.replace(/<[^>]+>/g, " "));
      } else if (typeof p.text === "string") {
        parts.push(p.text);
      }
      return;
    }
    if (typeof p.text === "string") parts.push(p.text);
    if (typeof p.html === "string") parts.push(p.html.replace(/<[^>]+>/g, " "));
    if (Array.isArray(p.items)) {
      p.items.forEach((it) => {
        if (typeof it === "string") parts.push(it);
        else if (it && typeof it === "object") {
          if (it.question) parts.push(it.question);
          if (it.answer) parts.push(it.answer);
        }
      });
    }
  });
  const words = parts.join(" ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
};

/** Pure embed helper for YouTube/Vimeo URLs entered by admin. */
const toEmbedUrl = (url) => {
  const u = String(url || "").trim();
  if (!u) return "";
  const ytMatch = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/);
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
  const vimeoMatch = u.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  return u;
};

/** Render one structured section. Unknown types fall back to raw text. */
const SectionRenderer = ({ section }) => {
  const payload = section.payload || {};
  switch (section.type) {
    case "heading": {
      const level = Math.min(Math.max(Number(payload.level) || 2, 2), 4);
      const Tag = `h${level}`;
      return (
        <Tag className="text-2xl sm:text-3xl font-bold text-text-primary mt-10 mb-3">
          {payload.text || ""}
        </Tag>
      );
    }
    case "paragraph": {
      const html = typeof payload.html === "string" ? payload.html.trim() : "";
      const text = typeof payload.text === "string" ? payload.text : "";
      if (html) {
        return (
          <div
            className="blog-post-html flow-root text-base text-text-secondary leading-relaxed mb-5
              [&_a]:text-cyan [&_a]:underline
              [&_blockquote]:border-l-4 [&_blockquote]:border-cyan/40 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:my-4
              [&_h1]:mt-6 [&_h1]:mb-2 [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:text-text-primary
              [&_h2]:mt-6 [&_h2]:mb-2 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-text-primary
              [&_h3]:mt-5 [&_h3]:mb-1.5 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-text-primary
              [&_h4]:mt-4 [&_h4]:mb-1 [&_h4]:text-lg [&_h4]:font-semibold [&_h4]:text-text-primary
              [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:ml-5 [&_p]:mb-1.5 [&_p]:min-h-[1.2em] [&_p]:leading-[1.55]
              [&_table]:w-full [&_table]:border-collapse [&_table]:my-4
              [&_th]:border [&_td]:border [&_th]:border-border [&_td]:border-border [&_th]:px-3 [&_td]:py-2 [&_th]:bg-surface-2 [&_th]:text-left
              [&_img]:max-w-full"
            dangerouslySetInnerHTML={{ __html: stripUnsafeBlogHtml(html) }}
          />
        );
      }
      return (
        <p className="text-base text-text-secondary leading-relaxed mb-5 whitespace-pre-wrap">
          {text}
        </p>
      );
    }
    case "image": {
      const src = resolveAssetUrl(payload.src || payload.url);
      if (!src) return null;
      return (
        <figure className="my-8">
          <img
            src={src}
            alt={payload.alt || ""}
            className="w-full rounded-2xl ![box-shadow:var(--master-outer-drop-shadow)] object-cover"
            loading="lazy"
          />
          {payload.caption ? (
            <figcaption className="text-xs text-text-muted text-center mt-2">
              {payload.caption}
            </figcaption>
          ) : null}
        </figure>
      );
    }
    case "gallery": {
      const items = Array.isArray(payload.images) ? payload.images : [];
      if (!items.length) return null;
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 my-8">
          {items.map((item, idx) => {
            const src = resolveAssetUrl(typeof item === "string" ? item : item.src || item.url);
            if (!src) return null;
            return (
              <img
                key={idx}
                src={src}
                alt={item.alt || ""}
                className="w-full aspect-square object-cover rounded-xl"
                loading="lazy"
              />
            );
          })}
        </div>
      );
    }
    case "list": {
      const items = Array.isArray(payload.items) ? payload.items : [];
      const Ordered = payload.ordered ? "ol" : "ul";
      return (
        <Ordered
          className={`mb-5 pl-6 text-base text-text-secondary leading-relaxed ${
            payload.ordered ? "list-decimal" : "list-disc"
          }`}
        >
          {items.map((it, idx) => (
            <li key={idx} className="mb-1">
              {String(it)}
            </li>
          ))}
        </Ordered>
      );
    }
    case "quote":
      return (
        <blockquote className="my-8 border-l-4 border-cyan pl-5 italic text-lg text-text-primary">
          “{payload.text || ""}”
          {payload.author ? (
            <footer className="mt-2 text-sm not-italic text-text-muted">— {payload.author}</footer>
          ) : null}
        </blockquote>
      );
    case "faq": {
      const items = Array.isArray(payload.items) ? payload.items : [];
      if (!items.length) return null;
      return (
        <div className="my-8 space-y-3">
          {items.map((qa, idx) => (
            <details
              key={idx}
              className="rounded-2xl border border-[#2D2B22]/12 bg-[#dfd2bc]/70 p-4 transition-all open:bg-[#dfd2bc] open:![box-shadow:var(--master-inner-drop-shadow)]"
            >
              <summary className="cursor-pointer font-bold text-[#2D2B22] list-none flex items-center justify-between">
                <span>{qa.question || qa.q || ""}</span>
                <span className="text-[#607938] ml-3 font-extrabold">+</span>
              </summary>
              <p className="text-sm text-[#6E6A59] mt-3 leading-relaxed">
                {qa.answer || qa.a || ""}
              </p>
            </details>
          ))}
        </div>
      );
    }
    case "video": {
      const src = toEmbedUrl(payload.url || payload.src);
      if (!src) return null;
      return (
        <div className="my-8 aspect-video rounded-2xl overflow-hidden bg-black">
          <iframe
            src={src}
            title={payload.title || "Embedded video"}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }
    case "table": {
      const rows = Array.isArray(payload.rows) ? payload.rows : [];
      const headers = Array.isArray(payload.headers) ? payload.headers : [];
      if (!rows.length && !headers.length) return null;
      return (
        <div className="my-8 overflow-x-auto rounded-2xl border border-[#2D2B22]/15 bg-[#EEDFC7] ![box-shadow:var(--master-inner-drop-shadow)]">
          <table className="w-full text-left text-sm">
            {headers.length ? (
              <thead className="border-b border-[#2D2B22]/12 bg-[#dfd2bc]">
                <tr>
                  {headers.map((h, idx) => (
                    <th key={idx} className="px-4 py-3 font-extrabold text-[#2D2B22]">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
            ) : null}
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri} className="border-t border-[#2D2B22]/10 even:bg-[#dfd2bc]/35">
                  {(Array.isArray(row) ? row : []).map((cell, ci) => (
                    <td key={ci} className="px-4 py-2.5 text-[#2D2B22]/85">
                      {String(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    default:
      return (
        <p className="text-base text-text-secondary leading-relaxed mb-5">
          {payload.text || ""}
        </p>
      );
  }
};

/** Render @mentions in theme accent color without injecting raw HTML. */
const renderCommentContent = (text) => {
  const parts = String(text || "").split(/(@[a-z0-9_]{2,32}\b)/gi);
  return parts.map((part, idx) =>
    /^@[a-z0-9_]{2,32}$/i.test(part) ? (
      <span key={idx} className="font-semibold text-[#607938]">
        {part}
      </span>
    ) : (
      part
    )
  );
};

const CommentAvatar = ({ author, sizeClass = "h-9 w-9", textClass = "text-sm" }) => {
  const imgUrl = resolveAssetUrl(author?.profileImage);
  const [imgFailed, setImgFailed] = useState(false);
  const initial = (author?.name || author?.username || "?").charAt(0).toUpperCase();

  if (imgUrl && !imgFailed) {
    return (
      <img
        src={imgUrl}
        alt={author?.name || "User"}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} flex-shrink-0 rounded-full object-cover ![box-shadow:var(--master-sm-inner-drop-shadow)]`}
      />
    );
  }

  return (
    <div
      className={`flex ${sizeClass} flex-shrink-0 items-center justify-center rounded-full bg-[var(--bg,#EEDFC7)] font-extrabold text-[#607938] ${textClass} ![box-shadow:var(--master-sm-inner-drop-shadow)]`}
    >
      {initial}
    </div>
  );
};

/**
 * One comment + its inline edit/reply composer + child thread.
 *
 * Replies are fetched lazily when a user expands the comment so we keep the
 * initial payload small even for posts with deep threads.
 */
const CommentNode = ({
  comment,
  blogId,
  depth = 0,
  currentUserId,
  isAuthenticated,
  onRequireAuth,
  highlightedCommentId,
  targetParentId,
  onAfterChange,
  onCommentDeleted,
}) => {
  const [contentText, setContentText] = useState(comment.content || "");
  const [edited, setEdited] = useState(Boolean(comment.edited));
  const [showReplyBox, setShowReplyBox] = useState(false);
  const [replyDraft, setReplyDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(comment.content || "");
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [liked, setLiked] = useState(!!comment.likedByMe);
  const [likes, setLikes] = useState(comment.likesCount || 0);
  const [repliesCount, setRepliesCount] = useState(comment.repliesCount || 0);
  const [replies, setReplies] = useState([]);
  const [repliesLoaded, setRepliesLoaded] = useState(false);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [open, setOpen] = useState(false);

  const nodeRef = useRef(null);
  const commentAuthorId = comment.user?._id || comment.user?.id || comment.user;
  const isMine = Boolean(currentUserId && commentAuthorId && String(currentUserId) === String(commentAuthorId));
  const isHighlighted = Boolean(highlightedCommentId && String(highlightedCommentId) === String(comment._id));

  useEffect(() => {
    if (isHighlighted && nodeRef.current) {
      const t = window.setTimeout(() => {
        nodeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 150);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [isHighlighted]);

  useEffect(() => {
    setContentText(comment.content || "");
    setEdited(Boolean(comment.edited));
    setLiked(!!comment.likedByMe);
    setLikes(comment.likesCount || 0);
    setRepliesCount(comment.repliesCount || 0);
  }, [comment._id, comment.content, comment.edited, comment.likedByMe, comment.likesCount, comment.repliesCount]);

  const loadReplies = useCallback(async () => {
    if (loadingReplies) return;
    setLoadingReplies(true);
    try {
      const { data } = await api.get(`/blog/${blogId}/comments`, {
        params: { parentComment: comment._id, page: 1, limit: 30, sort: "oldest" },
      });
      if (data.success) setReplies(Array.isArray(data.data) ? data.data : []);
      setRepliesLoaded(true);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingReplies(false);
    }
  }, [blogId, comment._id, loadingReplies]);

  useEffect(() => {
    if (targetParentId && String(targetParentId) === String(comment._id) && !open) {
      setOpen(true);
      if (!repliesLoaded) loadReplies();
    }
  }, [targetParentId, comment._id, open, repliesLoaded, loadReplies]);

  const toggleReplies = () => {
    const next = !open;
    setOpen(next);
    if (next && !repliesLoaded) loadReplies();
  };

  const handleLike = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.("Sign in to like comments.");
      return;
    }
    const prevLiked = liked;
    const prevLikes = likes;
    setLiked(!prevLiked);
    setLikes(prevLiked ? Math.max(0, prevLikes - 1) : prevLikes + 1);
    try {
      const { data } = await api.post(`/comments/${comment._id}/like`);
      if (data.success) {
        setLiked(!!data.liked);
        setLikes(Number(data.likesCount) || 0);
      }
    } catch (err) {
      setLiked(prevLiked);
      setLikes(prevLikes);
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        onRequireAuth?.("Sign in to like comments.");
      }
    }
  };

  const handleToggleReply = () => {
    if (!isAuthenticated) {
      onRequireAuth?.("Sign in to reply to comments.");
      return;
    }
    setShowReplyBox((v) => !v);
  };

  const handleSubmitReply = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth?.("Sign in to reply to comments.");
      return;
    }
    const content = replyDraft.trim();
    if (!content || posting) return;
    setPosting(true);
    try {
      const { data } = await api.post(`/comments/${comment._id}/reply`, { content });
      if (data.success) {
        setReplies((prev) => [...prev, data.data]);
        setRepliesCount((c) => c + 1);
        setReplyDraft("");
        setShowReplyBox(false);
        setOpen(true);
        setRepliesLoaded(true);
        onAfterChange?.(1);
      }
    } catch (err) {
      console.error(err);
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        onRequireAuth?.("Sign in to reply to comments.");
      }
    } finally {
      setPosting(false);
    }
  };

  const handleSaveEdit = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    const trimmed = editDraft.trim();
    if (!trimmed || savingEdit) return;
    setSavingEdit(true);
    try {
      const { data } = await api.put(`/comments/${comment._id}`, { content: trimmed });
      if (data.success) {
        setContentText(data.data?.content || trimmed);
        setEdited(true);
        setEditing(false);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      const { data } = await api.delete(`/comments/${comment._id}`);
      if (data.success) {
        onCommentDeleted?.(comment._id, depth > 0);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div
      ref={nodeRef}
      id={`comment-${comment._id}`}
      className={`${depth ? "pl-4 sm:pl-6 border-l border-[#2D2B22]/12" : ""} ${
        isHighlighted
          ? "rounded-2xl bg-[#607938]/[0.08] px-3 -mx-3 transition-colors duration-500"
          : ""
      }`}
    >
      <div className="flex gap-3 py-4">
        <CommentAvatar author={comment.user} sizeClass="h-9 w-9" textClass="text-sm" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-sm font-bold text-text-primary">
              {comment.user?.name || "Visitor"}
            </span>
            {comment.user?.username ? (
              <span className="text-xs font-medium text-[#607938]">@{comment.user.username}</span>
            ) : null}
            <span className="text-xs text-text-muted">{formatRelative(comment.createdAt)}</span>
            {edited ? <span className="text-[11px] text-text-muted italic">(edited)</span> : null}
            {comment.pinned ? (
              <span className="rounded-full bg-[#607938]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#607938]">
                Pinned
              </span>
            ) : null}
          </div>

          {editing ? (
            <form onSubmit={handleSaveEdit} className="mt-2 space-y-2">
              <textarea
                rows={2}
                value={editDraft}
                onChange={(e) => setEditDraft(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") handleSaveEdit(e);
                }}
                className="w-full resize-none rounded-2xl border-0 bg-[#dfd2bc] px-3.5 py-2.5 text-sm font-medium text-[#2D2B22] placeholder-[#6E6A59] ![box-shadow:var(--master-inner-drop-shadow)] focus:bg-[#EEDFC7] focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={!editDraft.trim() || savingEdit}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#607938] px-3 py-1.5 text-xs font-bold text-white ![box-shadow:var(--master-btn-outer-drop-shadow)] active:![box-shadow:var(--master-colored-btn-inner-drop-shadow)] hover:bg-[#536930] disabled:opacity-50"
                >
                  <Check size={13} /> {savingEdit ? "Saving…" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setEditDraft(contentText);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[var(--bg,#EEDFC7)] px-3 py-1.5 text-xs font-semibold text-[#6E6A59] hover:text-[#2D2B22]"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <p className="text-sm text-text-secondary mt-1 whitespace-pre-wrap break-words leading-relaxed">
              {renderCommentContent(contentText)}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-text-muted">
            <button
              type="button"
              onClick={handleLike}
              className={`inline-flex items-center gap-1.5 font-semibold transition-colors ${
                liked ? "text-[#607938]" : "hover:text-[#607938]"
              }`}
            >
              <Heart size={14} className={liked ? "fill-[#607938] text-[#607938]" : ""} />
              <span>{likes}</span>
            </button>
            <button
              type="button"
              onClick={handleToggleReply}
              className="inline-flex items-center gap-1 font-semibold hover:text-text-primary transition-colors"
            >
              <CornerDownRight size={14} /> Reply
            </button>
            {repliesCount > 0 ? (
              <button
                type="button"
                onClick={toggleReplies}
                className="font-semibold text-[#607938] hover:text-[#4e632d] transition-colors"
              >
                {open ? "Hide" : "View"} {repliesCount}{" "}
                {repliesCount === 1 ? "reply" : "replies"}
              </button>
            ) : null}
            {isMine && !editing ? (
              <div className="ml-auto flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setEditDraft(contentText);
                    setEditing(true);
                  }}
                  className="inline-flex items-center gap-1 hover:text-text-primary transition-colors"
                >
                  <Pencil size={13} /> Edit
                </button>
                {confirmDelete ? (
                  <span className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDelete}
                      className="font-bold text-red-600 hover:text-red-700"
                    >
                      {deleting ? "Deleting…" : "Confirm"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="hover:text-text-primary"
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1 hover:text-red-500 transition-colors"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                )}
              </div>
            ) : null}
          </div>

          {showReplyBox ? (
            <form onSubmit={handleSubmitReply} className="mt-3 flex gap-2 items-end">
              <textarea
                rows={2}
                value={replyDraft}
                onChange={(e) => setReplyDraft(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") handleSubmitReply(e);
                }}
                placeholder={`Reply to ${comment.user?.username ? `@${comment.user.username}` : comment.user?.name || ""}…`}
                className="flex-1 resize-none rounded-2xl border-0 bg-[#dfd2bc] px-3.5 py-2.5 text-sm font-medium text-[#2D2B22] placeholder-[#6E6A59] ![box-shadow:var(--master-inner-drop-shadow)] focus:bg-[#EEDFC7] focus:outline-none"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={posting}
                leftIcon={<Send size={14} />}
                className="rounded-xl bg-[#607938] text-white ![box-shadow:var(--master-btn-outer-drop-shadow)] active:![box-shadow:var(--master-colored-btn-inner-drop-shadow)] hover:bg-[#536930]"
              >
                Send
              </Button>
            </form>
          ) : null}

          {open ? (
            <div className="mt-3">
              {loadingReplies ? (
                <div className="text-xs text-text-muted py-3 inline-flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin" /> Loading replies…
                </div>
              ) : replies.length === 0 ? (
                <p className="text-xs text-text-muted py-2">No replies yet.</p>
              ) : (
                replies.map((child) => (
                  <CommentNode
                    key={child._id}
                    comment={child}
                    blogId={blogId}
                    depth={depth + 1}
                    currentUserId={currentUserId}
                    isAuthenticated={isAuthenticated}
                    onRequireAuth={onRequireAuth}
                    highlightedCommentId={highlightedCommentId}
                    targetParentId={targetParentId}
                    onAfterChange={onAfterChange}
                    onCommentDeleted={(deletedId) => {
                      setReplies((prev) => prev.filter((r) => String(r._id) !== String(deletedId)));
                      setRepliesCount((c) => Math.max(0, c - 1));
                      onAfterChange?.(-1);
                    }}
                  />
                ))
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

const BlogDetailsPage = () => {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const targetCommentParam = searchParams.get("comment") || "";
  const targetParentParam = searchParams.get("parent") || "";
  const [highlightedCommentId, setHighlightedCommentId] = useState(targetCommentParam);
  const navigate = useNavigate();
  const location = useLocation();
  const currentBlogPath = `${location.pathname}${location.search || ""}`;
  const loginTargetUrl = `/login?redirect=${encodeURIComponent(currentBlogPath)}`;
  const { showToast } = useUIStore();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const handleRequireAuth = useCallback(
    (msg) => {
      showToast(msg || "Sign in to continue.", "info");
      navigate(loginTargetUrl, { state: { from: location } });
    },
    [showToast, navigate, loginTargetUrl, location]
  );

  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [related, setRelated] = useState([]);

  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(0);

  const [comments, setComments] = useState([]);
  const [commentSort, setCommentSort] = useState("newest");
  const [commentPagination, setCommentPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const heroBackRef = useRef(null);
  const [showStickyBack, setShowStickyBack] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const el = heroBackRef.current;
      if (!el) {
        setShowStickyBack(false);
        return;
      }
      const navHeight = window.innerWidth < 768 ? 60 : 72;
      setShowStickyBack(el.getBoundingClientRect().bottom <= navHeight);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [loading, slug]);

  // Hydrate post + bump views via the public endpoint
  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    api
      .get(`/blog/${slug}`)
      .then(({ data }) => {
        if (!active) return;
        if (data.success && data.data) {
          setPost(data.data);
          setLikes(Number(data.data.likesCount) || 0);
          setLiked(Boolean(data.data.likedByMe));
        } else {
          setNotFound(true);
        }
      })
      .catch((err) => {
        if (!active) return;
        console.error(err);
        if (err?.response?.status === 404) setNotFound(true);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [slug]);

  // Related posts run after we have a slug
  useEffect(() => {
    if (!slug) return;
    api
      .get(`/blog/${slug}/related`)
      .then(({ data }) => {
        if (data.success) setRelated(Array.isArray(data.data) ? data.data : []);
      })
      .catch(() => {});
  }, [slug]);

  // SEO meta
  useEffect(() => {
    if (!post) return;
    document.title = `${post.seoTitle || post.title} | visavo.in Blog`;
  }, [post]);

  const loadComments = useCallback(
    async (targetPage = 1, sortOverride) => {
      if (!post?._id) return;
      const activeSort = sortOverride || commentSort;
      setCommentsLoading(true);
      try {
        const { data } = await api.get(`/blog/${post._id}/comments`, {
          params: { page: targetPage, limit: 15, sort: activeSort },
        });
        if (data.success) {
          setComments(Array.isArray(data.data) ? data.data : []);
          setCommentPagination(
            data.pagination || { page: targetPage, pages: 1, total: data.data?.length || 0 }
          );
        }
      } catch (err) {
        console.error(err);
      } finally {
        setCommentsLoading(false);
      }
    },
    [post?._id, commentSort]
  );

  useEffect(() => {
    loadComments(1);
  }, [loadComments]);

  useEffect(() => {
    if (!targetCommentParam) return undefined;
    setHighlightedCommentId(targetCommentParam);
    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`comment-${targetCommentParam}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 350);
    const clearTimer = window.setTimeout(() => {
      setHighlightedCommentId("");
    }, 4500);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [targetCommentParam, comments.length]);

  const handleToggleLike = async () => {
    if (!isAuthenticated) {
      showToast("Sign in to like posts.", "info");
      navigate(loginTargetUrl, { state: { from: location } });
      return;
    }
    setLiked((v) => !v);
    setLikes((n) => (liked ? Math.max(0, n - 1) : n + 1));
    try {
      const { data } = await api.post(`/blog/${post._id}/like`);
      if (data.success) {
        setLiked(!!data.liked);
        setLikes(Number(data.likesCount) || 0);
      }
    } catch (err) {
      setLiked((v) => !v);
      setLikes((n) => (liked ? n + 1 : Math.max(0, n - 1)));
      if (err?.response?.status === 401) {
        showToast("Sign in to like posts.", "info");
        navigate(loginTargetUrl, { state: { from: location } });
      }
    }
  };

  const handleSubmitComment = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!isAuthenticated) {
      showToast("Sign in to comment.", "info");
      navigate(loginTargetUrl, { state: { from: location } });
      return;
    }
    const content = commentDraft.trim();
    if (!content || posting) return;
    setPosting(true);
    try {
      const { data } = await api.post(`/blog/${post._id}/comments`, { content });
      if (data.success) {
        setComments((prev) => [data.data, ...prev]);
        setCommentDraft("");
        setCommentPagination((p) => ({ ...p, total: (p.total || 0) + 1 }));
        setPost((prev) =>
          prev ? { ...prev, commentsCount: (prev.commentsCount || 0) + 1 } : prev
        );
      }
    } catch (err) {
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        showToast("Sign in to comment.", "info");
        navigate(loginTargetUrl, { state: { from: location } });
      }
    } finally {
      setPosting(false);
    }
  };

  const handleCopyLink = () => {
    try {
      navigator.clipboard?.writeText(window.location.href);
      showToast("Link copied to clipboard", "success");
    } catch {
      showToast("Couldn't copy link", "error");
    }
  };

  const readingTime = useMemo(() => estimateReadingTime(post), [post]);
  const authorName =
    post?.attributedAuthor?.name ||
    post?.attributedAuthor?.username ||
    "Visa & Voyage Editorial";
  const authorInitial = String(authorName).charAt(0).toUpperCase();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-cyan animate-spin" />
        </div>
        <Footer />
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-24">
          <div className="text-6xl mb-4">📰</div>
          <h1 className="text-2xl font-bold text-text-primary mb-2">Article not found</h1>
          <p className="text-text-secondary mb-6">
            The post you’re looking for has been moved or doesn’t exist.
          </p>
          <Link to="/blog">
            <Button variant="primary" leftIcon={<ArrowLeft size={16} />}>
              Back to Blog
            </Button>
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  const bannerSrc = resolveAssetUrl(post.bannerImage || post.thumbnail) || FALLBACK_BANNER;
  const featuredSrc = resolveAssetUrl(post.thumbnail || post.bannerImage) || FALLBACK_BANNER;
  const dateBadge = formatDayBadge(post.publishedAt || post.createdAt);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      {/* ── Hero banner ─────────────────────────────────────── */}
      <section className="relative">
        <div className="absolute inset-0 overflow-hidden">
          <img src={bannerSrc} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-[#141510]/30" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141510]/95 via-[#1b1c15]/75 to-[#141510]/35" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pt-4 sm:px-6 sm:pt-5">
          <div ref={heroBackRef} className="flex justify-start">
            <button
              type="button"
              onClick={() => {
                if (window.history.state && window.history.state.idx > 0) {
                  navigate(-1);
                } else {
                  navigate("/blog");
                }
              }}
              className="inline-flex h-[34px] sm:h-[38px] items-center gap-1.5 sm:gap-2 rounded-[10px] sm:rounded-[12px] border border-[#2D2B22]/15 bg-[#EEDFC7] pl-2.5 pr-3.5 sm:pl-3 sm:pr-4 text-[13px] sm:text-[14px] font-semibold text-[#2D2B22] ![box-shadow:var(--master-btn-outer-drop-shadow)] transition-all hover:-translate-y-px hover:bg-[#f5ead8] active:translate-y-[1px] active:![box-shadow:var(--master-inner-drop-shadow)]"
            >
              <ArrowLeft size={15} />
              Back
            </button>
          </div>
        </div>

        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-12 pb-16 sm:pb-32 text-white">

          {/* Breadcrumb */}
          <nav className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-white/75 mb-4 sm:mb-5">
            <Link to="/" className="hover:text-white transition-colors">
              Home
            </Link>
            <ChevronRight size={14} className="text-white/50" />
            <Link to="/blog" className="hover:text-white transition-colors">
              Blog
            </Link>
            {post.category?.name ? (
              <>
                <ChevronRight size={14} className="text-white/50" />
                <Link
                  to={`/blog?category=${post.category.slug || post.category._id}`}
                  className="hover:text-white transition-colors"
                >
                  {post.category.name}
                </Link>
              </>
            ) : null}
          </nav>

          {post.category?.name ? (
            <Link
              to={`/blog?category=${post.category.slug || post.category._id}`}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] bg-white/15 backdrop-blur border border-white/20 px-3 py-1.5 rounded-full hover:bg-white/25 transition-colors"
            >
              <Sparkles size={12} className="text-gold" />
              {post.category.name}
            </Link>
          ) : null}

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="inside-blog-hero-title text-[26px] sm:text-5xl lg:text-6xl font-bold mt-3.5 sm:mt-4 leading-[1.2] sm:leading-tight max-w-4xl tracking-tight"
          >
            {post.title}
          </motion.h1>

          {post.shortDescription ? (
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="inside-blog-hero-summary mt-3.5 sm:mt-5 max-w-3xl text-[13.5px] sm:text-lg text-white/85 leading-relaxed"
            >
              {post.shortDescription}
            </motion.p>
          ) : null}

          {/* Author + meta row */}
          <div className="inside-blog-meta mt-5 sm:mt-8 flex flex-wrap items-center gap-3 sm:gap-6 text-xs sm:text-sm">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-white/20 backdrop-blur border-2 border-white/30 flex items-center justify-center font-bold text-base">
                {authorInitial}
              </div>
              <div className="leading-tight">
                <p className="font-semibold text-white">{authorName}</p>
                <p className="text-xs text-white/70">Editorial team</p>
              </div>
            </div>
            <span className="hidden sm:inline-block w-px h-8 bg-white/25" aria-hidden="true" />
            <div className="flex flex-wrap items-center gap-4 text-white/85">
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={14} />
                {formatDateLong(post.publishedAt || post.createdAt)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock size={14} />
                {readingTime} min read
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Eye size={14} />
                {post.viewsCount || 0}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle size={14} />
                {post.commentsCount || 0}
              </span>
            </div>
          </div>
        </div>

        {/* Wave separator — same flavor as the listing hero */}
        <div className="absolute -bottom-px left-0 right-0 h-6 sm:h-10 bg-background [clip-path:polygon(0_70%,25%_30%,50%_70%,75%_30%,100%_70%,100%_100%,0_100%)]" />
      </section>

      {/* ── Body ─────────────────────────────────────────────── */}
      <main className="flex-1">
        {/* Sticky Back & action row — full-width solid bar aligned with content, locks below navbar */}
        <div className="sticky top-[60px] md:top-[72px] z-30 w-full bg-background">
          <div className="max-w-7xl mx-auto px-4 pt-4 pb-2.5 sm:px-6 sm:pt-5 sm:pb-3 flex items-center justify-between gap-3">
            {showStickyBack ? (
              <Link
                to="/blog"
                onClick={(e) => {
                  if (window.history.state && window.history.state.idx > 0) {
                    e.preventDefault();
                    navigate(-1);
                  }
                }}
                className="inline-flex h-[34px] sm:h-[38px] items-center gap-1.5 sm:gap-2 rounded-[10px] sm:rounded-[12px] bg-background pl-2.5 pr-3.5 sm:pl-3 sm:pr-4 text-[13px] sm:text-[14px] font-semibold text-[#2D2B22] shadow-[var(--master-btn-outer-drop-shadow)] transition-all hover:text-[#607938] active:translate-y-[1px] active:shadow-[var(--master-inner-drop-shadow)]"
              >
                <ArrowLeft size={15} /> Back
              </Link>
            ) : (
              <div className="h-[34px] sm:h-[38px]" aria-hidden="true" />
            )}
            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={handleToggleLike}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-semibold transition-all ${
                  liked
                    ? "bg-cyan/10 border-cyan text-cyan shadow-cyan-glow"
                    : "border-border text-text-secondary hover:text-cyan hover:border-cyan-border"
                }`}
              >
                <Heart size={15} className={liked ? "fill-cyan" : ""} />
                {likes}
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="p-2 rounded-full border border-border text-text-secondary hover:text-cyan hover:border-cyan-border transition-colors"
                title="Copy link"
              >
                <LinkIcon size={15} />
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-2 sm:pt-3 pb-10 sm:pb-16 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 lg:gap-12">
          <article className="bg-[var(--bg,#EEDFC7)] rounded-2xl sm:rounded-3xl ![box-shadow:var(--master-outer-drop-shadow)] border-0 overflow-hidden">
            {/* Featured image inside article body — uses card thumbnail when set so both images render distinctly */}
            <div className="relative">
              <img
                src={featuredSrc}
                alt={post.title}
                className="w-full aspect-[16/9] object-cover"
                loading="eager"
              />
              {dateBadge.day ? (
                <div className="absolute top-3 left-3 sm:top-4 sm:left-4 bg-gold text-white rounded-xl sm:rounded-2xl ![box-shadow:var(--master-btn-outer-drop-shadow)] w-12 h-13 sm:w-14 sm:h-16 flex flex-col items-center justify-center leading-none">
                  <span className="text-lg sm:text-xl font-bold">{dateBadge.day}</span>
                  <span className="text-[9px] sm:text-[10px] font-semibold tracking-widest">
                    {dateBadge.month}
                  </span>
                </div>
              ) : null}
            </div>

            <div className="p-4 sm:p-10 lg:p-12">
              {(post.sections || []).length === 0 ? (
                <p className="text-text-muted italic">This article has no body content yet.</p>
              ) : (
                <div className="prose-blog">
                  {(post.sections || [])
                    .slice()
                    .sort((a, b) => (a.order || 0) - (b.order || 0))
                    .map((section, idx) => (
                      <div
                        key={section._id || `${section.type}-${section.order}-${idx}`}
                        className={
                          idx === 0 &&
                          section.type === "paragraph" &&
                          !(section.payload?.html && String(section.payload.html).trim())
                            ? "first-paragraph"
                            : ""
                        }
                      >
                        <SectionRenderer section={section} />
                      </div>
                    ))}
                </div>
              )}

              {Array.isArray(post.tags) && post.tags.length ? (
                <div className="mt-10 pt-6 border-t border-border-light flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs uppercase tracking-wider text-text-muted">
                    <TagIcon size={12} /> Tags
                  </span>
                  {post.tags.map((tag) => (
                    <Link
                      key={tag}
                      to={`/blog?q=${encodeURIComponent(tag)}`}
                      className="text-xs font-semibold px-3 py-1.5 rounded-full bg-gradient-to-br from-cyan/10 to-cyan/5 text-cyan border border-cyan-border hover:from-cyan/20 hover:to-cyan/10 transition-colors"
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
              ) : null}

              {/* Inline like CTA at the bottom of the article */}
              <div className="mt-7 sm:mt-10 flex flex-wrap items-center justify-between gap-3 sm:gap-4 rounded-2xl border-0 bg-[var(--bg,#EEDFC7)] p-4 sm:p-5 ![box-shadow:var(--master-sm-inner-drop-shadow)]">
                <div>
                  <h3 className="text-base font-extrabold text-[#2D2B22]">
                    Found this helpful?
                  </h3>
                  <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-[#6E6A59]">
                    Show some love so we know what to write next.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleLike}
                  className={`w-full sm:w-auto justify-center inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all active:translate-y-[1px] ![box-shadow:var(--master-btn-outer-drop-shadow)] ${
                    liked
                      ? "bg-[#607938] text-white active:![box-shadow:var(--master-colored-btn-inner-drop-shadow)] hover:bg-[#536930]"
                      : "border border-[#607938]/30 bg-[#EEDFC7] text-[#4e632d] active:![box-shadow:var(--master-inner-drop-shadow)] hover:bg-[#607938]/15"
                  }`}
                >
                  <Heart size={16} className={liked ? "fill-white" : ""} />
                  {liked ? `Liked · ${likes}` : `Like · ${likes}`}
                </button>
              </div>
            </div>
          </article>

          {/* ── Sidebar ──────────────────────────────────────── */}
          <aside className="space-y-6 lg:sticky lg:top-24 self-start">
            {/* Author card */}
            <div className="relative overflow-hidden rounded-[24px] border-0 bg-[var(--bg,#EEDFC7)] p-6 ![box-shadow:var(--master-outer-drop-shadow)]">
              <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-br from-[#607938] to-[#4e632d]" />
              <div className="relative">
                <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full border-4 border-[#EEDFC7] bg-[#dfd2bc] text-2xl font-extrabold text-[#607938] ![box-shadow:var(--master-btn-outer-drop-shadow)]">
                  {authorInitial}
                </div>
                <p className="inside-blog-sidebar-heading font-extrabold text-[#2D2B22]">{authorName}</p>
                <p className="inside-blog-sidebar-body mt-1 text-xs leading-relaxed text-[#6E6A59]">
                  Visa specialists writing about travel, immigration and the small print so you
                  don't have to.
                </p>
              </div>
            </div>

            {/* Related articles */}
            <div className="rounded-[24px] border-0 bg-[var(--bg,#EEDFC7)] p-6 ![box-shadow:var(--master-outer-drop-shadow)]">
              <div className="mb-5 flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg,#EEDFC7)] text-[#607938] ![box-shadow:var(--master-sm-inner-drop-shadow)]">
                  <BookOpen size={16} />
                </div>
                <h3 className="inside-blog-sidebar-heading text-sm font-extrabold uppercase tracking-wider text-[#2D2B22]">
                  Related articles
                </h3>
              </div>
              {related.length === 0 ? (
                <p className="text-sm text-[#6E6A59]">No related posts yet.</p>
              ) : (
                <ul className="space-y-4">
                  {related.slice(0, 4).map((r) => {
                    const rBadge = formatDayBadge(r.publishedAt || r.createdAt);
                    return (
                      <li key={r._id}>
                        <Link to={`/blog/${r.slug}`} className="flex gap-3 group">
                          <div className="relative w-20 h-20 flex-shrink-0">
                            <ImageWithShimmer
                              src={resolveAssetUrl(r.thumbnail) || FALLBACK_BANNER}
                              alt={r.title}
                              className="w-full h-full rounded-xl"
                              width={160}
                            />
                            {rBadge.day ? (
                              <div className="absolute -top-1 -left-1 rounded-md bg-[#2D2B22]/85 px-1.5 py-1 text-[9px] font-bold leading-none text-[#EEDFC7] shadow">
                                {rBadge.day}
                                <span className="mt-0.5 block text-[8px] tracking-widest">
                                  {rBadge.month}
                                </span>
                              </div>
                            ) : null}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="inside-blog-sidebar-body line-clamp-2 text-sm font-bold text-[#2D2B22] transition-colors group-hover:text-[#607938]">
                              {r.title}
                            </p>
                            <p className="mt-1.5 flex items-center gap-2 text-xs text-[#6E6A59]">
                              <Heart size={11} className="text-[#607938]" /> {r.likesCount || 0}
                              <span className="opacity-50">·</span>
                              <MessageCircle size={11} className="text-[#607938]" /> {r.commentsCount || 0}
                            </p>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
              <Link
                to="/blog"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#607938] hover:text-[#4e632d]"
              >
                Browse all articles <ArrowRight size={14} />
              </Link>
            </div>

            {/* CTA — visa concierge */}
            <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#607938] to-[#4e632d] p-6 text-white ![box-shadow:var(--master-outer-drop-shadow)]">
              <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/12" />
              <div className="absolute -right-2 bottom-2 h-12 w-12 rounded-full bg-white/10" />
              <Sparkles size={28} className="relative mb-3 text-[#EEDFC7]" />
              <h3 className="inside-blog-sidebar-heading relative text-lg font-extrabold">Need a visa expert?</h3>
              <p className="inside-blog-sidebar-body relative mt-1.5 text-sm text-white/85">
                Our specialists pre-check your documents before submission so you don't lose
                fees to avoidable mistakes.
              </p>
              <Link
                to="/"
                className="relative mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#EEDFC7] px-4 py-2.5 text-sm font-bold text-[#2D2B22] ![box-shadow:var(--master-btn-outer-drop-shadow)] transition-all hover:bg-[#f5ead8] active:translate-y-[1px] active:![box-shadow:var(--master-inner-drop-shadow)]"
              >
                Explore destinations <ArrowRight size={14} />
              </Link>
            </div>
          </aside>
        </div>

        {/* ── Comments ───────────────────────────────────────── */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 pb-24 sm:pb-20">
          <div className="rounded-[20px] sm:rounded-[24px] border-0 bg-[var(--bg,#EEDFC7)] p-4 sm:p-10 ![box-shadow:var(--master-outer-drop-shadow)]">
            <div className="mb-5 sm:mb-7 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-[#607938] text-white ![box-shadow:var(--master-btn-outer-drop-shadow)]">
                  <MessageCircle size={17} />
                </div>
                <h2 className="inside-blog-comments-heading text-lg sm:text-2xl font-extrabold text-[#2D2B22]">
                  Join the discussion
                </h2>
              </div>

              {(post?.commentsCount > 1 || commentPagination.total > 1) && (
                <div className="inline-flex items-center gap-1 rounded-xl bg-[var(--bg,#EEDFC7)] p-1 ![box-shadow:var(--master-sm-inner-drop-shadow)]">
                  {[
                    { key: "newest", label: "Newest" },
                    { key: "top", label: "Top" },
                    { key: "oldest", label: "Oldest" },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setCommentSort(opt.key)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                        commentSort === opt.key
                          ? "bg-[#607938] text-white ![box-shadow:var(--master-btn-outer-drop-shadow)]"
                          : "text-[#6E6A59] hover:text-[#2D2B22]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {isAuthenticated ? (
              <form
                onSubmit={handleSubmitComment}
                className="mb-6 sm:mb-8 rounded-2xl border-0 bg-[var(--bg,#EEDFC7)] p-3 sm:p-4 ![box-shadow:var(--master-sm-inner-drop-shadow)]"
              >
                <div className="flex items-start gap-3">
                  <div className="hidden sm:block">
                    <CommentAvatar author={user} sizeClass="h-10 w-10" textClass="text-sm" />
                  </div>
                  <textarea
                    rows={3}
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") handleSubmitComment(e);
                    }}
                    placeholder={`Comment as ${user?.name || "you"}…`}
                    className="flex-1 resize-none rounded-xl sm:rounded-2xl border-0 bg-[#dfd2bc] px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm font-medium text-[#2D2B22] placeholder-[#6E6A59] ![box-shadow:var(--master-inner-drop-shadow)] transition-colors focus:bg-[#EEDFC7] focus:outline-none"
                  />
                </div>
                <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center justify-between gap-2 sm:pl-[3.25rem]">
                  <p className="pl-1 text-xs text-[#6E6A59]">
                    Be kind. We moderate spam and abuse.
                  </p>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={posting}
                    leftIcon={<Send size={15} />}
                    className="rounded-xl bg-[#607938] px-5 text-white ![box-shadow:var(--master-btn-outer-drop-shadow)] active:![box-shadow:var(--master-colored-btn-inner-drop-shadow)] hover:bg-[#536930]"
                    disabled={!commentDraft.trim()}
                  >
                    Post
                  </Button>
                </div>
              </form>
            ) : (
              <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-0 bg-[var(--bg,#EEDFC7)] p-5 text-sm ![box-shadow:var(--master-sm-inner-drop-shadow)]">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg,#EEDFC7)] text-[#607938] ![box-shadow:var(--master-sm-inner-drop-shadow)]">
                    <UserIcon size={18} />
                  </div>
                  <div>
                    <p className="font-bold text-[#2D2B22]">Join the conversation</p>
                    <p className="text-xs text-[#6E6A59]">
                      Sign in to like, comment, and reply.
                    </p>
                  </div>
                </div>
                <Link to={loginTargetUrl} state={{ from: location }}>
                  <Button variant="primary" size="sm" className="rounded-xl bg-[#607938] text-white ![box-shadow:var(--master-btn-outer-drop-shadow)] active:![box-shadow:var(--master-colored-btn-inner-drop-shadow)] hover:bg-[#536930]">
                    Sign in
                  </Button>
                </Link>
              </div>
            )}

            {commentsLoading ? (
              <div className="flex items-center justify-center text-text-muted gap-2 py-12">
                <Loader2 size={16} className="animate-spin" /> Loading comments…
              </div>
            ) : comments.length === 0 ? (
              <div className="text-center py-12">
                <MessageCircle size={32} className="text-text-muted mx-auto mb-3 opacity-40" />
                <p className="text-sm text-text-secondary font-semibold">No comments yet</p>
                <p className="text-xs text-text-muted mt-1">
                  Be the first to share your thoughts.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#2D2B22]/10">
                {comments.map((c) => (
                  <CommentNode
                    key={c._id}
                    comment={c}
                    blogId={post._id}
                    currentUserId={user?.id || user?._id}
                    isAuthenticated={isAuthenticated}
                    onRequireAuth={handleRequireAuth}
                    highlightedCommentId={highlightedCommentId}
                    targetParentId={targetParentParam}
                    onAfterChange={(delta = 0) => {
                      if (delta) {
                        setPost((prev) =>
                          prev ? { ...prev, commentsCount: Math.max(0, (prev.commentsCount || 0) + delta) } : prev
                        );
                      }
                    }}
                    onCommentDeleted={(deletedId) => {
                      setComments((prev) => prev.filter((item) => String(item._id) !== String(deletedId)));
                      setCommentPagination((p) => ({ ...p, total: Math.max(0, (p.total || 1) - 1) }));
                      setPost((prev) =>
                        prev ? { ...prev, commentsCount: Math.max(0, (prev.commentsCount || 1) - 1) } : prev
                      );
                    }}
                  />
                ))}
              </div>
            )}

            {commentPagination.pages > 1 ? (
              <div className="mt-8 pt-6 border-t border-border-light flex items-center justify-center gap-2">
                {Array.from({ length: commentPagination.pages }).map((_, idx) => {
                  const p = idx + 1;
                  const isActive = p === commentPagination.page;
                  return (
                    <button
                      key={p}
                      onClick={() => loadComments(p)}
                      className={`min-w-[2rem] h-8 px-2 rounded-full text-xs font-semibold transition-colors ${
                        isActive
                          ? "bg-cyan text-white shadow-cyan-glow"
                          : "bg-surface-2 text-text-secondary hover:text-text-primary hover:bg-surface-3"
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default BlogDetailsPage;
