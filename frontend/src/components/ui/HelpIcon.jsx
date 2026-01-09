"use client";

import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

/**
 * HelpIcon (reusable tooltip)
 * - popover via portal ke document.body (tidak merusak layout modal)
 * - bisa custom title + message (string / ReactNode)
 * - open: hover atau click (click akan "pin" sampai klik luar/ESC)
 */
export default function HelpIcon({
  title = "Info",
  message,
  placement = "right", // right | left | top | bottom
  maxWidth = 360,
  offset = 10,
  ariaLabel = "Bantuan",
  icon = "?",
  size = 18,
  zIndex = 99999,
}) {
  const btnRef = useRef(null);
  const popRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [anchorRect, setAnchorRect] = useState(null);
  const [pos, setPos] = useState({
    top: 0,
    left: 0,
    transform: "translate(0,0)",
  });

  const hasDom =
    typeof window !== "undefined" && typeof document !== "undefined";

  const msgNode = useMemo(() => {
    if (message == null) return null;
    return typeof message === "string" ? <div>{message}</div> : message;
  }, [message]);

  const computeAnchor = () => {
    const el = btnRef.current;
    if (!el) return null;
    return el.getBoundingClientRect();
  };

  const computeInitialPos = (rect) => {
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    if (placement === "left") {
      return {
        top: centerY,
        left: rect.left - offset,
        transform: "translate(-100%, -50%)",
      };
    }
    if (placement === "top") {
      return {
        top: rect.top - offset,
        left: centerX,
        transform: "translate(-50%, -100%)",
      };
    }
    if (placement === "bottom") {
      return {
        top: rect.bottom + offset,
        left: centerX,
        transform: "translate(-50%, 0)",
      };
    }
    // right (default)
    return {
      top: centerY,
      left: rect.right + offset,
      transform: "translate(0, -50%)",
    };
  };

  const openTooltip = (pin = false) => {
    const rect = computeAnchor();
    if (!rect) return;

    setAnchorRect(rect);
    setPos(computeInitialPos(rect));
    setOpen(true);
    setPinned(pin);
  };

  const closeTooltip = () => {
    setOpen(false);
    setPinned(false);
  };

  // Hover behavior (only if not pinned by click)
  const onMouseEnter = () => {
    if (!pinned) openTooltip(false);
  };
  const onMouseLeave = () => {
    if (!pinned) closeTooltip();
  };

  // Click toggles pinned mode
  const onClick = () => {
    if (open && pinned) {
      closeTooltip();
      return;
    }
    openTooltip(true);
  };

  // Close on outside click / ESC
  useEffect(() => {
    if (!open || !hasDom) return;

    const onDocMouseDown = (e) => {
      const btn = btnRef.current;
      const pop = popRef.current;
      if (!btn || !pop) return;

      if (btn.contains(e.target) || pop.contains(e.target)) return;
      closeTooltip();
    };

    const onKeyDown = (e) => {
      if (e.key === "Escape") closeTooltip();
    };

    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, hasDom]);

  // Reposition on scroll/resize (when open)
  useEffect(() => {
    if (!open || !hasDom) return;

    const recalc = () => {
      const rect = computeAnchor();
      if (!rect) return;
      setAnchorRect(rect);
      setPos(computeInitialPos(rect));
    };

    window.addEventListener("scroll", recalc, true);
    window.addEventListener("resize", recalc);
    return () => {
      window.removeEventListener("scroll", recalc, true);
      window.removeEventListener("resize", recalc);
    };
  }, [open, hasDom, placement, offset]);

  // Clamp into viewport AFTER popover rendered (needs size)
  useLayoutEffect(() => {
    if (!open || !hasDom) return;
    if (!anchorRect) return;
    const pop = popRef.current;
    if (!pop) return;

    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const popRect = pop.getBoundingClientRect();

    // Convert our pos+transform into a "best effort" clamped anchor by adjusting left/top
    // We'll clamp the final bounding box by shifting left/top a bit.
    let deltaX = 0;
    let deltaY = 0;

    if (popRect.left < pad) deltaX = pad - popRect.left;
    if (popRect.right > vw - pad) deltaX = vw - pad - popRect.right;

    if (popRect.top < pad) deltaY = pad - popRect.top;
    if (popRect.bottom > vh - pad) deltaY = vh - pad - popRect.bottom;

    if (deltaX !== 0 || deltaY !== 0) {
      setPos((prev) => ({
        ...prev,
        left: prev.left + deltaX,
        top: prev.top + deltaY,
      }));
    }
  }, [open, hasDom, anchorRect, placement]);

  const buttonStyle = {
    width: size,
    height: size,
    borderRadius: 999,
    border: "1px solid #cfcfcf",
    background: "#ffffff",
    color: "#1f2937",
    fontWeight: 700,
    fontSize: 12,
    lineHeight: 1,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    margin: 0,
    cursor: "pointer",
    userSelect: "none",
  };

  const popoverStyle = {
    position: "fixed",
    top: pos.top,
    left: pos.left,
    transform: pos.transform,
    zIndex,
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 10,
    boxShadow: "0 10px 25px rgba(0,0,0,0.15)",
    padding: "10px 12px",
    width: `min(${maxWidth}px, 90vw)`,
    maxWidth: `min(${maxWidth}px, 90vw)`,
    color: "#334155",
  };

  const titleStyle = {
    fontWeight: 700,
    marginBottom: 6,
    borderBottom: "1px solid #e5e7eb",
    paddingBottom: 6,
    color: "#0f172a",
  };

  const msgStyle = {
    fontSize: 13,
    lineHeight: "1rem",
    textAlign: "justify",
    whiteSpace: "normal",
    wordBreak: "break-word",
  };

  return (
    <span
      style={{ display: "inline-flex", alignItems: "center", lineHeight: 1 }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <button
        ref={btnRef}
        type="button"
        aria-label={ariaLabel}
        title={title}
        onClick={onClick}
        style={buttonStyle}
      >
        {icon}
      </button>

      {hasDom && open && msgNode
        ? createPortal(
            <div
              ref={popRef}
              style={popoverStyle}
              role="tooltip"
              aria-live="polite"
            >
              {title ? <div style={titleStyle}>{title}</div> : null}
              <div style={msgStyle}>{msgNode}</div>
            </div>,
            document.body
          )
        : null}
    </span>
  );
}
