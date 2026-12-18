# Delayo Design System (`antigravity_` Proposal)

## Creative Direction & Reference Lineage
This visual overhaul re-architects Delayo across three surfaces — **Extension Popup** (`Operate`), **Options Workspace** (`Operate`), and **Public Landing Page** (`Persuade`) — grounded in live visual research from **Awwwards**, **Siteinspire**, and **Site of Sites**:

1. **Flat Surface Hierarchy over Drop Shadows** (*Siteinspire / Awwwards*): Heavy card shadows and muddy `#e9e9e9` / `#3a4255` backgrounds are replaced by crisp `1px` hairline borders and deliberate tonal surface layers (`--dl-bg` -> `--dl-surface` -> `--dl-well`).
2. **Monochrome Restraint + One Calibrated Ember Accent** (*Site of Sites / Alma Cecilia Suarez*): Clashing legacy accents (`#8A05BE` purple, `#FFD700` yellow, inline `#ffb26f` peach buttons) are removed in favor of two harmonized themes (**Warm Architectural Paper** light mode and **Obsidian Chrono** dark mode) anchored by **Delayo Ember** (`#D84A0A` light / `#FF6B24` dark), engineered for WCAG AA contrast.
3. **Typography & Tabular Discipline** (*Web Typography / Top Design*): Self-hosted static hinted WOFF2 fonts (`Bricolage Grotesque` for editorial display headers and `Onest` with `tabular-nums` for crisp Windows ClearType UI legibility, timestamps, countdowns, and numeric counters) replace bloated `Inter` TTF assets (~180 KB total payload vs 2.8 MB prior).
4. **3×3 Schedule Matrix & Bespoke Vector Craft**: Preserves the familiar 3×3 spatial grid (`Later today`, `Tonight`, `Tomorrow` / `Weekend`, `Next week`, `Next month` / `Someday`, `Custom`, `Recurring`) inside a unified `600px` max-width popup frame (falling back cleanly to 2 columns below `460px` with zero horizontal overflow), with low-vision-friendly element sizing (`>= 12px` body/meta typography, `36px` icon controls, `h-9`+ primary actions). Every preset tile separates the action label from its live timing metadata (`splitPresetLabel`), paired with consistent `1.5px`-stroke vector iconography (`DelayoIcons.tsx`) and bespoke empty-state & 5-step onboarding vector illustrations.

## Token Reference (`src/index.css`)
| Token | Warm Paper (Light) | Obsidian Chrono (Dark) | Role |
|---|---|---|---|
| `--dl-bg` | `#F6F5F0` | `#12151C` | Canvas ground |
| `--dl-surface` | `#FFFFFF` | `#1A1E28` | Primary elevated card surface |
| `--dl-surface-elevated` | `#FAF9F6` | `#222734` | Secondary / interactive surface |
| `--dl-well` | `#ECEAE3` | `#272D3C` | Segmented tracks, icon frames, input wells |
| `--dl-border` | `rgba(20, 21, 24, 0.13)` | `rgba(244, 243, 239, 0.18)` | Hairline structural border |
| `--dl-border-strong` | `rgba(20, 21, 24, 0.24)` | `rgba(244, 243, 239, 0.30)` | High-clarity interactive border |
| `--dl-ink` | `#141518` | `#F4F3EF` | Primary text & active states |
| `--dl-ink-secondary` | `#434751` | `#C4CAD8` | Supporting descriptions |
| `--dl-ink-muted` | `#5C606C` | `#9CA3B4` | Timestamps & metadata |
| `--dl-ember` | `#D84A0A` | `#FF6B24` | Primary interactive accent |
| `--dl-turbo-bg` | `#FF7526` | `#FF7526` | High-salience 10% accent Turbo (+1h) bar (`#120702` ink, 7.4:1 AAA) |

## Surface Guidelines
- **Popup (`600px` max-width, `<= 600px` height ceiling, responsive down to `320px`)**: Unified `PopupHeader` with `DelayoMark`, live `[count]` queue pill, and circular `36px` hairline utility buttons; `TabScopeCard` shared across home, custom, and recurring routes; preserved 3×3 schedule matrix with zero horizontal overflow; locked-height `SettingsView` flex scroll panel with zero dead vertical scroll void.
- **Options Workspace (`max-width: 1040px`)**: Matte segmented pill navigation, 3-metric Queue KPI strip, crisp data table with domain subtitles and recurring indicators, 2-column grouped `DelaySettings`, and `ProductivityStats` cards.
- **Landing Page (`docs/index.html`)**: Interactive live Delayo popup preview in the hero, synchronized Warm Paper / Obsidian Chrono theme switcher, and cohesive typography/palette tokens.
