# Life-Alignment Habit Tracker

## Project Overview
A browser-based habit tracker that uses the Claude Haiku API to score habits, suggest new ones, and generate weekly AI reviews. Opened directly via `file://` — no build tool, no server required.

---

## File Map
| File | Purpose | Lines |
|---|---|---|
| `index.html` | HTML skeleton only — no CSS, no inline JS | ~256 |
| `styles/main.css` | All styles (16 sections, each marked `/* ═══ SECTION ═══ */`) | ~508 |
| `scripts/app.js` | All logic (25 modules, each marked `/* ─── MODULE ─── */`) | ~1178 |

---

## CSS Sections (`styles/main.css`)
| Section | Description |
|---|---|
| RESET & ROOT | CSS variables, box-sizing reset |
| LOADING OVERLAY | Motivational quote overlay on AI calls |
| ONBOARDING | First-run identity setup card |
| DASHBOARD | Layout, header, container |
| ROADMAP SECTION | Life audit & blueprint reveal |
| CATEGORY GRID | 6-category score cards |
| FORM CARD | Add-habit input row |
| AI SUGGESTIONS | AI-generated habit suggestion chips |
| CHECKLIST | Habit list items with effort sliders |
| HEATMAP | 30-day activity heatmap grid |
| SUNDAY REVIEW | Sunday AI review card |
| COMPLETE DAY | Complete Day CTA |
| TOAST | Notification toast |
| MODALS | Identity edit modal & review modal |
| WALL OF WINS | Dark celebration banner |
| HAMBURGER & SIDEBAR | Slide-in nav sidebar |
| NAV ITEMS & PROFILE VIEW | Profile screen styles |

---

## JS Modules (`scripts/app.js`)
| Module | Key Functions |
|---|---|
| CONSTANTS | `CATS`, `QUOTES`, `CAT_QUOTES`, `FALLBACK_SUGGESTIONS` |
| STORAGE KEYS | `KEY_STATE`, `KEY_IDENTITY`, `KEY_APIKEY`, `CLAUDE_MODEL` |
| IDENTITY | `loadIdentity()`, `saveIdentity(p)` |
| STATE | `freshState()`, `applyDefaults(s)`, `loadState()`, `saveState()` |
| NEW DAY CHECK | `checkNewDay()` |
| API KEY | `getApiKey()`, `setApiKey(k)`, `refreshKeyUI()` |
| DATA MANAGEMENT | `updateArchivedDisplay()`, `exportData()`, `importData(input)` |
| QUOTE SYSTEM | `getContextualQuote()` |
| LOADING OVERLAY | `showOverlay()`, `hideOverlay()` |
| CLAUDE API | `callClaude(system, user, maxTokens)` |
| AI SCORING | `scoreHabit(name, category)`, `analyzeHabitFull(name, category)` |
| AI SUGGESTIONS | `generateSuggestions()`, `renderSuggestions(items)` |
| STREAK DETECTION | `getStreakCount(habitId)`, `hasStreak(id)` |
| SCORE MATH | `calcCategoryScore(habits)`, `calcOverallScore()` |
| CONFETTI | `launchConfetti()` |
| HEATMAP | `_snapshotDay(dateKey)`, `renderHeatmap()` |
| RENDER | `render()`, `renderGrid()`, `renderList()`, `renderHeatmap()` |
| DRAG AND DROP | Drag-to-reorder habit list |
| ACTIONS | `addHabit()`, `deleteHabit(id)`, `archiveHabit(id)`, `setEffort(id,val)`, `completeDay()` |
| BUTTON WIRING | DOM event listeners attached here |
| SUNDAY AI REVIEW | `checkSundayVisibility()` + Sunday AI debrief |
| IDENTITY MODAL | `refreshIdentityPill()`, `openModal()`, `closeModal()` |
| ONBOARDING | First-run flow, saves identity to localStorage |
| AUDIT & ROADMAP | `syncRoadmapUI()`, `ensureDevelopmentIdentityDefaults()` |
| DEVELOPMENT POINTS | `getTotalRequiredPoints()`, `getCurrentDevelopmentPoints()`, `renderMilestones()` |
| SCREEN SWITCHING | `showOnboarding()`, `showDashboard()` |
| UTILITIES | `escHtml()`, `escAttr()`, `showToast(msg)`, `setDateDisplay()` |
| BOOT | `boot()` — app entry point, called on DOMContentLoaded |
| SIDEBAR / NAV / PROFILE | IIFE: `openSidebar()`, `closeSidebar()`, `showView(name)`, `populateProfile()` |

---

## Tech Notes
- **No build tool** — opened via `file://` (no ES modules, no `import`/`export`)
- **Storage:** `localStorage` only
  - `KEY_STATE = 'lifeTracker_v4'` — habits, effort, heatmap, notes
  - `KEY_IDENTITY = 'lifeTracker_identity'` — user profile
  - `KEY_APIKEY = 'lifeTracker_apiKey'` — Anthropic API key
  - `KEY_THEME = 'lifeTracker_theme'` — `'light'` | `'dark'`
- **AI Model:** `claude-haiku-4-5-20251001` via direct Anthropic API
- **State schema v4:**
  ```js
  {
    habits: [],           // array of habit objects
    effort: {},           // { [habitId]: 0-100 | 'rest' }
    lastDate: 'YYYY-MM-DD',
    habitOrder: [],       // ordered array of habit IDs
    heatmap: {},          // { 'YYYY-MM-DD': { overall, cats:{}, habits:{} } }
    notes: {},            // { [habitId]: { 'YYYY-MM-DD': 'reflection text' } }
    archivedLifetimePoints: 0,
    celebrated100: false
  }
  ```

## Feature Map
- **Dark Mode** — toggle in Settings panel; theme attr lives on `<html>` as `data-theme`
- **Daily Notes** — 📝 button on each habit row; modal saves per habit/day; last 7 days feed into Sunday AI Review
- **Habit Detail Page** — click any habit name → shows streak, longest streak, completion rate, avg effort, 90-day mini-heatmap, effort histogram, notes timeline

---

## Archive
Previous versions kept in `../Project1/` as backup:
- `index_1.html` → `index_2.html` → `index_3.html` → `index_4.html` (source)
