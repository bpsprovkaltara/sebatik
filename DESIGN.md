---
name: SEBATIK
description: Beranda Data Kalimantan Utara (Kalimantan Utara Data Home)
colors:
  primary: "#148FCC"
  primary-strong: "#0A5C8A"
  blue-band: "#0A6699"
  blue-deep: "#0B3D5C"
  blue-tint: "#E8F4FB"
  background: "#F4F6F8"
  surface: "#FFFFFF"
  surface-muted: "#F8FAFC"
  text: "#17212B"
  text-secondary: "#4A5866"
  text-muted: "#5B6875"
  line: "#DCE3EA"
  line-strong: "#C3CED8"
  focus: "#148FCC"
  on-primary: "#FFFFFF"
  achieved: "#2F855A"
  approaching: "#B7791F"
  attention: "#C53030"
  no-data: "#76636D"
typography:
  display:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.5
  numeric:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
rounded:
  sm: "8px"
  md: "12px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
components:
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "20px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    height: "44px"
    padding: "0 12px"
  button-primary:
    backgroundColor: "{colors.primary-strong}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
    height: "44px"
    padding: "0 16px"
---

# SEBATIK Design System

## Overview

SEBATIK is the Kalimantan Utara statistics portal for reading development indicators and for finishing the tasks of operators, verifiers, and admins. Its visual direction is clean and data-oriented: a BPS blue band, clear search, a topic directory, numbers that are easy to scan, and white surfaces with thin lines. Light theme only. [PRODUCT](PRODUCT.md) explains the audience, roles, and data rules.

## Colors

The active tokens across routes are in [portal.css](frontend/src/portal.css); series and status colors are in [tokens.js](frontend/src/tokens.js). Blue marks identity, links, the primary action, and focus. Cool gray forms the background and borders. Green, yellow, and red only state an achievement or validation status; every status color must come with text. An empty data value is written “Belum tersedia” (the UI string stays in Indonesian) and is not turned into zero.

Charts use six sequential series colors from tokens.js. Lines, axis labels, tooltips, and the explanatory tables use a light surface. A correlation keeps its non-causal note; Pearson is hidden if the year pairs are fewer than four.

## Typography

The interface uses a system font, with tabular numbers so that columns and metric cards are easy to compare. The main Home title is written directly in Title Case in JSX: “Data Indikator Pembangunan Kalimantan Utara” (an Indonesian UI string). The title size uses clamp 2.25–3.5rem; section titles are smaller and clearly spaced from the content. Form labels are visible, not only placeholders.

## Layout

The general content width is at most 1200px with a gutter of `clamp(16px, 4vw, 40px)`. The top bar is 72px. Home uses a blue band, a search box, task links, the latest numbers, and a topic directory. Other routes use the Shell with a title band and breadcrumbs; the Workspace (Ruang Kerja) uses a compact header. Desktop uses a grid and tables where suitable; on phones, long data switches to cards or a scrolling table that is clearly explained. There is no horizontal page overflow at 320px and 390px.

## Elevation & Depth

Cards are distinguished mainly by a white surface and a 1px border. Shadows are only used when needed for focus or floating layers, such as the Dialog and the Combobox menu. Blue areas do not use wave or batik ornaments; the Home illustration is the region contour and data points sourced from the region geometry.

## Shapes

The general radius is 8px for controls and 12px for cards. Status badges may be pill-shaped because they hold a short label. Tables use fine separator lines; buttons and main fields have a touch height of at least 44px. A 3px blue focus outline with a 2px offset stays visible on the keyboard.

## Components

Shadcn provides Field, Combobox, Card, Table, Dialog, AlertDialog, Sheet, ChartContainer, and Tooltip. `VizPanel` unites the chart, legend, and data table; a chart does not stand without explanatory text. `LatestValueCard` shows the value, the year, the same-year target, and the empty state. Metadata and verifier decisions use a Dialog; evidence opens in a new tab. An approval asks for a statement that the data and evidence were checked, and a rejection asks for a reason. Role and region authorization is still enforced by the server.

Non-Home pages load progressively; the fallback loads a Skeleton frame. Entry animation only runs when the user has not asked for reduced motion. Controls and status must stay readable without animation.

## Do's and Don'ts

- Use Indonesian labels that name actions and states clearly.
- Keep the relevant provenance, year, period, unit, and source near the number.
- Tell zero apart from empty data on cards, charts, tables, and dialogs.
- Do not infer a good direction or a cause-and-effect correlation without a verified basis.
- Do not bring back the dark theme, the Ombak (wave) motif, SmartSelect, custom modals, or decorative tokens from the old design.

Implementation sources: [Home](frontend/src/pages/HomePage.jsx), [Home styles](frontend/src/pages/beranda.css), [shell](frontend/src/components/layout/Shell.jsx), [Workspace](frontend/src/pages/AdminPage.jsx), and [development](docs/development.md).
