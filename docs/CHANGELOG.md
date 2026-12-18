# Changelog

All notable changes to this project will be documented in this file. See [standard-version](https://github.com/conventional-changelog/standard-version) for commit guidelines.

## 2.0.1 (2026-12-18)

### Fixes

- initialize theme synchronously before first paint (`theme-init.js`), cache explicit theme choices locally, and share reactive theme state across extension views to eliminate light-theme dark flicker on dark OS themes
- move `tabGroups` from required `permissions` to `optional_permissions` so v1.x extensions auto-update cleanly without being disabled by Chrome while still grouping reopened tabs via `tabs.group` and requesting `tabGroups` only when naming a Chrome group

## 2.0.0 (2026-12-17)

### Visual & Brand Overhaul

- redesigned extension popup, full-page Options workspace, and public landing page around Warm Paper & Obsidian Chrono themes with automatic Chrome system theme detection (`prefers-color-scheme`)
- replaced extension mark and Chrome toolbar/package icons (`16px`–`128px`) with the new rounded orange hourglass badge
- self-hosted static `Bricolage Grotesque` & `Onest` fonts, 60-30-10 color balance with high-contrast Turbo (+1h) CTA, and enlarged touch/readability sizing inside a crisp 3×3 grid

### Features

- retain awakened tabs in a searchable IndexedDB history accessible both in **Settings → History** (in-popup) and full-page Options, with 1-year, 2-year, or manual retention
- add **Mute tabs when they wake up** control prominently in **Settings → General** and History, plus optional HTML media pause on wake
- protect favorite history entries with versioned JSON export/import and restore selected awakened tabs directly into named Chrome tab groups
- add an application storage budget with warning indicator before history storage reaches its cap

### Quality

- add IndexedDB, controller, Chrome extension E2E, storage normalization, and CI verification coverage
- ensure multi-tab Chrome restoration waits for initial `about:blank` commit before navigation to avoid aborted tab restores

## 1.3.0 (2026-08-21)

### Features

- add editable time fields, quick presets, and month/year calendar navigation
- add General, Statistics, and About sections to the settings view
- add local productivity statistics and English, Portuguese, and Spanish translations

### Fixes

- use the packaged extension icon for scheduled notifications
- align recurring scheduling controls and improve release packaging for the Chrome Web Store

## 1.1.1 (2025-06-13)

### Bug Fixes

- **i18n:** add endDate label ([b2bf834](https://github.com/VountX/Delayo/commit/b2bf834654a89e545766a508f7b443202dd55c7b))
- clean up comments and lint ([f195065](https://github.com/VountX/Delayo/commit/f1950653dd0865de788842416df66e0c6f8abf49))
- ensure multi-tab wake and lint config ([bb3338e](https://github.com/VountX/Delayo/commit/bb3338e8114035949616542023d5608101b0df55))
- **ci:** point upload action to ExtensionNinja/extension-publish@main ([960dd56](https://github.com/VountX/Delayo/commit/960dd56c5c307677571e5df3bec339fe6844e8d7))

## 1.1.0 (2025-04-02)

### Features

- add donation support feature ([a7769c8](https://github.com/VountX/Delayo/commit/a7769c8c6da4642e188bd26df1d1d5691ccc2776))
- **i18n:** add internationalization support for multiple languages ([f3ce582](https://github.com/VountX/Delayo/commit/f3ce582eb9dedd72d1eed8f8d74b11b94184f53e))
- **i18n:** persist selected language in chrome storage ([36fd4c8](https://github.com/VountX/Delayo/commit/36fd4c84f6ea41a18487ada1119db2febd475a3b))
- initial hard fork from snoozr with new identity, features, and styles ([668ed91](https://github.com/VountX/Delayo/commit/668ed91dd14b1ac18f525095b4eae73bca49947a))
- **tab-management:** add multi-tab selection and manage tabs view ([5aae1d3](https://github.com/VountX/Delayo/commit/5aae1d3dec07dc70ccd7d33fe112a3e7e1af5c67))

## [1.0.0] - 2025-03-23

### Added

- 🔄 Renomeação completa de `snoozr` para `Delayo`
- 🧠 Nova identidade visual (ícone, nome, README)
- 📋 LICENSE com atribuição ao fork original
- 🎨 Estilização refinada com Tailwind + DaisyUI
- 🧾 Estrutura inicial de contribuição (commitlint, husky)

---

## Histórico anterior

As versões anteriores à `1.0.0` fazem parte do projeto original [Snoozr](https://github.com/hardchor/snoozr).
