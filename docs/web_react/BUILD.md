# Building the screens

Read this before working in `webapp/`. What each screen must do is in
[SPEC.md](SPEC.md); the food lookup is in [FOOD_DATA.md](FOOD_DATA.md).

## The design

Direction chosen by the user on 2026-12-22: "Giải phẫu món ăn" with the alley
of "Hẻm Sài Gòn" as the way in. The opening walks down a rainy near-future
Saigon alley to a counter, a bowl of phở comes apart into layers with real
grams and kcal, and the layers become weight plates. Inside the app a day is a
core sample: one slice per food, thickness by kcal, the frame on top is the
target, the gap is what is left.

- **Phones first.** People use this on a phone. Design at 360 px, then 390,
  then 1440. One thumb, bottom of the screen, targets of 44 px, no hover-only
  function. Test with the keyboard open.
- One hue plus `--hot`, which is only for scanning and for being over target.
  Colours come from the tokens in `src/styles/base.css` (four themes, one of
  them light): never write a colour in a screen, 3D materials excepted.
- Saira only. Large condensed numbers carry the page. Bands divided by lines,
  not rounded cards. Radius 2 px. Sentence case, no emoji, no glow, no
  decorative HUD marks: every mark shows real data.
- Nothing from CD Projekt Red or Cyberpunk: Edgerunners.
- Motion answers the person. `useCalm()` / `isCalm()` and the CSS rule in
  `base.css` cover reduced motion. Scroll-driven scenes ease towards the
  scroll position even then: with Windows animations off a wheel notch jumps
  100 px at once.
- 3D only where it carries meaning, loaded lazily, with a finished look when
  `hasWebGL()` is false. Use `isLight()`, `savesData()` and `canvasDpr()`;
  render on demand, stop when hidden, dispose on unmount.

## What is there

| Need | Use |
|---|---|
| Move between pages, close on Back | `app/nav.ts`: `navigate`, `leave`, `usePage`, `useOverlay` |
| The user's data | `app/store.ts`: `useRows()`, `database()`, `useToday()`; writes in `data/diary.ts` |
| A day's foods grouped by dish, meal by hour | `data/meals.ts` |
| Words | `app/text.ts`: `defineText({vi, en})` in the screen's folder, `useText` |
| Numbers, dates, typed numbers, search | `app/format.ts` |
| Dishes, exercises | `app/foodData.ts`: `useLoaded(loadVnFood)` |
| Every food | `food/index.ts` |
| Language, theme, AI switch, motion | `app/preferences.ts` |
| Buttons, fields, sheets, dialogs, notices | `ui/controls.tsx`, `ui/overlays.tsx` |
| Macro bars, line chart, icons | `ui/figures.tsx`, `ui/icons.tsx` |
| Classes `page`, `band`, `big`, `dim`, `num`, `tabs` | `ui/ui.css` |

Screens stay mounted in `<Activity>`: state survives, effects stop while
hidden. Data is reactive, so the refresh table of SPEC 0.5 needs no code.
Vietnamese wording may be improved over the arb files, but keep what a message
says, and fix SPEC section 8 instead of copying it.

## Who writes what

One agent per row. Nobody edits a file outside their row; ask for a change to
shared files (`src/app`, `src/ui`, `src/styles`, `src/data`, `src/engine`,
`src/food`, `App.tsx`, `package.json`) in the final report.

| Agent | Folders | Checklist |
|---|---|---|
| Opening | `screens/opening` | – |
| Today and Workout | `screens/today`, `screens/workout`, `slices` | TD, WO |
| Food | `screens/food` | DI, MP |
| Scan, Settings, Profile | `screens/scan`, `screens/settings`, `screens/profile` | SC, SE, PR, SH-5, SH-6 |

Shared between them, with fixed names and props:

- `slices/index.tsx` (Today): `Slices({ foods, size })`, the small stack shown
  in lists; `tileOfFood(name, values)`.
- `screens/food/AddFood.tsx` (Food): `AddFoodSheet({ day, meal?, onClose })`
  logs by itself; `screens/food/pickers.tsx`: `FoodPicker({ onPick, onClose })`
  and `VariantPicker({ group, start?, onPick, onClose })`.

Tests go to `webapp/test/<screen>.test.ts`. Before reporting:
`npx tsc --noEmit`, `npx vitest run`, a build into a folder of your own
(`npx vite build --outDir ...`), and screenshots at 360, 390 and 1440 px in all
four themes from real Chrome (`playwright-core`, `channel: 'chrome'`). Never
call the real `/api/scan`; answer it with `page.route`.
