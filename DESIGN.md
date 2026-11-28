---
name: oauth-pkce-tui
description: Crisp Unix TUI visualizer for OAuth 2.0 PKCE built on @monos/ui gruvbox theme.
colors:
  primary: "#fabd2f"
  neutral-bg: "#282828"
typography:
  body:
    fontFamily: "var(--ui-font-mono)"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
  title:
    fontFamily: "var(--ui-font-mono)"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.25
rounded:
  md: "var(--ui-radius)"
spacing:
  sm: "8px"
  md: "16px"
---

# Design System: oauth-pkce-tui

## Overview

**Creative North Star: "Terminal Box Inspector"** — `@monos/ui` `gruvbox` dark/light tokens paired with Unicode box-drawing borders (`┌─ [ TITLE ] ─┐` / `└─┘`) and a bottom tmux-style status bar.

## Layout & Navigation

- Left rail houses `EXCHANGE STEPS` (`j/k` selectable list with `▶` cursor and `[✓]` completion markers) and `PARAMETERS` (preset, verifier length, challenge method, `client_id`, `redirect_uri`).
- Main pane displays the active step inspector; mobile collapses cleanly into a single vertical stack.
