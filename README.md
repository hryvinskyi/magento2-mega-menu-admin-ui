# Mega menu admin pages for Magento

The Admin module provides **Overview**, **Menus**, the editor, **Versions**, **Suggestions**, **Clicks** and the **Mega Menu** configuration section. Its pages use `hryvinskyi/magento2-admin-ui` and call the menu services through `hryvinskyi/magento2-mega-menu-api`.

## What the admin sees

### Overview

**Content** > **Elements** > **Mega Menu** opens **Overview**. Choose a store view to see the current header, scheduled changes and menu status. A link to the editor carries the selected view. The header can still be showing an older copy when a rewrite is pending. Moving a draft to another store leaves the published header visible in the original view. Its pending suggestion count becomes zero in that view.

### Menus

Select **Menus** to open the grid.

- **The list.** Each row shows the name, identifier, placement, state, the items in the bar, what is live, what comes next and who changed the menu last. A menu is **Draft**, **Scheduled** (its first publication is still to come), **Live**, or **Not shown** (published, and no store view shows it; the row says why). A published version that has not reached the page yet is told in the row. The pill of checks counts what the editor's Checks find in the saved draft. Two things are added a moment after the list, from `menus/bars`: a bar that takes a second line, which the page measures in the browser, and what the checks of the written menu find, such as a panel that is too heavy. Narrow layouts stack the side panels underneath.
- **The side column.** **In the header of each store view** says which menu each store view's header shows, or **The theme’s own menu**. A disabled store view says **This store view is disabled**. **Coming up** lists what is scheduled for the menus visitors are or will be shown, or says **Nothing is scheduled.** **Move a menu between shops** holds **Export all**.
- **New menu** opens a drawer for the name, placement and starting point. Start from the catalogue, a copy, an empty bar or a draft proposed by AI Models when available. **Create and open** takes you to the editor. The menu's row says when a proposed draft is on its way, waits in **Suggestions**, or could not be made and can be asked for again. Publishing is a separate action.
- **A row's menu.** **Duplicate** (the copy is a draft, is named "‹name› (copy)", and is in no store view), **Rename** (the identifier stays as it is, so nothing that refers to it breaks), **Export** and **Delete**. Deleting a live menu first says which store views go back to the theme's own menu, and that its versions and its schedule go with it.
- **Import** (a drawer). Choose a file. The drawer says what the file holds and, for each link to a category or CMS page this shop does not have, offers **Leave the link out** or **Keep as an address**. A file that is not a menu export says `This is not a menu export.` and the button that runs the import is disabled. A role without `Hryvinskyi_MegaMenu::publish` imports campaigns without their dates, and the drawer names them first. The menu arrives as "‹name› (imported)", as a draft in no store view.
- **Export** downloads `<identifier>-<host>.json`, and **Export all** downloads `mega-menu-<host>.json`, where `<host>` is the host of the default store view's address.

Open the editor from a menu row to change placement and publish. **Versions** shows that menu's schedule and history.

### The editor

A row of the **Menus** list opens the editor of its menu (`hryvinskyi_mega_menu/editor/index`, the menu's id in the parameter `id`). The editor is reached from a row and has no entry of its own in the admin menu; it draws the **Menus** tab as the tab it belongs under.

- **Editing.** The store view selector controls titles, linked names and the preview. The editor uses kind descriptions for the tree and inspector, including rules, screen visibility and column widths. **Design** and **Placement** belong to the regular menu.
- **Saving.** The regular draft autosaves 1.2 seconds after an edit or on **Save draft**. A campaign uses **Save**. Keep the edited tree with the `baseKey` returned by the same `editor/load`. A stale base or revision stops the save.
- **Publication.** **Publish** applies the saved draft immediately or schedules a snapshot. Only a strictly future publication can be replaced or canceled. A version is live at its start even if the minute job still has to apply its placement. **Schedule** sets campaign dates in the shop's time zone.
- **The rules are the engine's.** The editor mirrors them to offer only the drops a kind accepts, and the engine checks again on save. A refused drop says why (for example *A banner does not stand in the bar.*).
- **Adding parts.** The editor offers categories, CMS pages, links and blocks. The selected part and the kind descriptions determine where a new part can go.
- **Category groups.** In a column the editor can replace a group with links. In a bar or dropdown it can expand the group into items. Carry the display rule, screen visibility and compatible settings to the new parts. Keep the category references, title overrides and badges. A bar retains the group for later additions.
- **Inspectors.** Tabs share columns and resolve the selected category for each tab. **More settings** holds opening width for items with a submenu and picture width and height for banners.
- **Preview.** Initial and reset addresses use **Guest**, **Home** and the store view's current date. Send `cancel` to each affected frame as soon as the edit changes. With change access, post a temporary copy at once, or as soon as the drawing in progress ends. A view-only campaign uses `previewToken` from `editor/load` as the `draft` query value. On expiry reload that campaign once and require the same ID, revision and `baseKey`. Never substitute a tokenless preview.
- **Checks.** The picture weight title says what its figures are of from `facts.per` (`panel`, `tab` or `page`), and its note leaves out a count of zero links. For an outside address, show the UTC check time and result only for the matching part and URL in the current draft.
- **Versions.** The day view resolves the menu at the start of the chosen shop day. **Compare** uses the regular version in effect. Validate each frame's origin and window and wait for its `ready` message before sending `open`.

### Suggestions and Clicks

**Suggestions** groups proposed changes by structure, wording and translations. Compare the current menu and the proposal, edit a title, approve a translation batch or reject a suggestion. A regrouping opens as an undated campaign. A review of an older draft must be refreshed before approval. Without a menu in the address the page opens the first menu and store view with something waiting, and the number beside the tab is what waits there. The store selector uses the active views of the selected draft. A changed store code or locale invalidates earlier wording proposals.

**Clicks** shows the last 7, 30 or 90 complete days, or today as it goes while no counted day is over yet. Everything on the page and in the CSV follows the days, the screen size, the menu and the store view set at the top. The figures are clicks, opened submenus with the share that ended in a click inside, the share on phones and the least used item of the bar. The chart sets each day against the same day of the period before and marks which version was live; its table says the same in numbers. The menu itself is drawn by the shop with the clicks on each of its links; pick an item there, in the list or in the ranking to open its submenu. The CSV has a line for each link and a column for each day. The total counts a navigation only once, including when both the destination and the top item show that click.

A day is each store view's own day. A report on several of them ends with the last day that is over in all, and says what was live in the time zone of the first. A store view that does not count is left out and named beside the filters. **Worth a look** takes its lines from the waiting suggestions that rest on the shop's numbers, and measures the bars before it says that one is short of room.

### Settings

**Stores** > **Settings** > **Configuration** > **Hryvinskyi Extensions** > **Mega Menu** holds **General**, **Categories and Links**, **Loading**, **Clicks**, **Versions**, **Suggestions** and **Developer**. See the engine's README for paths and defaults.

| Row | Where | Says |
|---|---|---|
| **Theme** | **General**, every scope | For each family of themes in the scope, which store views belong to it and which script opens the menu there. With no family registered it says so in one sentence. |
| **Breakpoints** | **General**, every scope | The breakpoints by name, with the width each has in the theme of these store views, and where the bar starts. A theme states its own widths in its `etc/view.xml`. |
| **Page Cache** | **Loading**, default scope | Which page cache is in use (off, built-in, Varnish, or one the module does not know) and what a publish has to rebuild. |
| **Schedule** | **Versions**, default scope | When cron last ran, and what switches next. |
| **AI Models** | **Suggestions**, default scope | The model, what Mega Menu may spend a month and what is spent, and how many calls have no known price. It says when the budget is spent or suggestions are off. The dot is grey until a model is set up. |

When **Enabled** is **No** in the scope shown, the page opens with `Mega Menu is switched off. Every store view shows its theme’s own menu; the menus, their versions and their schedules are kept.` (with "of this website" at a website's scope). **Start At** and **Hover Opens After** are checked before the page is sent, and once more when it is saved. The browser puts the sentence under the field (`Enter a time such as 03:10 or 23:30.`, `Enter a whole number of milliseconds from 0 to 1000.`) and says over the page how many fields need a correction. A value that only the server refuses is not saved either, and the message starts with the field's label.

## Permissions

The permissions are declared by `hryvinskyi/magento2-mega-menu` and checked here. Give a role the ones it needs under **System** > **Permissions** > **User Roles** > **Role Resources**.

| Resource id | Title | Opens |
|---|---|---|
| `Hryvinskyi_MegaMenu::view` | **See the module** (**Content** > **Elements**) | Read the six pages, previews and comparisons. |
| `Hryvinskyi_MegaMenu::suggestions` | **Answer suggestions** | Request or reject proposals. Accepting also requires **Change menus**. |
| `Hryvinskyi_MegaMenu::menus` | **Change menus** | Manage menus and imports or exports, retain edits for preview, convert groups, save drafts, copy campaigns and save or delete undated campaigns. |
| `Hryvinskyi_MegaMenu::publish` | **Publish and schedule** | Publish, cancel a future publication, restore a regular version as the draft, schedule, unschedule or end a campaign. Saving or deleting a dated campaign requires both change and publish permissions. |
| `Hryvinskyi_MegaMenu::config` | **Change the settings** (**Stores** > **Settings** > **Configuration**) | The section **Mega Menu**, and the tab **Settings** of the page. |

## Requirements

- Magento Open Source or Adobe Commerce 2.4.x. The family is built and tested on 2.4.9.
- PHP 8.1 to 8.5.
- `hryvinskyi/magento2-mega-menu` and `hryvinskyi/magento2-mega-menu-api`, each `^1.0`, `hryvinskyi/magento2-icons` `^1.0`, `hryvinskyi/magento2-ui-form-elements` `^1.0`, `hryvinskyi/magento2-storefront-preview` and `hryvinskyi/magento2-storefront-preview-admin-ui`, each `^1.0`, `hryvinskyi/magento2-clock` `^1.0`, `hryvinskyi/magento2-admin-ui` `^1.6`, `hryvinskyi/magento2-admin-setup-wizard` `^1.0` and `hryvinskyi/magento2-base` `^3.1` (the tab **Hryvinskyi Extensions** of the configuration).
- The platform's Backend, CMS, Config, Customer, Page Cache, Store and User modules. The rule builder also requires `Magento_Ui` and `Magento_Rule`.
- For a fresh Composer installation, the package repository must offer compatible releases of AdminUi and Icons. The working versions are 1.6.0 and 1.0.0 respectively.

## Installation

Run from the Magento root. `hryvinskyi/magento2-mega-menu-pack` installs this package with the rest of the mega menu.

```bash
composer require hryvinskyi/magento2-mega-menu-admin-ui
bin/magento module:enable Hryvinskyi_Base Hryvinskyi_Icons Hryvinskyi_AdminUi Hryvinskyi_UiFormElements Hryvinskyi_AdminSetupWizard Hryvinskyi_Clock Hryvinskyi_ExpressionTree Hryvinskyi_CategoryAvailability Hryvinskyi_MegaMenuApi Hryvinskyi_MegaMenu Hryvinskyi_MegaMenuAdminUi
bin/magento setup:upgrade
bin/magento setup:di:compile  # production mode only
bin/magento setup:static-content:deploy -f  # production mode only
bin/magento cache:flush
```

Verify: sign in to the admin as a user whose role holds **See the module**. **Content** > **Elements** lists **Mega Menu**, and the page opens.

## Configuration

The package declares the settings of the engine (`etc/adminhtml/system.xml`, section `hryvinskyi_mega_menu`); their paths, scopes and defaults are in the engine's README. A setting saved here cleans the cached pages of its scope and has the menus written again; a setting saved with `bin/magento config:set` does neither, so flush the page cache after it.

## Endpoints

Use the keyed Admin addresses supplied by each page and the form key for JSON POST requests. Each action checks its role resource. Campaign writes also check whether the campaign has dates or the request adds them.

| Route | Method | Resource | Body or query | Answers |
|---|---|---|---|---|
| `hryvinskyi_mega_menu/overview/index` | GET | `::view` | | Header assignments, schedules, summary and storefront previews |
| `hryvinskyi_mega_menu/clicks/index` | GET | `::view` | | Clicks per day on each link, openings per day, the version live on each day, a preview of the live menu, its bars and the suggestions from the shop's numbers |
| `hryvinskyi_mega_menu/suggestions/index` | GET | `::view` | | Review page |
| `hryvinskyi_mega_menu/suggestions/review` | POST | `::view` | Menu and store view | Read current proposals and progress |
| `hryvinskyi_mega_menu/suggestions/bars` | POST | `::view` | Menu | `{bars, fonts}`: the bars of the menu's saved draft, as `menus/bars` describes them. The page asks for them only when a suggestion moves an item of the bar or shortens a title |
| `hryvinskyi_mega_menu/suggestions/preview` | POST | `::view` | Current proposal | Compare the existing and proposed menu |
| `hryvinskyi_mega_menu/suggestions/refresh` | POST | `::suggestions` | Menu and store view | Queue a review |
| `hryvinskyi_mega_menu/suggestions/reject` | POST | `::suggestions` | Current proposal | Save a decision |
| `hryvinskyi_mega_menu/suggestions/accept` | POST | `::suggestions` and `::menus` | Proposal or batch with edits | Apply to a draft or create an undated campaign |
| `hryvinskyi_mega_menu/menus/index` | GET | `::view` | | The page. |
| `hryvinskyi_mega_menu/menus/content` | GET | `::view` | | The page's document: the menus, the store views' headers, what is coming up, the seeds and what the admin may do. |
| `hryvinskyi_mega_menu/menus/bars` | GET | `::view` | | `{menus: [{id, bars, warnings}], fonts}`: the bars of each saved draft, described for the browser to measure, one for each store view and each different bar a customer group is given, and how many things the checks of the written menu find (`warnings`). It writes every draft whole, so the page asks for it after the list is drawn. |
| `hryvinskyi_mega_menu/menus/create` | POST | `::menus` | `{name, place, stores, seed, copyOf}` | `{document, id}` |
| `hryvinskyi_mega_menu/menus/rename` | POST | `::menus` | `{id, name}` | `{document}` |
| `hryvinskyi_mega_menu/menus/duplicate` | POST | `::menus` | `{id}` | `{document, id}` |
| `hryvinskyi_mega_menu/menus/delete` | POST | `::menus` | `{id}` | `{document, stores}` (the store views that went back to the theme's menu) |
| `hryvinskyi_mega_menu/menus/export` | GET | `::menus` | `?id=<id>` or `?all=1` | The file, as an attachment. |
| `hryvinskyi_mega_menu/menus/importPreview` | POST | `::menus` | `{file}` | `{menus, missing, shop, exported}`; writes nothing. Each menu carries `undated`, the campaigns that lose the dates the file gives them because the role may not publish. |
| `hryvinskyi_mega_menu/menus/importCommit` | POST | `::menus` | `{file, choices}` | `{document, menus, links}` |

**The editor's endpoints.** Each names its menu in the parameter `id`.

| Route | Method | Resource | Body | Answers |
|---|---|---|---|---|
| `hryvinskyi_mega_menu/editor/index` | GET | `::view` | Optional `version` for this menu's draft or an undated, future or running campaign | Editor page with version choices, permissions, descriptions and preview data |
| `hryvinskyi_mega_menu/editor/load` | GET | `::view` | Optional `version` for this menu's draft or any of its campaigns, including ended ones | Version, tree, Design, placement, revision, linked names, comparison base, `baseKey`, nullable `previewToken` and changes |
| `hryvinskyi_mega_menu/editor/save` | POST | `::menus` | `{tree, design, placement, revision}` | `{revision, headers}` |
| `hryvinskyi_mega_menu/editor/previewDraft` | POST | `::menus` | `{tree, design, placement}` and optional `replacing` | `{token}` |
| `hryvinskyi_mega_menu/editor/previewAddress` | POST | `::view` | `{storeId, groupId, day, page}` | `{address}` |
| `hryvinskyi_mega_menu/editor/checks`, `barParts` | GET | `::view` | `draft` token | Findings or bar exclusions by store view and group |
| `hryvinskyi_mega_menu/editor/catalogue`, `filterValues` | GET | `::view` | `storeId`, plus `categoryId` and `attribute` for filters | Category rows include `tabEligible` for tabs and `included` for automatic groups. `products` is the displayed count. The filter request returns values with counts. |
| `hryvinskyi_mega_menu/editor/ruleVocabulary` | GET | `::view` | | Builder configuration |
| `hryvinskyi_mega_menu/editor/whoSees` | POST | `::view` | `{rule, storeId, page}` | Date intervals and visibility by group |
| `hryvinskyi_mega_menu/editor/picture` | POST | `::view` | `{path}` | Picture dimensions and bytes, or null |
| `hryvinskyi_mega_menu/editor/rightNow` | POST | `::view` | `{storeId, source, categoryId, count}` | Products and refusal |
| `hryvinskyi_mega_menu/editor/publish`, `publishCancel` | POST | `::publish` | Optional `at` for publication | Version number and the moment it went live on publish, pending status on both |
| `hryvinskyi_mega_menu/editor/search` | POST | `::view` | `{words, storeId, page}` | `{matches: [{kind, label, reference, name, path}], more}`, 20 a page |
| `hryvinskyi_mega_menu/editor/group` | POST | `::view` | `{partId, storeId}` | `{entries: [{category, title, own, badge, leftOut}]}` |
| `hryvinskyi_mega_menu/editor/groupLinks` | POST | `::menus` | `{partId, storeId}` | `{part: {k, values, kids}}`; nothing is stored |

The `hryvinskyi_mega_menu/versions/index` page takes `menu` and requires `::view`. Its actions use the menu's `id` in the URL. Under `hryvinskyi_mega_menu/versions/`, POST `day` and `compare` require `::view`. POST `saveCampaign`, `deleteCampaign` and `runAgain` require `::menus`. POST `scheduleCampaign`, `endNow`, `unschedule` and `restoreDraft` require `::publish`. The suite's Developer Guide lists the bodies and results.

For `versions/saveCampaign`, send `{name, tree, baseKey}` with the printed tree. On replacement add `version` and `revision`. To keep the exact dates or lack of dates send `preserveSchedule: true` without either date key. This requires an existing campaign. Otherwise send both `startsAt` and `endsAt` to set dates. Omitting both or sending both as null without preservation makes the campaign undated. A missing key, missing replacement revision or invalid preservation request gives 400. Dates before or after a save require publish permission.

A stale campaign base or revision gives 409 `stale_draft`. An expired preview copy gives 410 `expired_draft` and a preview body over 512 KiB gives 413 `too_large`. A rejected tree, Design, placement or rule gives 422 with a path. A dated campaign save or deletion without publish permission gives 403 `publish_not_allowed`.

For writes on the Menus page, an engine refusal returns 422 `{refused: "<reason>", identifier}` (`name_missing`, `name_too_long`, `identifier_taken`, `no_store_view`, `unknown_store_view`, `unknown_place`, `unknown_seed`, `unknown_source`), a bad body is 400 `{error: "<member>"}`, an unknown menu is 404 `{error: "unknown_menu"}`, and anything else is 500 `{error: "error"}` and is logged. An import refused as not a menu export is 422 `{refused: "not_export", firstMember}`, and one with a fault in the file is 422 `{refused: "invalid", reason, path}`, where `reason` is a sentence in the admin's language. The file travels as text inside the JSON body. A body over three times the engine's limit (`MenuImportInterface::MAX_BYTES`, 2 MiB) is refused before it is decoded, and the page refuses a larger file before it reads it. The actor recorded on a change is the signed-in admin's user name, never a value from the request.

## Registrations

| Where | What |
|---|---|
| Admin route | The `hryvinskyi_mega_menu` front name serves the actions listed above. |
| Admin menu | `Hryvinskyi_MegaMenuAdminUi::mega_menu` under **Content** > **Elements**, resource `Hryvinskyi_MegaMenu::view`. |
| Layout | The index handles for `overview`, `menus`, `editor`, `versions`, `suggestions` and `clicks` use the shared `hryvinskyi_mega_menu_page` layout. The configuration page holds the switched-off reminder. |
| Configuration | `system.xml` section `hryvinskyi_mega_menu` in the `hryvinskyi` tab. Five read-only fields report theme, breakpoints, page cache, schedule and AI Models status. |
| Pool `Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer` | The `refusals` argument maps menu, editor and version exceptions to HTTP responses. |

The Admin wiring in `etc/adminhtml/di.xml` includes glyph names for `Hryvinskyi\Icons\Model\PageGlyphs`. The `frontend/admin-pages` workspace builds `overview.js`, `menus.js`, `editor.js`, `versions.js`, `suggestions.js` and `clicks.js` under `view/adminhtml/web/js/admin-pages/`. The editor and **Versions** share comparison and scheduling code. The stage of the preview, its frames, their messages and the sending of drafts come from the browser sources of `hryvinskyi/magento2-storefront-preview-admin-ui` and `hryvinskyi/magento2-storefront-preview`; the build puts them into the scripts. The scripts of the settings page, `view/adminhtml/web/js/settings/`, are loaded as they are written; the workspace checks their types and tests their rules. Static content deployment publishes the scripts and the `admin-pages.css` and `settings.css` stylesheets.

## Limits

- **Wait for the draft save to finish before leaving.** A campaign requires an explicit save. The editor cannot merge concurrent edits.
- **A live menu's unpublished draft is not exported**, and a banner's picture is named by its path and does not travel in the file.

## Versioning

The package follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html). What changed in each version is in [CHANGELOG.md](CHANGELOG.md).

## Tests

Run from the Magento root.

- Unit: `vendor/bin/phpunit -c app/code/Hryvinskyi/MegaMenuAdminUi/phpunit.xml.dist`.
- Page script (Node 22.15 or later): in `app/code/Hryvinskyi/MegaMenuAdminUi/frontend/admin-pages`, `npm ci`, then `npm test` and `npm run check` (the type check), and `npm run build` then `npm run verify-build` after a change to a source.
- Integration: the platform's harness in `dev/tests/integration`, one run at a time against its own database. `cd dev/tests/integration && php -d memory_limit=4G ../../../vendor/bin/phpunit -c phpunit.xml ../../../app/code/Hryvinskyi/MegaMenuAdminUi/Test/Integration`.
- Static analysis: `vendor/bin/phpstan analyse -c app/code/Hryvinskyi/MegaMenuAdminUi/phpstan.neon.dist` and `vendor/bin/phpcs --standard=app/code/Hryvinskyi/MegaMenuAdminUi/phpcs.xml.dist app/code/Hryvinskyi/MegaMenuAdminUi`. The package's `phpstan.neon.dist` already sets level 10, which needs PHPStan 2.x: PHPStan 1.x has no level 10 and stops with `Level config file … config.level10.neon was not found`.

## Translations

The wording ships in `en_US` and 25 more locales: the official languages of the European Union, Norwegian Bokmål and Ukrainian. Every dictionary covers every phrase. The translations are machine-made and no native speaker has read them. Override a phrase in a theme or a language pack.
