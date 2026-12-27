# My Diary 2027

A premium, paper-like digital diary for the whole of 2027. It's an installable Progressive Web App with 3D page turning, handwriting and stickers, and it saves everything on your device.

## Run it

It's a static site with no build step. Serve the folder over http(s) so the service worker, offline mode and install work:

```bash
python -m http.server 8080
# or
npx serve .
```

Open <http://localhost:8080>. To install it, use the browser's **Install app** option (or **Settings → Install app**). On iPhone or iPad, use **Share → Add to Home Screen**.

## What's inside (981 pages)

| Section | Pages |
|---|---|
| Beginning | Gold-embossed front cover with your name · This diary belongs to · Personal information · Contents · 2027 yearly calendar · Vision board · Yearly goals · New Year resolutions · Important dates & birthdays (2) · Bucket list · Year in pixels (mood) · Savings tracker · Books · Movies & shows |
| Every month | Monthly calendar · Goals & priorities · Habit tracker · Mood, water & sleep tracker · Expense tracker · Gratitude journal · Two-page weekly planners · **two pages for every day** · Monthly reflection · Lined notes · Dotted notes · Monthly memories |
| Daily planner (365) | Date, weekday, day-of-year & week · Daily quote · Weather · Mood · Top 3 priorities · To-do checkboxes · Hourly schedule (6am–10pm) · Today in brief · Gratitude · Water glasses & sleep · Photos & stickers · Tomorrow's reminders |
| Dear Diary page (365) | A full lined page for each day: title of the day, your whole story, best moment. In the open-book view it faces that day's planner. |
| End of the year | Memories & photo album (4) · Notes · Your extra notes pages · Year-end reflection · 2028 planner · Letter to future me · Back cover |

Moods, water and sleep you enter on a daily page also show up on the monthly tracker, the Year in Pixels page and the calendars, and the reverse.

## Using it

- **Turning pages:** swipe left/right, drag or click a page corner, use the ‹ › buttons, or press ← / →.
- **Jumping:** coloured month tabs, the ☰ contents panel (with a mini calendar for every month), the page indicator (date or page number), any date on a calendar, or **Today**.
- **Writing:** type directly on any line. Pick **Pen / Pencil / Highlighter / Eraser** to handwrite with a stylus, Apple Pencil, mouse or finger. Colours and thickness are adjustable. Once a stylus has been used, palm touches are ignored.
- **Decorating:** add photos, emoji, washi tape, labels and sticky notes. Select one in **Aa** mode to drag it, resize it (gold handle), rotate it (⟳) or delete it (×).
- **Undo / redo:** the toolbar buttons or Ctrl/⌘+Z, Ctrl/⌘+Y.
- **Bookmarks:** 🔖 adds a ribbon to the page, and the bookmarks panel lists them.
- **Search:** ⌕ or Ctrl/⌘+F searches every entry, sticky note and page title.
- **Shortcuts:** V type · P pen · N pencil · H highlighter · E eraser · T today · B bookmark.

## Privacy, saving & backup

- Every change saves automatically to IndexedDB on your device. The diary reopens on the last page you viewed.
- **PIN lock (Settings):** the diary is encrypted with AES-256-GCM, using a key derived from your PIN (PBKDF2, 210k iterations). It locks again after 3 minutes in the background, or when you choose **Lock now**. A forgotten PIN can't be recovered, so keep a backup.
- **Backup / restore:** downloads a `.json` file with all entries, drawings and photos. Backup files are *not* encrypted.
- **Export PDF:** export this page, these two pages, the whole month or the entire diary, then choose *Save as PDF* in the print window.

## Files

```
index.html            app shell, toolbar, panels
css/style.css         paper, covers, binding, page layouts, dark mode, print
js/store.js           IndexedDB storage + PIN encryption
js/pages.js           2027 calendar maths, page list, page templates
js/ink.js             handwriting canvas, stickers/photos/notes, undo/redo
js/book.js            layout, 3D page flip, swipe/corner gestures, field binding
js/app.js             toolbar, search, bookmarks, lock, export, backup, PWA
sw.js                 offline cache
manifest.webmanifest  install metadata
icons/                app icons
```
