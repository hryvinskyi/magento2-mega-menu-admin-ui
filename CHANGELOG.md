# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Every phrase in the dictionaries of all 26 locales. The new rows are machine-translated.
- Open Mega Menu on Overview and show publication state, written bar and scheduled changes in Menus.
- Overview shows the menu visitors get now in a frame that answers the pointer, says what comes next and when the regular
  menu is back, and lists what needs a look: a bar that wraps now or will wrap on the day a campaign takes over, a page or
  category that was switched off under a link, unpublished changes in words and waiting suggestions.
- The module declares Magento_Directory and Magento_Theme: the drawn header of a first visit shows the store view's
  currency and the welcome text set for its header.
- Each suggestion says where it comes from, what it would change and what stays. A regrouping is shown as the storefront
  draws the panel now and as proposed. Suggestions opens the menu and store view where something waits, and the number
  beside its tab counts exactly that.
- A suggestion that moves an item out of the bar, or shortens a title there, says how many pixels that bar lacks or has to
  spare and what is left afterwards. It says nothing where the bar would still take a second line.
- The AI Models panel names the model, when it was last asked, what is spent of the month's budget and what is sent, with
  a link to every call.
- Add Suggestions, the Clicks report with CSV export and controls for counting, reviews and storefront outlines.
- Clicks shows the first day as it goes, the version live on each day, how many opened submenus ended in a click, the least
  used item of the bar and every link in a table that sorts. The shop draws the menu with the clicks on each link, and the
  export has a column for each day.
- Clicks says where the least used item could go and which store view's bar is short of the room it takes.
- Each entry of a measured bar carries `key`, the name its clicks are counted under.
- **All icons**, under the icons of a part's design, opens the drawer Choose an icon: every icon of each set the shop
  offers, found by words, a page at a time. An icon chosen there stands first in the form with the name of its set.
- The endpoints `editor/icons` and `editor/icon` (GET, `Hryvinskyi_MegaMenu::view`) answer a page of at most 120 icons
  with the number each set has for the same words, and one icon by its set and name. A set the shop does not offer is 400
  `{"error": "set"}`. Their addresses are in the editor page's `urls` as `icons` and `icon`.
- Keep the selected store view when opening the editor or comparing versions.
- `editor/catalogue` answers `categoryLink`, the storefront's own words of the link to a whole category, and a `heading`
  for each filter attribute; the rule vocabulary marks the operators only a stored rule keeps as `keptOperators`.
- The list of menus counts what the editor's Checks find in the saved draft: contrast, a part nobody can see and a bar that
  takes a second line too. A draft in no store view is checked for the default one. `menus/bars` answers the bars to measure.
- A row says where a draft asked of AI Models stands, and offers to ask again for one that failed.

- Delete a campaign without dates in Versions.
- The import drawer names the campaigns that arrive without their dates when the role may not publish.
- Menus says when a store view is disabled, and a menu placed only in such views is **Not shown**.
- **Submenus are loaded** in the menu's own design.
- The editor and Versions say when a campaign waits for the first publication of the regular menu.

### Changed
- `editor/publish` answers `liveFrom`, the moment the version went live in the shop's time zone.
- A change of the design is told in words, with the value before and after.
- A date of another year says its year.
- **Coming up** and the Settings tab's line name the next switch of a menu visitors are or will be shown.
- Overview tells a connected model whose budget is spent, or that is switched off for suggestions, from one that is not
  connected.
- Another kind of submenu opens at once with the parts it starts with, and turning a category group into links or items
  asks nothing first. What the new kind cannot hold is named above the editor, with Undo until the next edit.
- **Delete** in a row's menu offers Undo until the next edit.
- An admin who may only look at menus reads the settings of a part as text; no field is drawn.
- The settings of a part that are rarely needed stand in one closed group, More settings, at its end.
- A published menu that no store view shows is **Not shown** instead of live, and its row says why.
- A drawer shows its own failure, and one that was closed has it told above the list. A file that could not be read is told
  as such.
- An import refused for a fault answers `reason` beside `path`.
- The check of the heaviest panel says **for each tab** when a panel with tabs loads its pictures as it opens, and the
  Overview says the same.
- The list of menus counts what the checks of the written menu find, such as a panel that is too heavy. `menus/bars`
  answers their number as `warnings`.
- Overview, Menus, Suggestions and Clicks say when a theme's font did not load and the width they tell of a bar is an
  estimate, in the words of the editor's Checks.
- The two menus of a comparison, in Versions and in Suggestions, are drawn in the frame Overview and Clicks use. Versions
  now says it waits for a drawing, and says when one failed or is no longer kept, with a way to draw both again.

### Removed
- Wording of the editor that no page asks for: the names of the fields and groups of a part's design, which come with the
  part's form, and three names of the rule drawer.

## [1.0.0] - 2026-12-04

### Added
- The Versions page (`hryvinskyi_mega_menu/versions/index`, `Hryvinskyi_MegaMenu::view`), under a Versions tab between
  Menus and Settings: the address names the menu as `menu/<id>`; without one the page opens for the first of the
  shop's menus, and a shop without menus is sent to the Menus page. Its island document carries the menu, the shop's
  menus, every version newest first (the draft, the published versions, the campaigns, each with its number, live-from,
  saved-at, saver, note and dates), the publish that waits for its time, the live version's id, what the draft and
  each campaign change (`changes` and `designChanges`, each naming its version), how many published versions are kept,
  the shop's time zone, the moment it was drawn and what the role may do.
- The endpoints of a menu's versions, all POST with the menu in the address as `id` and a JSON body; times are the
  shop's own on a half hour, `2026-11-27T09:30`: `versions/saveCampaign` (`{"version"?, "revision"?, "name", "tree",
  "startsAt"?, "endsAt"?}`, from the tree the editor shows), `versions/scheduleCampaign`, `versions/endNow`,
  `versions/unschedule`, `versions/runAgain`, `versions/deleteCampaign` and `versions/restoreDraft`. A refusal of the
  engine is 422 with its code (`campaign_not_live`, `not_regular`, `time_not_ahead`). Scheduling, ending and
  unscheduling a campaign take `Hryvinskyi_MegaMenu::publish`; saving or deleting a campaign that has dates before or
  after takes it as well as `Hryvinskyi_MegaMenu::menus`, and without it is 403 `{"refused": "publish_not_allowed"}`.
- `editor/publish` takes an optional `at` and then waits for that time; it answers `{"version", "pending"}`.
  `editor/publishCancel` (POST, `Hryvinskyi_MegaMenu::publish`) takes a waiting publish away. The editor page's `urls`
  carry `publishCancel`, `saveCampaign` and `scheduleCampaign`.
- The editor's Items tab is drawn as the design has it: segmented tabs with glyphs, a tree card with a head that counts
  the bar, a type glyph, a kind badge and up to eight marks on each row, and a foot that says what a grey row is. Adding
  to the bar is one press on a row of one pane, which also lists the shop's categories and pages before anything is
  typed; adding a block to a column has its own pane with what each kind is for.
  A group of subcategories opens under its row into one grey row for each category it brings, with its products and
  how many categories stand below it, and the head counts those categories as entries of the bar. Adding a part
  opens its settings.
- The editor opens a campaign as well as the draft: `editor/load` takes a `version` segment and answers `{"version",
  "tree", "design", "placement", "revision", "changes"}`; a campaign loads as the regular menu in effect (the draft
  for a menu never published) with its changes laid over it. A version of another menu, or a published one, is 404.
- The editor's document carries `version` (the version open, with its kind, name, dates and revision), `versions`
  (the draft, then each campaign not over yet by its start, then the undated ones), `changes` (the open version's
  tree and Design changes as data, each value as JSON text), `pending` (a publish waiting for its time), the live
  version's number, live-from and publisher in `live`, and each store view's `locale` and `isDefault`. Instants
  travel as `{"at", "date", "day", "time"}`, written in the admin's locale and the shop's time zone.
- The endpoints `editor/catalogue` (GET, `Hryvinskyi_MegaMenu::view`; the store view in the address as `storeId`),
  which answers the store view's categories, each marked `inBar` when an item of the draft's bar leads to it, and its
  CMS pages; and `editor/rightNow` (POST, `Hryvinskyi_MegaMenu::view`; in, `{"storeId", "source", "categoryId",
  "count"}` with a count of 1 to 24), which answers `{"products": [{"id", "name", "url", "imageUrl"}], "refusal"}`.
  Their addresses are in the editor page's `urls` as `catalogue` and `rightNow`, beside `versions`, the address of
  the menu's Versions page.
- A "View as" choice offers the CMS pages the draft links to in the store view, titled as that store view's
  catalogue titles them, beside those a rule names.
- The wording of the editor's version row (`editor.version.*`).
- The editor's header names the menu under the way back to the Menus page, beside a Versions link; its Save and
  Publish read Save and Schedule for a campaign. Under it, a row chooses the version on the screen (not while a change
  waits to be saved), says how it stands against what is live and what is live now, and chooses the one store view the
  whole screen is looked at in: the preview, the title typed in the form, the names and marks of the tree, and the
  pages a "View as" choice can open all follow it. A store view of another language than the default one types its
  own titles and marks a part with none ("No title in …"); one of the same language types the shared title. The
  screen stands as a skeleton of its two columns while the version is read, offers to send a failed save again, and
  says the draft is saved after a save the person asked for. A tabs item lists its one row of tabs that follow the
  catalogue. The editor page's document carries each store view's `code`, and `pages` for each store view the menu
  serves (`[{"storeId", "pages"}]`).
- The endpoint `editor/previewDraft` (`Hryvinskyi_MegaMenu::menus`): the draft on the screen, read as a save reads it
  (`Model\Editor\DraftContentReader`, now shared with the save), kept for the preview without saving it and
  answered `{"token"}`; a tree or a Design a save refuses is 422 with its path, a body over 512 KB is 413
  `{"refused": "too_large"}`. Its address is in the editor page's `urls` as `previewDraft`.
- The endpoints `editor/checks` and `editor/barParts` (`Hryvinskyi_MegaMenu::view`), which read the draft the preview
  kept by the token in the address (`draft`). `editor/checks` runs every check over it and answers `{"findings":
  [{"code", "tone", "partId", "storeId", "facts"}]}`; `editor/barParts` answers, for each store view it serves
  and each customer group, the tops left out of the bar today and why: `{"stores": [{"storeId", "groups":
  [{"group", "leftOut": [{"part", "reason"}]}]}]}`. A token under which nothing of the menu is kept any more is
  410 `{"refused": "expired_draft"}`. Their addresses are in the editor page's `urls` as `checks` and `barParts`.
- The page **Menus** under **Content** > **Elements** > **Mega Menu**: the list of menus with their state, place,
  bar and schedule line, the store views' headers, what is coming up, and the drawers **New menu** and **Import**,
  with duplicate, rename, delete and export for each menu and **Export all**.
- The section **Mega Menu** under **Stores** > **Settings** > **Configuration** > **Hryvinskyi Extensions**, with the
  groups General, Categories and Links, Loading, Versions, Developer and Checks (**Check Addresses Outside the
  Shop**, which switches the nightly check of the addresses off), a check of **Hover Opens After**, and four
  read-only rows (**Theme**, **Breakpoints**, **Page Cache**, **Schedule**).
- A reminder on the configuration page while the module is switched off in the scope shown.
- Endpoints for the page under the route `hryvinskyi_mega_menu`: `menus/index`, `content`, `create`, `rename`,
  `duplicate`, `delete`, `export`, `importPreview` and `importCommit`, each kept to `Hryvinskyi_MegaMenu::view` or
  `Hryvinskyi_MegaMenu::menus`; the section to `Hryvinskyi_MegaMenu::config`.
- The editor's document carries the draft's Design and placement, what is live now, the media browser's address
  for a role that may use it, each kind's own design fields and when each field shows, every store view with its
  theme family, the menu holding its header and its today, every theme family with its breakpoints and colours, the
  accent swatches (`di.xml` data of `Model\Editor\EditorDocument`), the customer groups and the pages a "View as"
  choice can be.
- The editor's save carries the tree, the Design and the placement as one draft; a Design or a placement the engine
  refuses answers 422 `invalid_design` or `invalid_placement` with the path of the value, and the save answers the
  headers a publish would now take.
- Endpoints `editor/ruleVocabulary` (the expression builder's configuration for display rules, with the values of
  each fact from the pool `values` of `Model\Editor\Rule\RuleBuilderConfig`), `editor/whoSees` (each customer group's
  answer for each stretch of days, on one page) and `editor/previewAddress` (the address of the draft rendered as one
  visit), each kept to `Hryvinskyi_MegaMenu::view`; a rule that does not read answers 422 `invalid_rule`.
- The module now requires `hryvinskyi/magento2-ui-form-elements`, `magento/module-customer` and `magento/module-cms`.
- The editor's column has three tabs: Items (the tree or the picked part's settings), Design (the menu's own Design,
  or the picked part's) and Placement. A part picked on Design keeps the tab; one picked on Placement opens its
  settings on Items. The line under the preview says what a click in it does on the open tab.
- The Design of the menu is edited on its tab — where the bar starts for each theme family the menu's store views
  use, alignment, letters, the accent with its contrast on the theme's bar, opening, phones and when a panel's
  pictures load — and saved with the draft, every key of the stored Design kept.
- Placement is edited on its tab: the header or by hand (with the widget that names the menu by its code), and one
  switch per store view; a store view whose header another menu holds is off and cannot be switched on while the
  place is the header.
- The editor's load answers the draft's Design and placement beside its tree, so a draft read again shows what it
  holds; the publish drawer names the menu and the store views it goes live in, says when the Design or the
  placement changes with it, and lists the headers the last accepted save named.
- The editor's document carries each family's bar type (`families[].barType`), with the address of its font file as
  the family's first store view serves it, made under that store view's storefront design.
- `Model\Editor\BarParts`: for a draft written for a store view, the tops each customer group's bar leaves out
  today, as the storefront itself answers it, each with its reason, `rule` or `nothing_to_show`.
- The editor's document carries what the draft links to in each store view the menu serves (`linked`): the tree, the
  inspector, the breadcrumbs, the rule drawer and the design pane name an untitled item, link or category group by it,
  in the store view on the screen and then the menu's other store views. The endpoint `editor/picture` answers a
  picture's size and weight; a banner's picture is chosen in the media gallery, with its name, size and weight and the
  size the banner shows it at.
- A new block leads to the category of the item it stands under; a new banner is added once its picture is chosen. A
  draft the engine refuses names the part by its name and the field by its label, never by the path into the document.

### Removed
- The preview's own store view choice and the store view choice and code field of a title in the editor's form.
