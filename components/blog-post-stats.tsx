"use client";

import { useEffect, useRef, useState } from "react";

import { IoEyeOutline, IoHeart, IoHeartOutline } from "react-icons/io5";

import { supabase } from "@/lib/supabase";

type Stats = { views: number; likes: number };

function readLiked(slug: string) {
  try {
    return window.localStorage.getItem(`blog-liked:${slug}`) === "true";
  } catch {
    return false;
  }
}

function writeLiked(slug: string, liked: boolean) {
  try {
    window.localStorage.setItem(`blog-liked:${slug}`, String(liked));
  } catch {
    // Storage can be unavailable in private browsing; the counter still works.
  }
}

function getVisitorId() {
  // shortcut: anonymous visitors are identified by a localStorage UUID, so
  // clearing storage or switching browsers counts as a new visitor.
  try {
    const stored = window.localStorage.getItem("blog-visitor-id");
    if (stored) return stored;

    const id = crypto.randomUUID();
    window.localStorage.setItem("blog-visitor-id", id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

// RPCs that return a composite can come back as one object or a row array.
function pickStats(data: unknown): Stats | null {
  const row = (Array.isArray(data) ? data[0] : data) as
    | { views?: number | string; likes?: number | string }
    | null
    | undefined;

  return row
    ? { views: Number(row.views ?? 0), likes: Number(row.likes ?? 0) }
    : null;
}

export function BlogPostStats({ slug }: { slug: string }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [liked, setLiked] = useState(false);
  const [pending, setPending] = useState(false);
  const viewedSlugRef = useRef<string | null>(null);

  useEffect(() => {
    if (!supabase || viewedSlugRef.current === slug) return;
    viewedSlugRef.current = slug;

    void supabase
      .rpc("record_blog_view", {
        post_slug: slug,
        visitor_id: getVisitorId(),
      })
      .then(({ data }) => {
        const next = pickStats(data);
        setLiked(readLiked(slug));
        if (next) setStats(next);
      });
  }, [slug]);

  if (!supabase) return null;

  const toggleLike = async () => {
    if (!supabase || pending || !stats) return;

    const nextLiked = !liked;
    setPending(true);

    // shortcut: the one-like-per-browser guard lives in localStorage, so a
    // determined visitor can like again. Move to a visitor table if it matters.
    const { data } = await supabase.rpc("set_blog_like", {
      post_slug: slug,
      liked: nextLiked,
    });
    const next = pickStats(data);

    if (next) {
      setStats(next);
      setLiked(nextLiked);
      writeLiked(slug, nextLiked);
    }

    setPending(false);
  };

  return (
    <div className="mt-10 flex w-[88%] max-w-170 items-center justify-between border-t border-[#1f1f1f]/15 pt-6 font-(family-name:--font-montserrat)">
      <p className="flex items-center gap-2 text-[0.9rem] text-[#949690]">
        <IoEyeOutline aria-hidden="true" className="text-[1.1rem]" />
        <span>{stats ? stats.views.toLocaleString() : "—"}</span>
        <span>{stats?.views === 1 ? "view" : "views"}</span>
      </p>

      <button
        type="button"
        onClick={toggleLike}
        aria-pressed={liked}
        aria-label={liked ? "Unlike this post" : "Like this post"}
        className="flex items-center gap-2 rounded-full border border-[#1f1f1f]/20 px-4 py-2 text-[0.9rem] text-[#1f1f1f] transition-colors duration-300 hover:border-[#1f1f1f]"
      >
        {liked ? (
          <IoHeart aria-hidden="true" className="text-[1.1rem]" />
        ) : (
          <IoHeartOutline aria-hidden="true" className="text-[1.1rem]" />
        )}
        <span>{stats ? stats.likes.toLocaleString() : "—"}</span>
      </button>
    </div>
  );
}
