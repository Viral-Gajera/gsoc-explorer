"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface OrgAvatarProps {
  name: string;
  src?: string;
  bg?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const COLORS = [
  "bg-blue-600 text-white",
  "bg-emerald-600 text-white",
  "bg-violet-600 text-white",
  "bg-amber-600 text-white",
  "bg-rose-600 text-white",
  "bg-cyan-600 text-white",
  "bg-indigo-600 text-white",
  "bg-teal-600 text-white",
];

function getInitials(name: string): string {
  const parts = name
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .split(/[\s-]+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function hashColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return COLORS[Math.abs(h) % COLORS.length];
}

const SIZE_MAP = {
  sm: "size-8 text-xs rounded-md",
  md: "size-11 text-sm rounded-lg",
  lg: "size-14 text-base rounded-xl",
};

export function OrgAvatar({ name, src, bg, size = "md", className }: OrgAvatarProps) {
  const [failed, setFailed] = React.useState(false);

  if (!src || failed) {
    return (
      <div
        aria-hidden="true"
        className={cn(
          "flex shrink-0 items-center justify-center font-semibold tracking-tight select-none",
          SIZE_MAP[size],
          hashColor(name),
          className
        )}
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden border border-border/70 p-1",
        SIZE_MAP[size],
        className
      )}
      style={{ backgroundColor: bg && bg !== "#000000" ? bg : "#ffffff" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="size-full object-contain"
      />
    </div>
  );
}
