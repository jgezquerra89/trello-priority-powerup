# Priority & Status: a Trello Power-Up

Gives every Trello card a **priority** and a **status**, shows them on the card, and sorts lists by either.

- **Back of the card:** a "Priority & Status" section with one row of one-click options for each. Clicking the selected option again clears it.
- **Front of the card:** a colored badge for each one that's set. Cards with neither get no badge.
- **List menu:** Sort By… → **Priority (highest first)** or **Status (Not started → Done)**. Unset cards go last, and tied cards keep their current order.
- **Board settings:** rename any option for each board.
- **Gantt view:** a **Gantt** button in the board header opens a full-screen timeline of the board (see below).
- **Guests / non-members:** can see values but not change them.

| Priority | Badge color |   | Status      | Badge color |
|----------|-------------|---|-------------|-------------|
| Highest  | red         |   | Not started | gray        |
| High     | orange      |   | Started     | sky blue    |
| Medium   | yellow      |   | Review      | purple      |
| Low      | blue        |   | Done        | green       |
| Lowest   | gray        |   |             |             |

Values are stored on each card, and custom names on each board, in Trello's shared Power-Up data, so everyone on the board sees the same thing. No server or database is involved, and the app needs no API key.

Cards store the option's position (1, 2, 3…), not its name. Renaming an option updates every card that has it right away.

To add a category or change the default names or colors, edit `CATEGORIES` in `js/categories.js` (plus a `.c-<color>` rule in `css/powerup.css` for any new color), then run the tests.

## Gantt view

Click **Gantt** in the board header. Every card on the board with dates becomes a row, grouped under its list in board order.

- **Both start and due date:** a bar from start to due, colored by Status. Cards with no status are gray.
- **Due date only:** a diamond on the due date. **Start date only:** a ring on the start date.
- **Done** (Status = Done, or the due date ticked complete): faded, with the name struck through. **Hide done** removes them.
- **Overdue** (due date passed, not done): red outline.
- The dot before each card name is its Priority color, and a red line marks today.
- **Days / Weeks / Months** zoom, plus **Today** to jump back. Zoom and Hide done are remembered per browser.
- Click a bar or a card name to open the card. Cards with no dates are listed under the chart.

The view is read-only: change dates on the card itself and the chart updates. It shows the current board only, and archived cards are left out.

## Install it for your workspace

You need to be an **admin of the Trello workspace**.

### 1. Host the files over HTTPS

Trello loads Power-Ups from a public HTTPS URL. Any static host works. Upload the whole folder except `dev/` and `test/`, which are optional.

- **GitHub Pages:** push this folder to a repo, then go to Settings → Pages → Deploy from branch `main` / root. Your URL looks like `https://<you>.github.io/<repo>/`.
- **Netlify:** drag the folder onto <https://app.netlify.com/drop>.

Check that `https://<your-host>/index.html` loads. It shows a blank page, which is expected.

### 2. Register the Power-Up

1. Open <https://trello.com/power-ups/admin> and choose your workspace.
2. Click **New** and fill in:
   - **Name:** Priority & Status
   - **Workspace:** yours
   - **Iframe connector URL:** `https://<your-host>/index.html`
3. Open the **Capabilities** tab and turn on:
   - `board-buttons`
   - `card-badges`
   - `card-back-section`
   - `list-sorters`
   - `show-settings`
4. Optionally, under **Basic information**, set the icon to `https://<your-host>/img/icon.svg`.

### 3. Turn it on for a board

On a board in that workspace, open **Power-Ups → Custom** and click **Add** next to the Power-Up. To rename options, open **Power-Ups → (the Power-Up) → ⋯ → Settings**.

## Develop

```bash
npm test               # category and Gantt logic tests
npm run preview        # local preview server on port 8791
```

Then open <http://localhost:8791/dev/preview.html>. It's a fake Trello board that runs the real Power-Up code, so you can try setting priority and status, sorting, renaming options, the Gantt view, dark theme and view-only mode without deploying.

### Files

| Path | What it is |
|------|------------|
| `index.html`, `js/client.js` | Connector Trello loads in the background: badges, card-back section, list sorters, settings |
| `section.html`, `js/section.js` | The priority and status picker on the back of a card |
| `settings.html`, `js/settings.js` | Board settings popup for renaming options |
| `gantt.html`, `js/gantt.js`, `css/gantt.css` | Full-screen Gantt view opened from the board button |
| `js/gantt-model.js` | Turns lists and card dates into timeline rows (no Trello code) |
| `js/categories.js` | Categories, options, names, badges, sorting (no Trello code) |
| `js/ui.js`, `css/powerup.css` | Shared helpers and styles for the two iframes |
| `img/` | Icons |
| `test/` | Unit tests for `js/categories.js` and `js/gantt-model.js` |
| `dev/` | Local preview only: mock Trello, preview board, static server |
