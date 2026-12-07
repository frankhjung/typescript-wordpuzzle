---
status: accepted
---

# Web UI Modernisation Specification (REQ-004)

## 1. Overview and Problem Statement

This specification defines the prioritised modernisation, accessibility,
usability, and performance improvements for the client-side TypeScript web
application specified in [REQ-003][req-003].

A review conducted using Modern Web Guidance—combining an automated
`legacy-scan` (covering deterministic legacy rules across ~20% of the
guidance catalogue, surfacing two verified findings) with a manual audit of the
HTML, CSS, and client-side TypeScript against the full guidance
corpus—identified eleven improvements across accessibility, focus management,
dark mode, mobile ergonomics, rendering performance, and platform API hygiene.

This document specifies every proposed change by priority tier (`P0` through
`P3`), establishes browser support and fallback rules, and records the
resolved design decisions from interactive requirements review.

## 2. Scope and Non-Goals

### 2.1 In Scope

All eleven prioritised items (`P0`–`P3`) targeting the static web shell,
stylesheet, browser runtime, TypeScript compiler target, and DOM test suite:

- `static/index.html`
- `static/style.css`
- `src/web/view.ts`
- `src/web/solver.ts`
- `src/web/dictionary.ts`
- `tsconfig.json`
- `test/web-view.test.ts`
- `docs/REQ-003-web-user-interface.md` (updated in place to reflect the updated
  DOM structure and `#input-size` input type)
- `README.md`

### 2.2 Non-Goals

- Introducing external UI frameworks, CSS preprocessors, or runtime
  dependencies.
- Adding backend services, server-side rendering, or server-side persistence.
- Altering core puzzle semantics, validation rules, or CLI solver parity
  ([REQ-001][req-001] and [REQ-002][req-002]).
- Adopting `Map.groupBy()` in `src/web/solver.ts`, as `Map.groupBy()` requires
  ES2024 / Node.js 21+ while `package.json` specifies `engines.node >= 20.0.0`.

## 3. Browser Support and Fallback Policy

Unless overridden during review, this specification follows the Modern Web
Guidance default compatibility policy:

- **Baseline Widely Available** features are safe to use directly without
  polyfills or fallbacks (for example, `color-scheme`, `:focus-visible`,
  `:where()`, `dvh`, `Array.prototype.toSorted()`, `AbortSignal.timeout()`,
  and `Element.prototype.replaceChildren()`).
- **Baseline Newly Available** or **Limited Availability** features—such as
  CSS `light-dark()`—must retain standard Widely Available fallbacks (such as
  `@media (prefers-color-scheme: dark)` custom properties) and feature
  detection via `@supports`.

## 4. Prioritised Requirements

| Priority | ID   | Summary                                       | Target Files                                                  |
| :------- | :--- | :-------------------------------------------- | :------------------------------------------------------------ |
| P0       | P0.1 | Focus-visible outlines and Forced Colors      | `static/style.css`                                            |
| P0       | P0.2 | Accessible form wiring and validation focus   | `src/web/view.ts`                                             |
| P0       | P0.3 | Live-region throttling and semantic spinners  | `src/web/view.ts`, `static/style.css`                         |
| P0       | P0.4 | Modern `.visually-hidden` utility             | `static/style.css`                                            |
| P1       | P1.1 | Dark mode (`light-dark()`) and WCAG contrast  | `static/index.html`, `static/style.css`                       |
| P1       | P1.2 | Mobile zoom, touch targets, numeric selection | `static/style.css`, `src/web/view.ts`                         |
| P2       | P2.1 | Non-blocking `defer` script loading           | `static/index.html`                                           |
| P2       | P2.2 | Rendering containment for word groups         | `static/style.css`                                            |
| P2       | P2.3 | Semantic chip lists, headings, CSP cleanup    | `static/index.html`, `static/style.css`, `src/web/view.ts`    |
| P3       | P3.1 | `ES2023` target, `toSorted()`, fetch timeout  | `tsconfig.json`, `src/web/solver.ts`, `src/web/dictionary.ts` |
| P3       | P3.2 | CSS `@layer`, logical properties, typography  | `static/style.css`                                            |

### 4.1 P0 — Critical (Accessibility, Focus, and Live Regions)

#### P0.1 High-Contrast `:focus-visible` Outlines and Forced Colors

- Remove `outline: none` from `.form-input` in `static/style.css`. Reliance
  on a 20%-opacity `box-shadow` on `:focus` fails WCAG 1.4.11 (3:1 non-text
  contrast) and disappears in Windows Forced Colors Mode.
- Apply consistent `:focus-visible` styles (`outline` with `outline-offset: 2px`
  and >= 3:1 contrast) across `.form-input`, `.checkbox-input`, `.btn-primary`,
  `.btn-secondary`, and `.app-footer a`.
- Ensure focus rings remain visible under `@media (forced-colors: active)` by
  using `outline` rather than `box-shadow` alone.

#### P0.2 Accessible Form Wiring and Validation Focus Routing

- Assign unique `id` attributes to every field hint
  (`<small class="form-hint">`) and link each input (and `#toggle-repeats`) to
  its hint via `aria-describedby`.
- When validation fails (`model.outcome.type === "invalid"`), update
  `aria-describedby` or reference the error summary so screen-reader users
  receive field context and error instructions.
- Remove the redundant `aria-label` attribute added by `createField()` on
  inputs that already have an explicit `<label for="...">`.
- Replace `aria-required="true"` on mandatory inputs with the native `required`
  attribute (safe because `form.noValidate = true` suppresses native browser
  popups while preserving semantics) and add `aria-hidden="true"` to the visual
  `*` indicator.
- Remove redundant `role="group"` and conflicting `aria-label` from
  `<fieldset>` so the `<legend>` remains its authoritative accessible name.
- Explicitly set `htmlFor = "toggle-repeats"` on the checkbox `<label>`.
- Add `aria-hidden="true"` to the decorative `.alert-icon` (`"!"`) in the
  dictionary failure banner.
- On invalid form submission, move keyboard focus programmatically to the error
  summary banner (`tabindex="-1"`, `role="alert"`), including on repeated
  invalid submissions (because `update()` produces a new `outcome` object
  reference), while preserving `model.outcome` on input until the next
  `submit` (preserving [REQ-003][req-003] TEA parity).

#### P0.3 Live-Region Throttling and Semantic Loading States

- Stop replacing `.results-pane` on every keystroke in `updateAppView()`. Only
  re-render `.results-pane` when `model.dictionary` or `model.outcome` changes
  by reference (tracked per mounted shell via `WeakMap<HTMLElement, ...>` so
  tests remain isolated), eliminating continuous screen-reader re-announcements
  while typing.
- Remove `aria-live="polite"` from `.results-pane` and add a single persistent
  visually hidden `role="status"` (`aria-live="polite"`) announcer element in
  `.app-shell`, updated only when `model.dictionary` or `model.outcome` changes
  by reference, keeping large word-chip lists out of live-region churn and
  reserving `role="alert"` for genuine error states.
- Replace the unsemantic `.spinner-large` `<div>` in the dictionary loading
  card with a native indeterminate `<progress>` element carrying an accessible
  label (`aria-label="Loading dictionary"`).
- Add `aria-hidden="true"` to the inline button `.spinner` while keeping the
  accessible text `"Loading Dictionary..."`.
- Style the spinner and `<progress>` indicator for `@media (forced-colors:
active)` so activity remains visible in High Contrast Mode.
- Honour `@media (prefers-reduced-motion: reduce)` across UI transitions as
  well as spinner animation duration.

#### P0.4 Modern `.visually-hidden` Utility

- Replace deprecated `clip: rect(0, 0, 0, 0)` in `.visually-hidden` with
  `clip-path: inset(50%)` scoped via
  `.visually-hidden:where(:not(:focus-within, :active))` so any focusable
  visually hidden elements become visible when focused.

### 4.2 P1 — High (Dark Mode, Contrast, and Mobile Usability)

#### P1.1 Dark Mode (`light-dark()`) and WCAG Contrast Fixes

- Add `<meta name="color-scheme" content="light dark">` to `<head>` in
  `static/index.html` to prevent a light-mode canvas flash before stylesheets
  apply.
- Declare `color-scheme: light dark;` and `accent-color: var(--color-primary);`
  on `:root` in `static/style.css` so native form controls and scrollbars adapt
  to the active theme.
- Follow the Baseline Widely Available policy: define light and dark colour
  tokens using `light-dark()` inside `@supports (color: light-dark(white,
black))` while retaining the `@media (prefers-color-scheme: dark)` custom
  property overrides as the Widely Available fallback (resolving the
  `legacy-scan` `dark-mode` finding).
- Darken `--color-border` in light mode (currently `#cbd5e1`, ~1.5:1 against
  `#ffffff`) or introduce a dedicated `--color-input-border` token achieving at
  least 3:1 contrast against `--color-surface` (WCAG 1.4.11).
- Lighten `--color-error` in dark mode (currently `#ef4444` on `#450a0a`,
  ~3.55:1) so error text achieves at least 4.5:1 contrast against
  `--color-error-bg` (WCAG 1.4.3).
- Add a visible border on `.word-chip` (or `@media (forced-colors: active)`
  border fallback) so chip boundaries do not disappear in Forced Colors Mode.

#### P1.2 Mobile Ergonomics, Touch Targets, and Numeric Selection

- Set `font: inherit; font-size: max(1rem, 1em);` on `.form-input` so input
  text is at least `16px`, preventing iOS Safari automatic viewport zoom on
  focus.
- Increase interactive control `min-block-size` (inputs, checkboxes, primary and
  secondary buttons) to at least `44px`–`48px` under
  `@media (pointer: coarse)` to satisfy mobile touch-target ergonomics.
- Add `autocorrect="off"` alongside `autocapitalize="none"` and
  `spellcheck="false"` on letter inputs, and add `enterkeyhint` (`"next"` or
  `"go"` / `"done"`) to assist virtual keyboards.
- Resolve the `InvalidStateError` risk in `updateAppView()` where
  `sizeInput.setSelectionRange()` is called on `<input type="number">` by
  switching `#input-size` to `type="text"` with `inputmode="numeric"` and
  `pattern="[4-9]"` (eliminating spinner/scroll quirks and supporting
  `setSelectionRange` cleanly).
- Replace `min-height: 100vh` on `.app-shell` with `min-block-size: 100vh;`
  followed by `min-block-size: 100dvh;` so mobile browser toolbars do not clip
  the footer.

### 4.3 P2 — Medium (Performance and Semantic HTML)

#### P2.1 Non-Blocking Script Loading

- Add the `defer` attribute to both `<script defer src="dictionary.js">` and
  `<script defer src="app.js">` in `static/index.html` so the 638 KB
  dictionary script no longer blocks initial HTML parsing, while preserving
  execution order and `file://` compatibility.

#### P2.2 Rendering Containment for Word Group Cards

- Apply `content-visibility: auto;` and
  `contain-intrinsic-block-size: auto 12rem;` to `.word-group-card` in
  `static/style.css` so large result sets in `repeats` mode skip off-screen
  layout and paint work until scrolled near the viewport.

#### P2.3 Semantic Chip Lists, Heading Hierarchy, and CSP Hygiene

- Move the inline `style="..."` attribute on the `<noscript>` fallback container
  in `static/index.html` into a `.noscript-notice` class in `static/style.css`
  to keep markup free of inline styles and compatible with strict CSP headers.
- Fix the heading hierarchy in `renderResults()` (`src/web/view.ts`) so
  top-level status, error, and results headings use `<h2>` instead of skipping
  from `<h1>` to `<h3>`, reserving `<h3>` for `.word-group-title`.
- Render word chips inside `<ul class="chips-container" role="list">` with
  `<li>` elements wrapping each `.word-chip` (using `role="list"` to preserve
  list semantics in Safari when `list-style: none` is applied).

### 4.4 P3 — Low (Modern JavaScript and CSS Architecture)

#### P3.1 Modern JavaScript Primitives and Fetch Timeout

- Bump `target` and `lib` in `tsconfig.json` from `ES2022` to `ES2023`
  (matching `engines.node >= 20.0.0` in `package.json`).
- Replace `[...groupWords].sort((a, b) => a.localeCompare(b))` in
  `src/web/solver.ts` with `groupWords.toSorted((a, b) => a.localeCompare(b))`
  (resolving the `legacy-scan` `js/copying-array-methods` finding).
- Pass `{ signal: AbortSignal.timeout(15_000) }` to `fetch("./dictionary")` in
  `src/web/dictionary.ts` so stalled HTTP requests time out cleanly. Timeout
  errors (`DOMException` with `name === "TimeoutError"`) must surface a clear
  timeout message in the dictionary failure alert banner with the Retry action.

#### P3.2 CSS Cascade Layers, Logical Properties, and Typography

- Organise `static/style.css` into explicit cascade layers:
  `@layer reset, base, theme, components, utilities;`.
- Replace the global `* { box-sizing: border-box; margin: 0; padding: 0; }`
  reset with targeted element resets inside `@layer reset`.
- Adopt logical CSS properties (`min-block-size`, `padding-block`,
  `padding-inline`, `margin-block-end`) where layout-direction independence is
  beneficial.
- Set `line-height: 1.5` on `body`, apply `text-wrap: balance` to headings, and
  add `overflow-wrap: break-word` to `.alert-desc` and `.error-list`.
- Remove unused CSS rules and design tokens (`.app-subtitle`, `--radius-md`,
  `--radius-lg`, and `--color-primary-light`).

## 5. Resolved Design Decisions

The following decisions were settled during interactive requirements review
(`requirements-review` / `/grill-me`):

1. **Browser support policy (`P1.1`):** Target Baseline Widely Available — use
   `light-dark()` inside `@supports` and retain the
   `@media (prefers-color-scheme: dark)` custom property fallback.
2. **Validation failure focus and state (`P0.2`):** Move focus to the error
   summary banner (`tabindex="-1"`, `role="alert"`) on invalid submit (including
   repeated invalid submissions), while preserving `model.outcome` on input
   until the next `submit` to keep [REQ-003][req-003] TEA parity.
3. **Numeric input control (`P1.2`):** Switch `#input-size` to `type="text"`
   with `inputmode="numeric"` and `pattern="[4-9]"` to avoid spinner/scroll
   quirks and support `setSelectionRange` cleanly.
4. **Live-region structure (`P0.3`):** Add a single persistent visually hidden
   `role="status"` (`aria-live="polite"`) announcer element in `.app-shell`
   updated only when `model.dictionary` or `model.outcome` changes, and remove
   `aria-live` from `.results-pane`.
5. **Documentation scope:** Update [REQ-003][req-003] in place alongside the
   code changes to reflect the updated DOM structure and `#input-size` input
   type; keep `GLOSSARY.md` unchanged (aligning `REQ-004` prose to existing
   terms).

## 6. Verification Strategy

1. **Automated DOM and Unit Tests (`test/web-view.test.ts`):**
   - Verify `aria-describedby` links every input and checkbox to its hint.
   - Verify typing in form inputs preserves `.results-pane` DOM nodes and does
     not mutate the persistent `role="status"` live-region text.
   - Verify focus moves to the error summary banner (`tabindex="-1"`) on
     invalid submission.
   - Verify word chips render inside a semantic `<ul>` list with `<h2>` /
     `<h3>` heading hierarchy.
2. **Build, Lint, and Type Checks:**
   - Run `make format`, `make lint`, `make check`, `make build`, and `make test`
     (including `test/web-parity.test.ts` and `test/web-properties.test.ts`).
3. **Modern Web Guidance Re-Scan:**
   - Run `npx -y modern-web-guidance@latest legacy-scan` to confirm both
     deterministic findings (`dark-mode` and `js/copying-array-methods`) are
     resolved.
4. **Manual Browser Verification:**
   - Serve `dist/` via `make serve` and verify keyboard-only navigation,
     light/dark mode switching, Forced Colors Mode emulation, `file://`
     execution, and 320 px mobile viewport reflow.

[req-001]: REQ-001-wordpuzzle-specification.md
[req-002]: REQ-002-pure-cli-action-evaluator.md
[req-003]: REQ-003-web-user-interface.md
