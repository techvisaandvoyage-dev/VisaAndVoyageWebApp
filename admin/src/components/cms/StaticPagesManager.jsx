import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  FilePlus2,
  Globe,
  GripVertical,
  Layers,
  Monitor,
  PencilLine,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import Input, { Textarea } from "../ui/Input";
import Modal from "../ui/Modal";
import RichTextEditor from "./RichTextEditor";
import { api, SERVER_URL } from "../../store/authStore";
import { useDataStore } from "../../store/dataStore";
import { useUIStore } from "../../store/uiStore";
import { fmtDate } from "../../utils/formatDate";

const DEFAULT_FOOTER_SECTIONS = [
  { value: "Company", label: "Company" },
  { value: "Services", label: "Services" },
  { value: "Support", label: "Support" },
  { value: "Legal", label: "Legal" },
];

const getOptionLabel = (options, value, fallback = "Unassigned") =>
  options.find((option) => option.value === value)?.label || value || fallback;

const createEmptyPage = (defaultSection = "Company") => ({
  title: "",
  slug: "",
  summary: "",
  content: "<h2>Page title</h2><p>Start writing your page content here.</p>",
  template: "general",
  footerSection: defaultSection,
  status: "draft",
  featuredImage: "",
  seo: {
    metaTitle: "",
    metaDescription: "",
    keywords: "",
    canonicalUrl: "",
    openGraphImage: "",
  },
});

const slugify = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 140);

const formatDate = (value) => {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "N/A";
  return fmtDate(date);
};

const countSeoKeywords = (keywords) => {
  if (Array.isArray(keywords)) return keywords.filter(Boolean).length;
  const raw = String(keywords || "").trim();
  if (!raw) return 0;
  return raw.split(",").map((s) => s.trim()).filter(Boolean).length;
};

const statusBadgeClass = {
  published: "bg-emerald-500/12 text-emerald-500 border-emerald-500/25",
  draft: "bg-amber-500/12 text-amber-400 border-amber-500/25",
};

const StaticPagesManager = () => {
  const {
    pages,
    pagesPagination,
    fetchPages,
    createPage,
    updatePage,
    deletePage,
    togglePageStatus,
  } = useDataStore();
  const { showToast } = useUIStore();

  // View state: "library" (clean table + column manager) | "editor" (create/edit page)
  const [viewMode, setViewMode] = useState("library");
  const [editorMode, setEditorMode] = useState("create");
  const [seoExpanded, setSeoExpanded] = useState(false);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sectionFilter, setSectionFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);

  // Editor & Modals
  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [previewViewport, setPreviewViewport] = useState("desktop");
  const [previewTheme, setPreviewTheme] = useState("light");
  const [slugTouched, setSlugTouched] = useState(false);
  const [pageForm, setPageForm] = useState(() => createEmptyPage());

  // Footer columns management
  const [footerSections, setFooterSections] = useState(DEFAULT_FOOTER_SECTIONS);
  const [showAddSection, setShowAddSection] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingSectionValue, setEditingSectionValue] = useState(null);
  const [draggedSectionIdx, setDraggedSectionIdx] = useState(null);
  const [dragOverSectionIdx, setDragOverSectionIdx] = useState(null);
  const [reorderingSections, setReorderingSections] = useState(false);

  const footerSectionOptions = useMemo(
    () => footerSections.map((s) => ({ value: s.value, label: s.label })),
    [footerSections]
  );

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get("/admin/footer-sections");
        if (data?.success && Array.isArray(data.data)) {
          setFooterSections(data.data.map((s) => ({ value: s.key, label: s.label })));
        }
      } catch {
        // keep defaults
      }
    };
    load();
  }, []);

  const loadPages = async (
    page = currentPage,
    search = searchQuery,
    status = statusFilter,
    footerSection = sectionFilter
  ) => {
    setLoading(true);
    await fetchPages({
      page,
      limit: 8,
      search: search || undefined,
      status: status !== "all" ? status : undefined,
      footerSection: footerSection !== "all" ? footerSection : undefined,
    });
    setLoading(false);
  };

  useEffect(() => {
    loadPages(currentPage, searchQuery, statusFilter, sectionFilter);
  }, [currentPage, statusFilter, sectionFilter]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setCurrentPage(1);
      loadPages(1, searchQuery, statusFilter, sectionFilter);
    }, 250);
    return () => clearTimeout(timeout);
  }, [searchQuery]);

  const openNewPageEditor = () => {
    const fallbackSec =
      sectionFilter !== "all"
        ? sectionFilter
        : footerSectionOptions[0]?.value || "Company";
    setPageForm(createEmptyPage(fallbackSec));
    setEditorMode("create");
    setSlugTouched(false);
    setSeoExpanded(false);
    setViewMode("editor");
  };

  const openEditPage = (page) => {
    setPageForm({
      title: page.title || "",
      slug: page.slug || "",
      summary: page.summary || "",
      content: page.content || "",
      template: page.template || "general",
      footerSection: page.footerSection || footerSectionOptions[0]?.value || "Company",
      status: page.status || "draft",
      featuredImage: page.featuredImage || "",
      seo: {
        metaTitle: page.seo?.metaTitle || "",
        metaDescription: page.seo?.metaDescription || "",
        keywords: Array.isArray(page.seo?.keywords) ? page.seo.keywords.join(", ") : "",
        canonicalUrl: page.seo?.canonicalUrl || "",
        openGraphImage: page.seo?.openGraphImage || "",
      },
      _id: page._id,
    });
    setEditorMode("edit");
    setSlugTouched(true);
    setSeoExpanded(false);
    setViewMode("editor");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleFieldChange = (key, value) => {
    setPageForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "title" && !slugTouched) {
        next.slug = slugify(value);
      }
      return next;
    });
  };

  const handleSeoChange = (key, value) => {
    setPageForm((prev) => ({
      ...prev,
      seo: { ...prev.seo, [key]: value },
    }));
  };

  const handleUploadImage = async (file) => {
    const formData = new FormData();
    formData.append("image", file);
    try {
      const { data } = await api.post("/admin/pages/upload-image", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (data.success) return `${SERVER_URL}${data.url}`;
      showToast("Could not upload image.", "error");
      return "";
    } catch (error) {
      showToast(error.response?.data?.message || "Could not upload image.", "error");
      return "";
    }
  };

  const handleSave = async () => {
    if (!pageForm.title.trim() || !pageForm.slug.trim() || !pageForm.content.trim()) {
      showToast("Title, slug, and content are required.", "error");
      return;
    }

    setSaving(true);
    const payload = {
      ...pageForm,
      slug: slugify(pageForm.slug),
      seo: {
        ...pageForm.seo,
        keywords: pageForm.seo.keywords,
      },
    };

    const result =
      editorMode === "create"
        ? await createPage(payload)
        : await updatePage(pageForm._id, payload);

    setSaving(false);

    if (!result?.success) {
      showToast(result?.message || "Could not save page.", "error");
      return;
    }

    showToast(editorMode === "create" ? "Static page created." : "Static page saved.", "success");
    setViewMode("library");
    loadPages(currentPage, searchQuery, statusFilter, sectionFilter);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const result = await deletePage(deleteTarget._id);
    if (!result?.success) {
      showToast(result?.message || "Could not delete page.", "error");
      return;
    }
    showToast("Page deleted.", "success");
    setDeleteTarget(null);
    loadPages(currentPage, searchQuery, statusFilter, sectionFilter);
  };

  const handleToggleStatus = async (page) => {
    const result = await togglePageStatus(page._id);
    if (!result?.success) {
      showToast(result?.message || "Could not update page status.", "error");
      return;
    }
    showToast(
      result.page.status === "published" ? "Page published." : "Page moved to draft.",
      "success"
    );
  };

  const addFooterSection = async () => {
    const label = newLabel.trim();
    if (!label) {
      showToast("Column label is required.", "error");
      return;
    }
    const key = label;
    setAdding(true);
    try {
      const current = footerSections.map((s) => ({ key: s.value, label: s.label }));
      const payloadSections = editingSectionValue
        ? current.map((s) => (s.key === editingSectionValue ? { key, label } : s))
        : [...current, { key, label }];

      const { data } = await api.put("/admin/footer-sections", { sections: payloadSections });
      if (!data.success) {
        showToast(data.message || "Failed to update footer columns.", "error");
        setAdding(false);
        return;
      }

      showToast(editingSectionValue ? "Footer column updated." : "Footer column added.", "success");
      setShowAddSection(false);
      setNewLabel("");
      setEditingSectionValue(null);
      const { data: refreshed } = await api.get("/admin/footer-sections");
      if (refreshed?.success && Array.isArray(refreshed.data)) {
        setFooterSections(refreshed.data.map((s) => ({ value: s.key, label: s.label })));
      }
      if (viewMode === "editor") {
        handleFieldChange("footerSection", key);
      }
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed.", "error");
    } finally {
      setAdding(false);
    }
  };

  const deleteFooterSection = async (value) => {
    const remaining = footerSections.filter((s) => s.value !== value);
    try {
      const payload = remaining.map((s) => ({ key: s.value, label: s.label }));
      const { data } = await api.put("/admin/footer-sections", { sections: payload });
      if (data.success) {
        showToast("Footer column deleted.", "success");
        const { data: refreshed } = await api.get("/admin/footer-sections");
        if (refreshed?.success && Array.isArray(refreshed.data)) {
          setFooterSections(refreshed.data.map((s) => ({ value: s.key, label: s.label })));
        }
        if (pageForm.footerSection === value) {
          handleFieldChange("footerSection", remaining[0]?.value || "");
        }
        if (sectionFilter === value) {
          setSectionFilter("all");
        }
      } else {
        showToast(data.message || "Failed.", "error");
      }
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed.", "error");
    }
  };

  const reorderFooterSections = async (fromIdx, toIdx) => {
    if (
      fromIdx === null ||
      toIdx === null ||
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= footerSections.length ||
      toIdx >= footerSections.length
    ) {
      return;
    }

    const previous = footerSections;
    const next = [...footerSections];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);

    setFooterSections(next);
    setReorderingSections(true);
    try {
      const payload = next.map((s) => ({ key: s.value, label: s.label }));
      const { data } = await api.put("/admin/footer-sections", { sections: payload });
      if (data?.success) {
        if (Array.isArray(data.data)) {
          setFooterSections(data.data.map((s) => ({ value: s.key, label: s.label })));
        }
        showToast("Footer column order updated.", "success");
      } else {
        setFooterSections(previous);
        showToast(data?.message || "Failed to reorder footer columns.", "error");
      }
    } catch (err) {
      setFooterSections(previous);
      showToast(err?.response?.data?.message || "Failed to reorder footer columns.", "error");
    } finally {
      setReorderingSections(false);
    }
  };

  const copyPagePath = (slug) => {
    const path = `/page/${slug}`;
    navigator.clipboard?.writeText(path);
    showToast(`Copied "${path}"`, "success");
  };

  const previewDocument = useMemo(() => {
    const title = pageForm.seo.metaTitle || pageForm.title || "Untitled Page";
    return `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>${title}</title>
          <style>
            body { margin:0; font-family: ui-sans-serif, system-ui; background:${previewTheme === "dark" ? "#08121b" : "#f7faf9"}; color:${previewTheme === "dark" ? "#f5f8f6" : "#12212a"}; }
            main { max-width: 860px; margin: 0 auto; padding: 48px 24px 80px; }
            .eyebrow { font-size: 12px; letter-spacing: .12em; text-transform: uppercase; color:${previewTheme === "dark" ? "#73d8c8" : "#0f766e"}; margin-bottom: 12px; }
            article { background:${previewTheme === "dark" ? "rgba(10, 25, 34, .8)" : "rgba(255,255,255,.86)"}; border:1px solid ${previewTheme === "dark" ? "rgba(115,216,200,.16)" : "rgba(15,118,110,.12)"}; border-radius: 24px; padding: 28px; box-shadow: 0 20px 60px rgba(0,0,0,.08); }
            article h2 { font-size: 2rem; margin: 28px 0 10px; }
            article h3 { font-size: 1.35rem; margin: 24px 0 8px; }
            article p, article li, article td, article th { font-size: 1rem; line-height: 1.8; color:${previewTheme === "dark" ? "#dce7e5" : "#243740"}; }
            article a { color:${previewTheme === "dark" ? "#73d8c8" : "#0f766e"}; }
            article img { max-width:100%; height:auto; border-radius:18px; }
            article table { width:100%; border-collapse:collapse; margin:18px 0; }
            article th, article td { border:1px solid ${previewTheme === "dark" ? "rgba(115,216,200,.18)" : "#d5dfe3"}; padding:10px; text-align:left; }
            @media (max-width: 720px) { main { padding: 28px 16px 48px; } article { padding: 20px; } }
          </style>
        </head>
        <body>
          <main>
            <div class="eyebrow">${getOptionLabel(footerSectionOptions, pageForm.footerSection, "")}</div>
            <article>${pageForm.content || "<p>Start writing content.</p>"}</article>
          </main>
        </body>
      </html>`;
  }, [pageForm, previewTheme, footerSectionOptions]);

  const publishedCount = useMemo(
    () => (Array.isArray(pages) ? pages.filter((p) => p.status === "published").length : 0),
    [pages]
  );

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
        {viewMode === "library" ? (
          /* ==========================================
             VIEW 1: PAGES LIBRARY + FOOTER COLUMNS
             ========================================== */
          <Card className="w-full min-w-0">
            {/* Top SaaS Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-5 border-b border-border">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl border border-border bg-surface-2 text-cyan grid place-items-center shrink-0">
                  <FilePlus2 size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-bold text-text-primary">Static Pages</h2>
                    <span className="inline-flex items-center rounded-full border border-emerald-500/25 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500">
                      {pagesPagination.total || pages.length} Total · {publishedCount} Published
                    </span>
                  </div>
                  <p className="text-xs text-text-muted mt-1 leading-relaxed">
                    Manage custom pages and organize which footer column displays each link.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<RefreshCw size={14} />}
                  onClick={() => loadPages()}
                >
                  Refresh
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus size={14} />}
                  onClick={openNewPageEditor}
                >
                  New Page
                </Button>
              </div>
            </div>

            {/* Footer Columns Management Strip */}
            <div className="mb-5 rounded-2xl border border-border bg-surface-2/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers size={14} className="text-cyan" />
                  <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                    Footer Columns ({footerSections.length})
                  </span>
                  <span className="text-[11px] text-text-muted hidden sm:inline">
                    — click to filter, drag handle to reorder
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  leftIcon={<Plus size={13} />}
                  onClick={() => {
                    setEditingSectionValue(null);
                    setNewLabel("");
                    setShowAddSection((prev) => !prev);
                  }}
                >
                  {showAddSection ? "Close" : "Add Column"}
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSectionFilter("all");
                    setCurrentPage(1);
                  }}
                  className={`inline-flex items-center rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    sectionFilter === "all"
                      ? "border-cyan bg-cyan/15 text-cyan"
                      : "border-border bg-surface text-text-secondary hover:text-text-primary"
                  }`}
                >
                  All Columns
                </button>
                {footerSections.map((s, idx) => {
                  const active = sectionFilter === s.value;
                  const isDragging = draggedSectionIdx === idx;
                  const isDragTarget =
                    dragOverSectionIdx === idx && draggedSectionIdx !== null && draggedSectionIdx !== idx;
                  return (
                    <div
                      key={s.value}
                      draggable={!reorderingSections}
                      onDragStart={(e) => {
                        if (reorderingSections) return;
                        setDraggedSectionIdx(idx);
                        setDragOverSectionIdx(idx);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", String(idx));
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        if (dragOverSectionIdx !== idx) {
                          setDragOverSectionIdx(idx);
                        }
                      }}
                      onDragEnter={(e) => {
                        e.preventDefault();
                        setDragOverSectionIdx(idx);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const fromRaw = e.dataTransfer.getData("text/plain");
                        const fromIdx =
                          draggedSectionIdx !== null ? draggedSectionIdx : Number.parseInt(fromRaw, 10);
                        setDraggedSectionIdx(null);
                        setDragOverSectionIdx(null);
                        if (!Number.isNaN(fromIdx)) {
                          reorderFooterSections(fromIdx, idx);
                        }
                      }}
                      onDragEnd={() => {
                        setDraggedSectionIdx(null);
                        setDragOverSectionIdx(null);
                      }}
                      title={`Drag to reorder "${s.label}"`}
                      className={`inline-flex items-center rounded-xl border transition-all select-none ${
                        active
                          ? "border-cyan bg-cyan/15 text-cyan"
                          : "border-border bg-surface text-text-primary"
                      } ${isDragging ? "opacity-45 scale-[0.97]" : ""} ${
                        isDragTarget ? "ring-2 ring-cyan/60 border-cyan bg-cyan/10" : ""
                      }`}
                    >
                      <span
                        className="pl-2 pr-0.5 py-1.5 text-text-muted hover:text-text-primary cursor-grab active:cursor-grabbing inline-flex items-center"
                        aria-label={`Drag ${s.label}`}
                      >
                        <GripVertical size={13} />
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSectionFilter(s.value);
                          setCurrentPage(1);
                        }}
                        className="pl-1.5 pr-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        {s.label}
                      </button>
                      <div className="flex items-center gap-1 pr-2 border-l border-border/60 pl-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setShowAddSection(true);
                            setNewLabel(s.label);
                            setEditingSectionValue(s.value);
                          }}
                          className="p-1 text-text-muted hover:text-cyan transition-colors cursor-pointer"
                          title={`Rename ${s.label}`}
                        >
                          <PencilLine size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteFooterSection(s.value)}
                          className="p-1 text-text-muted hover:text-red-400 transition-colors cursor-pointer"
                          title={`Delete ${s.label}`}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {showAddSection && (
                <div className="pt-2 border-t border-border/70 flex flex-wrap items-end gap-2.5">
                  <div className="w-full sm:w-64">
                    <Input
                      label={editingSectionValue ? "Rename Footer Column" : "New Footer Column"}
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder="e.g. Company, Support, Resources"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={adding}
                    onClick={addFooterSection}
                  >
                    {editingSectionValue ? "Save Column" : "Add Column"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setShowAddSection(false);
                      setNewLabel("");
                      setEditingSectionValue(null);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              )}
            </div>

            {/* Search + Status Segmented Filter */}
            <div className="mb-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
                />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search pages by title, slug, or summary..."
                  className="w-full rounded-xl border border-border bg-surface-2 pl-10 pr-8 py-2 text-xs text-text-primary outline-none placeholder:text-text-muted focus:border-cyan/60 focus:ring-2 focus:ring-cyan/20"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <div className="inline-flex rounded-xl border border-border bg-surface-2 p-0.5 text-xs font-medium self-start md:self-auto">
                {[
                  { value: "all", label: "All Status" },
                  { value: "published", label: "Published" },
                  { value: "draft", label: "Drafts" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setStatusFilter(opt.value);
                      setCurrentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      statusFilter === opt.value
                        ? "bg-cyan text-white shadow-sm"
                        : "text-text-secondary hover:text-text-primary"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Clean Table */}
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    className="animate-pulse rounded-2xl border border-border bg-surface-2/40 p-4 space-y-2"
                  >
                    <div className="h-4 w-1/3 rounded bg-surface-3" />
                    <div className="h-3 w-1/2 rounded bg-surface-3" />
                  </div>
                ))}
              </div>
            ) : pages.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-surface-2/25 px-6 py-12 text-center space-y-3">
                <Globe size={28} className="mx-auto text-text-muted" />
                <div>
                  <p className="text-sm font-semibold text-text-primary">No static pages found</p>
                  <p className="mt-1 text-xs text-text-muted">
                    Create a page and assign it to any footer column to display it live on your website.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus size={14} />}
                  onClick={openNewPageEditor}
                >
                  Create First Page
                </Button>
              </div>
            ) : (
              <div className="rounded-2xl border border-border overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left">
                    <thead className="bg-surface-2/60">
                      <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wider text-text-muted">
                        <th className="py-3 px-4">Page &amp; URL</th>
                        <th className="py-3 px-4">Footer Column</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">SEO</th>
                        <th className="py-3 px-4">Updated</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {pages.map((page) => {
                        const isPub = page.status === "published";
                        const kwCount = countSeoKeywords(page.seo?.keywords);
                        return (
                          <tr
                            key={page._id}
                            className="hover:bg-surface-2/35 transition-colors align-middle"
                          >
                            <td className="py-3.5 px-4">
                              <p className="text-sm font-bold text-text-primary">{page.title}</p>
                              <div className="mt-1 flex items-center gap-1.5">
                                <span className="inline-flex items-center rounded-md border border-cyan/25 bg-cyan/10 px-2 py-0.5 text-[11px] font-mono text-cyan">
                                  /page/{page.slug}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => copyPagePath(page.slug)}
                                  className="p-1 rounded text-text-muted hover:text-cyan transition-colors cursor-pointer"
                                  title="Copy page path"
                                >
                                  <Copy size={12} />
                                </button>
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <span className="inline-flex items-center rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium text-text-primary">
                                {getOptionLabel(footerSectionOptions, page.footerSection)}
                              </span>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleStatus(page)}
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                    statusBadgeClass[page.status] || statusBadgeClass.draft
                                  }`}
                                  title="Click to toggle Published / Draft"
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      isPub ? "bg-emerald-500" : "bg-amber-400"
                                    }`}
                                  />
                                  <span>{isPub ? "Published" : "Draft"}</span>
                                </button>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-xs">
                              <span
                                className={`font-semibold ${
                                  page.seo?.metaTitle ? "text-emerald-500" : "text-text-muted"
                                }`}
                              >
                                {page.seo?.metaTitle ? "Meta Ready" : "No Meta Title"}
                              </span>
                              <p className="text-[11px] text-text-muted mt-0.5">
                                {kwCount} {kwCount === 1 ? "keyword" : "keywords"}
                              </p>
                            </td>

                            <td className="py-3.5 px-4 text-xs text-text-secondary">
                              <p className="font-medium text-text-primary">
                                {formatDate(page.updatedAt)}
                              </p>
                              <p className="text-[11px] text-text-muted mt-0.5">
                                Created {formatDate(page.createdAt)}
                              </p>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex items-center justify-end gap-2">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  leftIcon={<PencilLine size={13} />}
                                  onClick={() => openEditPage(page)}
                                >
                                  Edit
                                </Button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(page)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-red-500/25 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors cursor-pointer"
                                  title="Delete page"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Pagination */}
            {pagesPagination.totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between pt-2">
                <p className="text-xs text-text-muted">
                  Page {pagesPagination.page} of {pagesPagination.totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<ChevronLeft size={14} />}
                    disabled={pagesPagination.page <= 1}
                    onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  >
                    Prev
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    rightIcon={<ChevronRight size={14} />}
                    disabled={pagesPagination.page >= pagesPagination.totalPages}
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(pagesPagination.totalPages, prev + 1))
                    }
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>
        ) : (
          /* ==========================================
             VIEW 2: FOCUSED PAGE EDITOR
             ========================================== */
          <Card className="w-full min-w-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSave();
              }}
              className="space-y-6"
            >
              {/* Top Editor Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-border">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setViewMode("library")}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-2 text-text-secondary hover:border-cyan/50 hover:text-cyan transition-colors cursor-pointer shrink-0"
                    title="Back to Pages Library"
                  >
                    <ArrowLeft size={16} />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-text-primary truncate">
                        {editorMode === "edit"
                          ? `Edit: ${pageForm.title || "Static Page"}`
                          : "Create Static Page"}
                      </h2>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          statusBadgeClass[pageForm.status] || statusBadgeClass.draft
                        }`}
                      >
                        {pageForm.status === "published" ? "Published" : "Draft"}
                      </span>
                    </div>
                    <p className="text-xs text-text-muted mt-0.5 font-mono truncate">
                      URL: /page/{pageForm.slug || "page-slug"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<Eye size={14} />}
                    onClick={() => setPreviewOpen(true)}
                  >
                    Preview
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={saving}
                    leftIcon={<Save size={14} />}
                  >
                    {editorMode === "edit" ? "Save Changes" : "Save Page"}
                  </Button>
                </div>
              </div>

              {/* Metadata Grid: Title + Slug + Column Pills + Status Toggle */}
              <div className="rounded-2xl border border-border bg-surface-2/40 p-5 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Page Title"
                    value={pageForm.title}
                    onChange={(e) => handleFieldChange("title", e.target.value)}
                    placeholder="About Us"
                    required
                  />
                  <Input
                    label="URL Slug"
                    value={pageForm.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      handleFieldChange("slug", slugify(e.target.value));
                    }}
                    placeholder="about-us"
                    helper={`Live route: /page/${pageForm.slug || "about-us"}`}
                    required
                  />
                </div>
                <Input
                  label="Short Summary (Optional)"
                  value={pageForm.summary}
                  onChange={(e) => handleFieldChange("summary", e.target.value)}
                  placeholder="Brief 1-line summary used in search & SEO fallback."
                />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Visual Footer Column Pills */}
                  <div className="lg:col-span-8 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-text-secondary">
                        Footer Column
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSectionValue(null);
                          setNewLabel("");
                          setShowAddSection((prev) => !prev);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-cyan hover:underline cursor-pointer"
                      >
                        <Plus size={12} />
                        <span>Add Column</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {footerSectionOptions.map((opt) => {
                        const selected = pageForm.footerSection === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleFieldChange("footerSection", opt.value)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              selected
                                ? "border-cyan bg-cyan/15 text-cyan"
                                : "border-border bg-surface text-text-secondary hover:border-cyan/40 hover:text-text-primary"
                            }`}
                          >
                            {selected && <Check size={12} />}
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {showAddSection && (
                      <div className="mt-2 flex flex-wrap items-end gap-2 rounded-xl border border-border bg-surface p-3">
                        <div className="flex-1 min-w-[180px]">
                          <Input
                            label="New Footer Column Name"
                            value={newLabel}
                            onChange={(e) => setNewLabel(e.target.value)}
                            placeholder="e.g. Company"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          loading={adding}
                          onClick={addFooterSection}
                        >
                          Add
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setShowAddSection(false);
                            setNewLabel("");
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Visual Status Segmented Control */}
                  <div className="lg:col-span-4 space-y-2">
                    <span className="block text-sm font-medium text-text-secondary">
                      Visibility Status
                    </span>
                    <div className="grid grid-cols-2 rounded-xl border border-border bg-surface p-1 text-xs font-semibold">
                      {[
                        { value: "draft", label: "Draft" },
                        { value: "published", label: "Published" },
                      ].map((opt) => {
                        const active = pageForm.status === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleFieldChange("status", opt.value)}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition-colors cursor-pointer ${
                              active
                                ? opt.value === "published"
                                  ? "bg-emerald-500 text-white shadow-sm"
                                  : "bg-amber-500 text-white shadow-sm"
                                : "text-text-secondary hover:text-text-primary"
                            }`}
                          >
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Collapsible Page SEO Card + Google Search Preview */}
              <div className="rounded-2xl border border-border bg-surface-2/35 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSeoExpanded((prev) => !prev)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-2/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ShieldAlert size={16} className="text-cyan shrink-0" />
                    <span className="text-sm font-bold text-text-primary">Page SEO &amp; Search Preview</span>
                    <span className="text-xs text-text-muted truncate hidden sm:inline">
                      ({pageForm.seo.metaTitle ? "Custom Meta Configured" : "Optional — Meta Title, Description & Keywords"})
                    </span>
                  </div>
                  <ChevronDown
                    size={16}
                    className={`text-text-muted transition-transform shrink-0 ${
                      seoExpanded ? "rotate-180 text-cyan" : ""
                    }`}
                  />
                </button>

                {seoExpanded && (
                  <div className="px-5 pb-5 pt-3 border-t border-border/60 space-y-4">
                    <div className="rounded-xl border border-border bg-surface p-3.5 space-y-1">
                      <p className="text-[11px] uppercase tracking-wider font-semibold text-text-muted">
                        Google Search Snippet Preview
                      </p>
                      <p className="text-sm font-semibold text-cyan truncate">
                        {pageForm.seo.metaTitle || pageForm.title || "Page Title | Visa & Voyage"}
                      </p>
                      <p className="text-[11px] text-emerald-500 font-mono truncate">
                        {pageForm.seo.canonicalUrl || `https://visavo.in/page/${pageForm.slug || "about-us"}`}
                      </p>
                      <p className="text-xs text-text-secondary line-clamp-2">
                        {pageForm.seo.metaDescription ||
                          pageForm.summary ||
                          "Add a concise meta description to control how this page appears in Google search results."}
                      </p>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <Input
                        label="Meta Title"
                        value={pageForm.seo.metaTitle}
                        onChange={(e) => handleSeoChange("metaTitle", e.target.value)}
                        placeholder="About Us | Visa & Voyage"
                      />
                      <Input
                        label="Canonical URL"
                        value={pageForm.seo.canonicalUrl}
                        onChange={(e) => handleSeoChange("canonicalUrl", e.target.value)}
                        placeholder="https://visavo.in/page/about-us"
                      />
                    </div>
                    <Textarea
                      label="Meta Description"
                      rows={2}
                      value={pageForm.seo.metaDescription}
                      onChange={(e) => handleSeoChange("metaDescription", e.target.value)}
                      placeholder="Short SEO summary for search engines and social shares."
                    />
                    <Input
                      label="Keywords"
                      value={pageForm.seo.keywords}
                      onChange={(e) => handleSeoChange("keywords", e.target.value)}
                      placeholder="visa, travel, about us"
                    />
                  </div>
                )}
              </div>

              {/* Page Content Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-text-primary">Page Content</label>
                  <p className="text-xs text-text-muted">
                    Headings, tables, links, and images supported.
                  </p>
                </div>
                <RichTextEditor
                  value={pageForm.content}
                  onChange={(content) => handleFieldChange("content", content)}
                  onUploadImage={handleUploadImage}
                  toolbarEnd={
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Eye size={14} />}
                      onClick={() => setPreviewOpen(true)}
                    >
                      Preview
                    </Button>
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-border">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  leftIcon={<ArrowLeft size={14} />}
                  onClick={() => setViewMode("library")}
                >
                  Back to Library
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<Eye size={14} />}
                    onClick={() => setPreviewOpen(true)}
                  >
                    Preview
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={saving}
                    leftIcon={<Save size={14} />}
                  >
                    {editorMode === "edit" ? "Save Changes" : "Save Page"}
                  </Button>
                </div>
              </div>
            </form>
          </Card>
        )}
      </motion.div>

      <Modal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Live Preview"
        size="full"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="ghost" onClick={() => setPreviewOpen(false)}>
              Close Preview
            </Button>
          </div>
        }
      >
        <Card className="flex h-full min-h-[42rem] flex-col overflow-hidden bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h3 className="font-semibold text-text-primary">Preview mode</h3>
              <p className="mt-1 text-xs text-text-muted">
                Preview how the page reads on desktop and mobile.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewViewport("desktop")}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border cursor-pointer ${
                  previewViewport === "desktop"
                    ? "border-cyan bg-cyan/10 text-cyan"
                    : "border-border bg-surface-2 text-text-secondary"
                }`}
              >
                <Monitor size={15} />
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport("mobile")}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border cursor-pointer ${
                  previewViewport === "mobile"
                    ? "border-cyan bg-cyan/10 text-cyan"
                    : "border-border bg-surface-2 text-text-secondary"
                }`}
              >
                <Smartphone size={15} />
              </button>
              <button
                type="button"
                onClick={() => setPreviewTheme((prev) => (prev === "light" ? "dark" : "light"))}
                className="rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs text-text-secondary transition-colors hover:border-cyan/40 hover:text-text-primary cursor-pointer"
              >
                {previewTheme === "light" ? "Dark preview" : "Light preview"}
              </button>
            </div>
          </div>

          <div className="mt-5 flex flex-1 justify-center overflow-auto rounded-2xl bg-surface-2 p-4 min-h-0">
            <div
              className={`${
                previewViewport === "mobile" ? "w-[360px] h-[640px] shrink-0" : "w-full h-full"
              } flex flex-col overflow-hidden rounded-[28px] border border-border bg-white shadow-xl transition-all`}
            >
              <iframe
                title="Static page preview"
                srcDoc={previewDocument}
                className="w-full flex-1 border-0 bg-white"
              />
            </div>
          </div>
        </Card>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Static Page"
        size="md"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Delete Page
            </Button>
          </div>
        }
      >
        <p className="text-sm text-text-secondary">
          Delete <span className="font-semibold text-text-primary">{deleteTarget?.title}</span>? This
          action cannot be undone.
        </p>
      </Modal>
    </>
  );
};

export default StaticPagesManager;
