// ============================================================
//  Blog Listing Page
//  Public visa blog. Hero banner + dynamic category navbar +
//  responsive card grid backed by /api/blog (server pagination).
//  Design inspired by reference "Blog & Article" layout: full-
//  width hero with overlay title, then a 3-column grid of
//  rounded cards with date badges, title, excerpt and CTA.
// ============================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Calendar, ChevronLeft, ChevronRight, Heart, Loader2, MessageCircle, Search } from "lucide-react";
import Navbar from "../components/layout/Navbar";
import { formatOrdinalDate } from "../utils/dateUtils";
import Footer from "../components/layout/Footer";
import Button from "../components/ui/Button";
import ImageWithShimmer from "../components/ui/ImageWithShimmer";
import { api, SERVER_URL } from "../store/authStore";

/** Hero image — uses a stock travel photo so the page works even without a
 *  Cloudinary/Firebase upload yet. Admin can override later via Settings. */
const DEFAULT_HERO_IMAGE =
  "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1600&q=70";

const FALLBACK_THUMB =
  "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=800&q=70";

/** Convert relative `/uploads/...` URLs into absolute API URLs so the <img/>
 *  tag works regardless of where the API origin lives. */
const resolveAssetUrl = (value) => {
  const url = String(value || "").trim();
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("/")) return `${SERVER_URL}${url}`;
  return `${SERVER_URL}/${url}`;
};

const formatDay = (iso) => {
  if (!iso) return { day: "", month: "" };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { day: "", month: "" };
  return {
    day: String(d.getDate()).padStart(2, "0"),
    month: d.toLocaleString("en-US", { month: "short" }).toUpperCase(),
  };
};

const formatDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return formatOrdinalDate(d);
};


/**
 * One card in the grid — matches the reference layout (image with date badge,
 * title, short copy, and a "Learn more" arrow link).
 */
const BlogCard = ({ post, index }) => {
  const dateBits = formatDay(post.publishedAt || post.createdAt);
  const thumbSrc = resolveAssetUrl(post.thumbnail || post.bannerImage) || FALLBACK_THUMB;
  const categoryLabel = post.category?.name;

  return (
    <motion.article
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.04, 0.4), ease: "easeOut" }}
      className="group relative isolate flex flex-col overflow-hidden rounded-[20px] sm:rounded-[24px] border border-[#2D2B22]/10 bg-[#EEDFC7] shadow-[6px_6px_18px_#948a7b,-6px_-6px_18px_#d6c9b3] transition-all duration-300 sm:hover:-translate-y-1 sm:hover:shadow-[8px_10px_24px_#8c8273,-6px_-6px_18px_#d6c9b3]"
    >
      <Link to={`/blog/${post.slug}`} className="relative isolate block overflow-hidden bg-[#dfd2bc]">
        <ImageWithShimmer
          src={thumbSrc}
          alt={post.title}
          className="w-full aspect-[16/10] sm:aspect-[4/3] transition-transform duration-500 sm:group-hover:scale-[1.03]"
          width={640}
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
          priority={index < 3}
        />
        {dateBits.day ? (
          <div className="absolute top-2.5 left-2.5 sm:top-3.5 sm:left-3.5 z-30 flex h-12 w-10 sm:h-14 sm:w-12 flex-col items-center justify-center rounded-xl sm:rounded-2xl border border-[#EEDFC7]/30 bg-[#2D2B22]/85 text-[#EEDFC7] leading-none shadow-md backdrop-blur-sm">
            <span className="text-base sm:text-lg font-extrabold">{dateBits.day}</span>
            <span className="mt-0.5 text-[9px] sm:text-[10px] font-bold tracking-wider text-[#dfd2bc]">{dateBits.month}</span>
          </div>
        ) : null}
        {categoryLabel ? (
          <span className="blog-card-meta absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 z-30 max-w-[55%] truncate rounded-full border border-white/20 bg-[#607938]/95 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-sm">
            {categoryLabel}
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-6">
        <h3 className="blog-card-title text-base sm:text-lg font-extrabold text-[#2D2B22] line-clamp-2 transition-colors group-hover:text-[#607938]">
          <Link to={`/blog/${post.slug}`}>{post.title}</Link>
        </h3>
        <p className="blog-card-desc mt-1.5 sm:mt-2 line-clamp-2 sm:line-clamp-3 text-[13px] sm:text-sm leading-relaxed text-[#6E6A59]">
          {post.shortDescription || ""}
        </p>

        <div className="blog-card-meta mt-3 sm:mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] sm:text-xs font-semibold text-[#6E6A59]">
          <span className="inline-flex items-center gap-1">
            <Heart size={13} className="text-[#607938]" /> {post.likesCount || 0}
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageCircle size={13} className="text-[#607938]" /> {post.commentsCount || 0}
          </span>
          <span className="ml-auto inline-flex items-center gap-1">
            <Calendar size={13} className="text-[#607938]" />
            {formatDate(post.publishedAt || post.createdAt)}
          </span>
        </div>

        <div className="mt-3 sm:mt-4 border-t border-[#2D2B22]/10 pt-3 sm:pt-4">
          <Link
            to={`/blog/${post.slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#607938] transition-colors hover:text-[#4e632d]"
          >
            Learn more
            <ArrowRight size={15} className="transition-transform sm:group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </motion.article>
  );
};

const SkeletonCard = () => (
  <div className="overflow-hidden rounded-[24px] border border-[#2D2B22]/10 bg-[#EEDFC7] shadow-[6px_6px_18px_#948a7b,-6px_-6px_18px_#d6c9b3]">
    <div className="aspect-[4/3] animate-pulse bg-[#dfd2bc]" />
    <div className="space-y-3 p-6">
      <div className="h-4 w-3/4 animate-pulse rounded-lg bg-[#dfd2bc]" />
      <div className="h-3 w-full animate-pulse rounded-lg bg-[#dfd2bc]" />
      <div className="h-3 w-5/6 animate-pulse rounded-lg bg-[#dfd2bc]" />
      <div className="mt-4 h-3 w-1/2 animate-pulse rounded-lg bg-[#dfd2bc]" />
    </div>
  </div>
);

const BlogListingPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategory = searchParams.get("category") || "all";
  const sortKey = searchParams.get("sort") || "latest";
  const searchTerm = searchParams.get("q") || "";

  const [categories, setCategories] = useState([]);
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchDraft, setSearchDraft] = useState(searchTerm);
  const catScrollRef = useRef(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get("/blog/categories")
      .then(({ data }) => {
        if (active && data.success) setCategories(Array.isArray(data.data) ? data.data : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadPosts = useCallback(
    async (targetPage, append = false) => {
      const setBusy = append ? setLoadingMore : setLoading;
      setBusy(true);
      try {
        const params = { page: targetPage, limit: 9 };
        if (activeCategory && activeCategory !== "all") params.category = activeCategory;
        if (sortKey && sortKey !== "latest") params.sort = sortKey;
        if (searchTerm) params.search = searchTerm;
        const { data } = await api.get("/blog", { params });
        if (data.success) {
          const items = Array.isArray(data.data) ? data.data : [];
          setPosts((prev) => (append ? [...prev, ...items] : items));
          setPagination(data.pagination || { page: targetPage, pages: 1, total: items.length });
        }
      } catch (err) {
        if (!append) setPosts([]);
        console.error("Failed to load blog posts:", err?.response?.data?.message || err);
      } finally {
        setBusy(false);
      }
    },
    [activeCategory, sortKey, searchTerm]
  );

  useEffect(() => {
    setPage(1);
    loadPosts(1, false);
  }, [loadPosts]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  useEffect(() => {
    document.title = "Visa Blog | visavo.in";
  }, []);

  const navItems = useMemo(
    () => [
      { _id: "all", name: "Home", slug: "all" },
      ...categories.map((c) => ({ _id: String(c._id), name: c.name, slug: c.slug })),
    ],
    [categories]
  );

  const updateCatScrollButtons = useCallback(() => {
    const el = catScrollRef.current;
    if (!el) {
      setCanScrollPrev(false);
      setCanScrollNext(false);
      return;
    }
    setCanScrollPrev(el.scrollLeft > 4);
    setCanScrollNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateCatScrollButtons();
    window.addEventListener("resize", updateCatScrollButtons);
    return () => window.removeEventListener("resize", updateCatScrollButtons);
  }, [navItems, updateCatScrollButtons]);

  const scrollCategoryBar = (direction) => {
    const el = catScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 200, behavior: "smooth" });
  };

  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value && value !== "all" && value !== "latest" && value !== "") next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  const handleLoadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    loadPosts(nextPage, true);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setParam("q", searchDraft.trim());
  };

  const hasMore = pagination.page < pagination.pages;

  return (
    <div className="min-h-screen bg-[#EEDFC7] text-[#2D2B22] flex flex-col">
      <Navbar />

      {/* ── Hero banner ─────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={DEFAULT_HERO_IMAGE}
            alt=""
            className="w-full h-full object-cover"
            loading="eager"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#2D2B22]/85 via-[#2D2B22]/72 to-[#4e632d]/80" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pt-4 pb-12 sm:px-6 sm:pt-8 sm:pb-24 text-center text-white">
          <div className="mb-5 sm:mb-10 flex justify-start">
            <Link
              to="/"
              className="inline-flex h-[34px] sm:h-[38px] items-center gap-1.5 sm:gap-2 rounded-[10px] sm:rounded-[12px] border border-[#2D2B22]/15 bg-[#EEDFC7] pl-2.5 pr-3.5 sm:pl-3 sm:pr-4 text-[13px] sm:text-[14px] font-semibold text-[#2D2B22] shadow-[2px_4px_10px_rgba(45,43,34,0.28)] transition-all hover:-translate-y-px hover:bg-[#f5ead8] active:translate-y-[1px] active:bg-[#dfd2bc]"
            >
              <ArrowLeft size={15} />
              <span>Back to Home</span>
            </Link>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <p className="blog-hero-badge mb-2.5 sm:mb-3 inline-flex items-center rounded-full border border-[#EEDFC7]/25 bg-[#EEDFC7]/10 px-3 py-1 sm:px-4 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] sm:tracking-[0.28em] text-[#EEDFC7] backdrop-blur-sm">
              Visa &amp; Voyage Journal
            </p>
            <h1 className="blog-hero-title text-[30px] font-extrabold leading-tight tracking-tight text-[#EEDFC7] sm:text-5xl lg:text-6xl">
              Blog <span className="italic font-light text-[#dfd2bc]">&amp; Articles</span>
            </h1>
            <p className="blog-hero-subtitle mx-auto mt-2.5 sm:mt-4 max-w-xl sm:max-w-2xl text-[13px] leading-relaxed text-[#EEDFC7]/85 sm:text-base">
              Visa updates, country guides, and travel tips from our team — handpicked to help you
              plan smarter and travel further.
            </p>
          </motion.div>

          {/* Search */}
          <form
            onSubmit={handleSearchSubmit}
            className="mx-auto mt-6 sm:mt-8 flex max-w-xl items-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl border border-[#2D2B22]/15 bg-[#EEDFC7]/95 p-1 sm:p-1.5 shadow-[0_14px_36px_rgba(25,24,18,0.35)] backdrop-blur"
          >
            <span className="pl-2.5 sm:pl-3 text-[#607938] shrink-0">
              <Search size={17} />
            </span>
            <input
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search articles, countries, visas…"
              className="blog-search-input min-w-0 flex-1 border-none bg-transparent px-1.5 py-2 sm:px-2 sm:py-2.5 text-[13.5px] sm:text-sm font-medium text-[#2D2B22] placeholder-[#6E6A59] outline-none"
              aria-label="Search blog posts"
            />
            <button
              type="submit"
              className="blog-search-input shrink-0 rounded-lg sm:rounded-xl bg-[#607938] px-3.5 py-2 sm:px-5 sm:py-2.5 text-xs sm:text-sm font-bold text-white shadow-[2px_3px_6px_rgba(45,43,34,0.22)] transition-all hover:bg-[#536930] active:translate-y-[1px]"
            >
              Search
            </button>
          </form>
        </div>

        {/* Soft separator under hero */}
        <div className="absolute -bottom-px left-0 right-0 h-5 sm:h-8 bg-[#EEDFC7] [clip-path:polygon(0_70%,25%_30%,50%_70%,75%_30%,100%_70%,100%_100%,0_100%)]" />
      </section>

      {/* ── Category bar ────────────────────────────────────── */}
      <div className="sticky top-[60px] md:top-[72px] z-30 bg-[#dfd2bc] shadow-[0_10px_20px_-6px_rgba(45,43,34,0.14)]">
        <div className="relative mx-auto max-w-7xl flex items-center">
          {canScrollPrev && (
            <div className="absolute left-0 inset-y-0 z-10 flex items-center pl-2 pr-4 bg-gradient-to-r from-[#dfd2bc] via-[#dfd2bc]/95 to-transparent">
              <button
                type="button"
                onClick={() => scrollCategoryBar(-1)}
                aria-label="Previous categories"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#2D2B22]/15 bg-[#EEDFC7] text-[#607938] shadow-[2px_3px_6px_rgba(45,43,34,0.2)] transition-transform active:scale-95 hover:bg-[#f5ead8]"
              >
                <ChevronLeft size={16} strokeWidth={2.5} />
              </button>
            </div>
          )}

          <div
            ref={catScrollRef}
            onScroll={updateCatScrollButtons}
            className="flex w-full items-center gap-1.5 sm:gap-2 overflow-x-auto px-3 py-2 sm:px-6 sm:py-2.5 no-scrollbar scroll-smooth"
          >
            {navItems.map((item) => {
              const isActive = activeCategory === item.slug || activeCategory === item._id;
              return (
                <button
                  key={item._id}
                  onClick={() => setParam("category", item.slug)}
                  className={`blog-category-tab flex-none whitespace-nowrap h-[36px] sm:h-[44px] px-3.5 sm:px-[18px] rounded-[11px] sm:rounded-[14px] text-[13px] sm:text-[15px] transition-all duration-200 ${
                    isActive
                      ? "bg-[#EEDFC7] font-semibold text-[#607938] shadow-[inset_2px_3px_6px_rgba(45,43,34,0.28),inset_-1px_-1px_3px_rgba(110,106,89,0.25)]"
                      : "bg-transparent font-medium text-[#6E6A59] hover:text-[#2D2B22]"
                  }`}
                >
                  {item.name}
                </button>
              );
            })}
          </div>

          {canScrollNext && (
            <div className="absolute right-0 inset-y-0 z-10 flex items-center pr-2 pl-4 bg-gradient-to-l from-[#dfd2bc] via-[#dfd2bc]/95 to-transparent">
              <button
                type="button"
                onClick={() => scrollCategoryBar(1)}
                aria-label="Next categories"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#2D2B22]/15 bg-[#EEDFC7] text-[#607938] shadow-[2px_3px_6px_rgba(45,43,34,0.2)] transition-transform active:scale-95 hover:bg-[#f5ead8]"
              >
                <ChevronRight size={16} strokeWidth={2.5} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Grid ────────────────────────────────────────────── */}
      <main className="flex-1 relative z-0">
        <div className="mx-auto max-w-7xl px-4 pt-6 pb-20 sm:px-6 sm:py-12">
          <div className="mb-5 sm:mb-8 flex items-end justify-between">
            <div>
              <h2 className="blog-grid-heading text-xl sm:text-2xl font-extrabold tracking-tight text-[#2D2B22]">
                Latest News &amp; Articles
              </h2>
              <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm font-medium text-[#6E6A59]">
                {pagination.total ? `${pagination.total} stories` : "Curated travel & visa stories"}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="rounded-[24px] border border-[#2D2B22]/10 bg-[#EEDFC7] py-20 text-center shadow-[6px_6px_18px_#948a7b,-6px_-6px_18px_#d6c9b3]">
              <p className="text-base font-extrabold text-[#2D2B22]">No articles yet.</p>
              <p className="mt-1 text-sm text-[#6E6A59]">
                Check back soon or try a different category.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post, i) => (
                <BlogCard key={post._id} post={post} index={i} />
              ))}
            </div>
          )}

          {hasMore && !loading ? (
            <div className="mt-10 flex justify-center">
              <Button
                variant="primary"
                size="lg"
                onClick={handleLoadMore}
                loading={loadingMore}
                className="rounded-xl bg-[#607938] px-8 text-white shadow-[2px_3px_8px_rgba(45,43,34,0.22)] hover:bg-[#536930]"
              >
                Load more
              </Button>
            </div>
          ) : null}

          {loadingMore && !hasMore ? (
            <div className="mt-10 flex justify-center text-[#607938]">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : null}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default BlogListingPage;
