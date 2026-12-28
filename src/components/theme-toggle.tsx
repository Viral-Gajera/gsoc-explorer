"use client";

import * as React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type ThemeChoice = "system" | "light" | "dark";

const THEME_EVENT = "gsoc-theme-change";

function readStoredTheme(): ThemeChoice {
  try {
    const s = localStorage.getItem("color-scheme");
    if (s === "light" || s === "dark") return s;
  } catch {
    // ignore storage errors
  }
  return "system";
}

function applyTheme(choice: ThemeChoice) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const content = choice === "system" ? "light dark" : choice;
  if (meta) meta.setAttribute("content", content);

  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = choice === "dark" || (choice === "system" && prefersDark);
  document.documentElement.classList.toggle("dark", isDark);
}

function subscribeTheme(cb: () => void) {
  const mql = window.matchMedia("(prefers-color-scheme: dark)");
  const onChange = () => {
    applyTheme(readStoredTheme());
    cb();
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === "color-scheme") onChange();
  };
  mql.addEventListener("change", onChange);
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_EVENT, onChange);
  return () => {
    mql.removeEventListener("change", onChange);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_EVENT, onChange);
  };
}

function getSystemDarkSnapshot() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function ThemeToggle() {
  const choice = React.useSyncExternalStore<ThemeChoice>(
    subscribeTheme,
    readStoredTheme,
    () => "system"
  );
  const systemDark = React.useSyncExternalStore(
    subscribeTheme,
    getSystemDarkSnapshot,
    () => false
  );

  const selectTheme = (next: ThemeChoice) => {
    try {
      if (next === "system") localStorage.removeItem("color-scheme");
      else localStorage.setItem("color-scheme", next);
    } catch {
      // ignore storage errors
    }
    applyTheme(next);
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  const resolvedDark = choice === "dark" || (choice === "system" && systemDark);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label={`Color theme: ${choice}. Click to change.`}
            className="size-8"
          />
        }
      >
        {resolvedDark ? <Moon className="size-4" /> : <Sun className="size-4" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-36">
        <DropdownMenuItem onClick={() => selectTheme("light")}>
          <Sun className="size-4" />
          <span>Light</span>
          {choice === "light" && <span className="ml-auto text-xs text-primary">•</span>}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => selectTheme("dark")}>
          <Moon className="size-4" />
          <span>Dark</span>
          {choice === "dark" && <span className="ml-auto text-xs text-primary">•</span>}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => selectTheme("system")}>
          <Monitor className="size-4" />
          <span>System ({systemDark ? "dark" : "light"})</span>
          {choice === "system" && <span className="ml-auto text-xs text-primary">•</span>}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
