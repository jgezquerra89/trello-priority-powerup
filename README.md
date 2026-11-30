# Priority & Status: a Trello Power-Up

Gives every Trello card a **priority** and a **status**, shows them on the card, and sorts lists by either.

- **Back of the card:** **Priority** and **Status** badges in the top area, next to Members, Labels and Dates. Clicking one opens a dropdown to change or clear it.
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
- The dot before each card name is its Priority color, and the initials after it are the card's members (up to 3, then "+N"). A red line marks today.
- **Days / Weeks / Months** zoom, plus **Today** to jump back. Zoom and Hide done are remembered per browser.
- Click a bar or a card name to open a **side panel** (cards with no dates are listed under the chart and open it too):
  - One-click **Status** and **Priority** pickers that save immediately.
  - **Members:** every board member as a chip. Click to assign or unassign; it saves immediately. Boards with more than 8 members get a search box.
  - An edit form for the card's **name, start date, due date and description**. Click **Save changes** (or press Ctrl/⌘+Enter in the description). Unsaved edits are kept if you close the panel or a save fails, and the title shows a • until they're saved.
  - **Open card** jumps to the full card. **Esc** closes the panel.

Editing name, dates, description and members uses Trello's API, so it needs the one-time setup below. Each person also clicks **Connect to Trello** in the panel once. Until then, the panel shows the description read-only.

### Turning on editing (one-time API key)

1. In <https://trello.com/power-ups/admin>, open the Power-Up and go to **API key**. Click **Generate a new API key**.
2. Under **Allowed origins**, add `https://jgezquerra89.github.io` (the host serving the Power-Up).
3. Put the key in `js/config.js` as `appKey`, then commit and push. The API key is a public identifier, safe to commit. Each person's access token stays in their own browser, and the code never sends it in a URL.

Leaving `appKey` empty turns this editing off; everything else keeps working. It shows the current board only, and archived cards are left out.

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
   - `card-detail-badges`
   - `list-sorters`
   - `show-settings`

   `card-back-section` is no longer used; leave it off.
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
| `index.html`, `js/client.js` | Connector Trello loads in the background: board button, card badges, card-back badges with dropdowns, list sorters, settings |
| `settings.html`, `js/settings.js` | Board settings popup for renaming options |
| `gantt.html`, `js/gantt.js`, `css/gantt.css` | Full-screen Gantt view and its side panel, opened from the board button |
| `js/gantt-model.js` | Turns lists and card dates into timeline rows (no Trello code) |
| `js/card-edit.js` | Side-panel logic: date conversion, validation, changed fields, member initials and toggling (no Trello code) |
| `js/config.js` | Power-Up settings: the Trello API key for editing from the Gantt view |
| `js/categories.js` | Categories, options, names, badges, sorting (no Trello code) |
| `js/ui.js`, `css/powerup.css` | Shared helpers and styles for the settings popup and Gantt view |
| `img/` | Icons |
| `test/` | Unit tests for `js/categories.js`, `js/gantt-model.js` and `js/card-edit.js` |
| `dev/` | Local preview only: mock Trello, preview board, static server |
