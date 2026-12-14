# RadWatch — Radiology Literature Explorer

A personal, browser-based radiology literature discovery prototype.

## Current implementation

- Multiple folders with independent search criteria
- Journal selection and PubMed search
- Publication-date filters and keyword include/exclude
- Article type categories (heuristic mapping; requires validation)
- PubMed abstracts and links
- Bookmarks, personal tags, and notes
- Versioned JSON defaults (`preferences.json`) and local browser preferences
- JSON preferences import/export with legacy `radlit_v1` migration
- Light/dark theme

## Run locally

No build step is required for this prototype.

1. Open this folder in Visual Studio Code.
2. In the terminal, use `npx http-server -p 8000`.

A network connection is required for PubMed and OpenAlex requests.

## Data and privacy

The starter folder configuration is defined in `preferences.json`. On first launch, RadWatch loads it and saves a working copy in browser local storage. Subsequent folder and bookmark changes are saved locally; they do not modify the starter JSON file. Data is not synchronised between devices. Use **Export preferences** before clearing browser data or moving to another browser. Existing installations using `radlit_v1` are migrated automatically.

## Important limitations

- Article-type classification is heuristic and must not be treated as authoritative.
- Citation sorting is experimental.
- The application is a prototype, not yet a deployed or production-ready service.
- The browser calls public APIs directly; a production version should use a backend for robust API handling, caching, and rate-limit management.

## Git

This project is intended to be tracked with Git. After opening the folder in VS Code, use the Source Control panel to review and commit changes.


## Source structure

- `index.html` — page structure
- `css/styles.css` — visual styles and theme variables
- `preferences.json` — versioned default folder/preferences document
- `js/config.js` — journal catalogue, article categories, theme setup
- `js/state.js` — shared application state, preferences loading, validation, migration and local persistence
- `js/folders.js` — folder and search-criteria UI
- `js/classification.js` — article-type mapping and date ranges
- `js/pubmed.js` — PubMed retrieval and citation sorting
- `js/bookmarks.js` — article rendering, bookmarks, tags and notes
- `js/app.js` — UI event wiring and application startup

The JavaScript files are loaded as ordered classic scripts so this first refactor does not require a bundler or package installation.


## Article classification

RadWatch assigns one primary category using PubMed publication types first, then conservative title/abstract clues:

- Narrative Review
- Systematic Review / Meta-analysis
- Society Guidelines
- Randomized Controlled Trial
- Original Research
- Case Report / Case Series
- Editorial / Commentary
- Other / Unclassified

RCTs receive their own article label. Selecting **Original Research** in a folder also includes RCTs, so a broad original-research folder can include all primary research while a dedicated RCT folder remains possible. Records tagged only as a generic Journal Article are not automatically classified as Original Research.

Classification is heuristic. Check the PubMed record or full article before relying on a category for a formal review.


## Restoring preferences

- **Restore default folders** replaces the built-in folder set with the version in `preferences.json`, while preserving user-created folders and all bookmarks.
- **Reset all preferences** restores the built-in folders and clears user-created folders and bookmarks. The app asks for confirmation before either operation.
- Built-in folders are identified with `kind: "default"`; folders created in the app use `kind: "user"`. Older exports are recognized by matching the default folder names during import/migration.


## Bookmark library and folder management

The Bookmarks view includes full-text filtering across article metadata, abstracts, tags, notes and PMID, plus a tag selector. Filters can be cleared together. Folders can be deleted from the selected folder view; deleting a folder does not delete bookmarks.

## Folder manager

Use **Manage folders** in the sidebar to manage the folder collection in one place. The manager supports creating folders, renaming them, editing publication-date range, sort order, result limit, article-type categories and journal selections, deleting folders, and moving folders up or down. Changes are saved to browser storage. Deleting a folder does not delete bookmarks. Built-in and user-created folders are labelled separately; restoring defaults remains available as a separate operation.


## Journal management

RadWatch includes a built-in journal catalogue and supports user-managed custom journals. Open **Manage journals** in the sidebar to search the catalogue, add a custom journal by title and ISSN, edit custom entries, or remove them. ISSNs are validated using the ISSN check digit. Custom journals are included in preference exports and restored by preference imports.

Custom journals use PubMed's ISSN search field (`[IS]`). Removing a custom journal also removes it from folder journal selections; saved articles and bookmarks are not affected. Built-in catalogue entries remain read-only.


## Display and navigation improvements

- Article abstracts are hidden in result cards and open in a dedicated preview dialog.
- Search results and bookmarks are paginated at 25 articles per page.
- The result display cap is a numeric setting from 1 to 1,000; 1,000 displays all classified articles retrieved by RadWatch.
- PubMed candidate retrieval is capped at 1,000 records.
- A floating Back to Top control appears after scrolling.
- The Search PubMed action is hidden in the Bookmarks view.


## Optional open-access lookup

- Open-access metadata lookup through Europe PMC can be enabled or disabled in Search criteria.
- It is disabled by default to keep searches faster.
- When enabled, Europe PMC is queried after PubMed retrieval/classification; it does not change PubMed candidate retrieval or classification.
- The setting is persisted in browser preferences and included in JSON export/import.
- When disabled, new search records have an unchecked/unknown OA status; existing bookmark metadata is not erased.


## Exclude paid articles

- The "Exclude paid articles" option is available only when "Check open-access status" is enabled.
- When selected, records explicitly identified by Europe PMC as not open access are excluded from search results.
- Open-access records and records with unknown status are retained. Unknown includes records whose lookup failed or could not be matched.
- The option is persisted in browser preferences and included in JSON import/export.
- Disabling the open-access lookup disables this filter without deleting the saved preference.
