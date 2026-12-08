# Mega menu admin pages for Magento

The admin half of the mega menu: the **Menus** page, where menus are created, copied, renamed, deleted, exported and imported, the **editor** that changes the draft of one menu beside a preview of the storefront drawing it, and the **Mega Menu** section of the configuration, with its settings and four read-only rows that say what the shop's themes, breakpoints, page cache and cron are doing. The pages are built on the admin UI kit (`hryvinskyi/magento2-admin-ui`) and call only the contracts of `hryvinskyi/magento2-mega-menu-api`. The module knows no storefront module, no catalogue and no CMS: the preview address, the search and a category group's list all come through contracts.

## What the admin sees

### Menus

**Content** > **Elements** > **Mega Menu** opens the page **Menus**, under the tabs **Menus** and **Settings**. **Settings** opens the section in the configuration.

- **The list.** One row for each menu: its name and identifier, **Live** or **Draft**, `N changes not published` where the draft differs from what is live, where it is placed (**Header** with its store views and their theme, or **Placed by a widget**), its bar (the titles of the bar joined by " · "), and one line saying what is live, what comes next and who changed it last and when. A row's bar is read from the written menu of the first store view the menu serves where a live menu has one there, and from the menu's draft otherwise; opening the list writes no menu and throws no cached page away, and it costs only the bar — none of the categories, products, best sellers or filter values the panels under it would ask the shop for. A list with no menu says **No menu yet** and offers **Start from the catalogue**; a list that is loading is a skeleton; a list that could not be loaded says **The menus could not be loaded**.
- **The side column.** **In the header of each store view** says which menu each store view's header shows, or **The theme’s own menu**. **Coming up** lists what is scheduled, or says **Nothing is scheduled.** **Move a menu between shops** holds **Export all**.
- **New menu** (a drawer). A name, where the menu goes (**The header** with the store views ticked, or **Where I put it**), and what it starts from: the catalogue, a copy of a menu, or nothing. A store view whose header shows another menu says `Shows “‹menu›” now. Publishing this menu takes its place here.` The menu is created as a draft, and the button reads **Create and open**: the editor of the new menu opens at once. A row, or its name, opens the menu in the editor in the same way.
- **A row's menu.** **Duplicate** (the copy is a draft, is named "‹name› (copy)", and is in no store view), **Rename** (the identifier stays as it is, so nothing that refers to it breaks), **Export** and **Delete**. Deleting a live menu first says which store views go back to the theme's own menu, and that its versions and its schedule go with it.
- **Import** (a drawer). Choose a file. The drawer says what the file holds and, for each link to a category or CMS page this shop does not have, offers **Leave the link out** or **Keep as an address**. A file that is not a menu export says `This is not a menu export.` and the button that runs the import is disabled. The menu arrives as "‹name› (imported)", as a draft in no store view.
- **Export** downloads `<identifier>-<host>.json`, and **Export all** downloads `mega-menu-<host>.json`, where `<host>` is the host of the default store view's address.

The page has no versions page, no placement screen and no publish button. A menu is published and placed with `bin/magento hryvinskyi:mega-menu:publish` and `hryvinskyi:mega-menu:place`; the engine's README describes both.

### The editor

A row of the **Menus** list opens the editor of its menu (`hryvinskyi_mega_menu/editor/index`, the menu's id in the parameter `id`). The editor is reached from a row and has no entry of its own in the admin menu; it draws the **Menus** tab as the tab it belongs under.

- **Three regions.** **The menu** is the menu's tree: a row for each part, indented under the part that holds it, with the part's title or the name of its kind, a badge of the kind, and a grip to drag it. The tree is one stop of the Tab key; the arrow keys walk its rows, Space picks a part up, and the arrow keys then choose a place. **The selected part** is the form of the chosen part, drawn from what its kind describes (the controls are the eight types of field the engine publishes that the editor can change: text, flag, number, choice, titles for each store view, reference, record and a list of records), with, under it, the columns of a panel or the blocks of a column, and for a category group the list of its subcategories. **Preview** frames the storefront's own render of the saved draft for the store view picked above it.
- **It saves by itself.** About a second after the last change, the draft is saved against the revision the editor read; a burst of changes is one save. The line above the regions says *Saving…*, *Saved at ‹time›.*, *Not saved: the menu is not complete at ‹place›. It saves again as soon as you mend that part.*, *The menu could not be saved.*, or, when another admin saved the draft meanwhile, *Someone else has saved this menu …* with **Read the menu again**, after which saving stops until the menu is read again. Saving a draft changes nothing a visitor sees.
- **It keeps what it does not edit.** The editor edits the tree the engine prints and prints it back, so a display rule, the screens a part is hidden on, a column's width for each screen and the fields of a kind it has no description for go back as they were. These are shown as unchangeable.
- **The rules are the engine's.** The editor mirrors them to offer only the drops a kind accepts, and the engine checks again on save. A refused drop says why (for example *A banner does not stand in the bar.*).
- **Adding.** **Add to the menu** is a drawer that searches the categories and pages of the store view the screen is looking at, offers each result the ways the kinds accept it (an item, a group of subcategories, a link), and adds an address of the person's own or a title that only opens its submenu. A new part lands inside the chosen part when the kinds allow it there, and at the end of the bar otherwise.
- **Columns and blocks.** A panel and tabs list their columns and a column its blocks, each added from the kinds that may stand there. A column or a block can be moved to the end of another column and removed. An item of the bar, an entry of a dropdown and a link cannot be removed.
- **A category group** lists every subcategory it considers for the store view the screen is looking at, with the rule that leaves each out. A subcategory can be left out by hand and put back, and the group can be turned into links of its own when it stands in a column: a question names the store view and what is lost, and the links keep references to the categories, not one store view's names.
- **Preview.** The frame is drawn from a signed address the page's document carries for each store view the menu serves, written through `PreviewAddressInterface`, which the storefront package implements. It redraws about a second after a save and says, above the frame, that it is a moment behind, or frozen at the last saved draft and why. A click in the frame chooses the part in the tree, and a small eye marks the part whose submenu the frame is showing. The editor believes a message from the frame only when it comes from the origin of the frame's own address, from that frame's window, and in the shape the render posts.
- **A role with only `::view`** sees the menu and the preview, and is told *You may see this menu but not change it. Nothing on this screen is saved.* Nothing that changes the menu is drawn, and every endpoint that changes it checks `::menus` again.

### Settings

**Stores** > **Settings** > **Configuration** > **Hryvinskyi Extensions** > **Mega Menu** holds five groups: **General**, **Categories and Links**, **Loading**, **Versions** and **Developer**. The engine's README has the table of fields, with their paths, scopes and defaults. Four fields are read-only rows, not settings. Nothing is saved from them and they show no scope label:

| Row | Where | Says |
|---|---|---|
| **Theme** | **General**, every scope | For each family of themes in the scope, which store views belong to it and which script opens the menu there. With no family registered it says so in one sentence. |
| **Breakpoints** | **General**, every scope | The breakpoints of the family by name and width, and where its bar starts. |
| **Page Cache** | **Loading**, default scope | Which page cache is in use (off, built-in, Varnish, or one the module does not know) and what a publish has to rebuild. |
| **Schedule** | **Versions**, default scope | When cron last ran, and what switches next. |

When **Enabled** is **No** in the scope shown, the page opens with `Mega Menu is switched off. Every store view shows its theme’s own menu; the menus, their versions and their schedules are kept.` (with "of this website" at a website's scope). **Hover Opens After** is checked when it is saved: a value that is not a whole number of milliseconds from 0 to 1000 is not saved, and the field says `Enter a whole number of milliseconds from 0 to 1000.`

## Permissions

The permissions are declared by `hryvinskyi/magento2-mega-menu` and checked here. Give a role the ones it needs under **System** > **Permissions** > **User Roles** > **Role Resources**.

| Resource id | Title | Opens |
|---|---|---|
| `Hryvinskyi_MegaMenu::view` | **See the module** (**Content** > **Elements**) | The menu entry, the page **Menus** with its list, and the editor of a menu, read-only. |
| `Hryvinskyi_MegaMenu::menus` | **Change menus** | New menu, Duplicate, Rename, Delete, Export, Export all and Import, and in the editor the save of the draft and the conversion of a category group. A role without it sees the list with none of these and the editor with nothing to change, and the server refuses a call that creates, renames, copies, deletes, exports, imports, saves or converts. |
| `Hryvinskyi_MegaMenu::publish` | **Publish and schedule** | Nothing in this release: no page here publishes or schedules. |
| `Hryvinskyi_MegaMenu::config` | **Change the settings** (**Stores** > **Settings** > **Configuration**) | The section **Mega Menu**, and the tab **Settings** of the page. |

## Requirements

- Magento Open Source or Adobe Commerce 2.4.x. The family is built and tested on 2.4.9.
- PHP 8.1 to 8.5.
- `hryvinskyi/magento2-mega-menu` and `hryvinskyi/magento2-mega-menu-api`, each `^1.0`, `hryvinskyi/magento2-clock` `^1.0`, `hryvinskyi/magento2-admin-ui` `^1.0`, `hryvinskyi/magento2-admin-setup-wizard` `^1.0` and `hryvinskyi/magento2-base` `^3.1` (the tab **Hryvinskyi Extensions** of the configuration).
- The platform's Backend, Config, Page Cache, Store and User modules.

## Installation

Run from the Magento root. `hryvinskyi/magento2-mega-menu-pack` installs this package with the rest of the mega menu.

```bash
composer require hryvinskyi/magento2-mega-menu-admin-ui
bin/magento module:enable Hryvinskyi_Base Hryvinskyi_AdminUi Hryvinskyi_AdminSetupWizard Hryvinskyi_Clock Hryvinskyi_ExpressionTree Hryvinskyi_CategoryAvailability Hryvinskyi_MegaMenuApi Hryvinskyi_MegaMenu Hryvinskyi_MegaMenuAdminUi
bin/magento setup:upgrade
bin/magento setup:di:compile  # production mode only
bin/magento setup:static-content:deploy -f  # production mode only
bin/magento cache:flush
```

Verify: sign in to the admin as a user whose role holds **See the module**. **Content** > **Elements** lists **Mega Menu**, and the page opens.

## Configuration

The package declares the settings of the engine (`etc/adminhtml/system.xml`, section `hryvinskyi_mega_menu`); their paths, scopes and defaults are in the engine's README. A setting saved here cleans the cached pages of its scope and has the menus written again; a setting saved with `bin/magento config:set` does neither, so flush the page cache after it.

## Endpoints

The page's script calls these admin addresses, which the page's document gives it with the admin's secret key. Each checks the resource shown. A missing permission is the admin's own 403 page, not JSON.

| Route | Method | Resource | Body or query | Answers |
|---|---|---|---|---|
| `hryvinskyi_mega_menu/menus/index` | GET | `::view` | | The page. |
| `hryvinskyi_mega_menu/menus/content` | GET | `::view` | | The page's document: the menus, the store views' headers, what is coming up, the seeds and what the admin may do. |
| `hryvinskyi_mega_menu/menus/create` | POST | `::menus` | `{name, place, stores, seed, copyOf}` | `{document, id}` |
| `hryvinskyi_mega_menu/menus/rename` | POST | `::menus` | `{id, name}` | `{document}` |
| `hryvinskyi_mega_menu/menus/duplicate` | POST | `::menus` | `{id}` | `{document, id}` |
| `hryvinskyi_mega_menu/menus/delete` | POST | `::menus` | `{id}` | `{document, stores}` (the store views that went back to the theme's menu) |
| `hryvinskyi_mega_menu/menus/export` | GET | `::menus` | `?id=<id>` or `?all=1` | The file, as an attachment. |
| `hryvinskyi_mega_menu/menus/importPreview` | POST | `::menus` | `{file}` | `{menus, missing, shop, exported}`; writes nothing. |
| `hryvinskyi_mega_menu/menus/importCommit` | POST | `::menus` | `{file, choices}` | `{document, menus, links}` |

**The editor's endpoints.** Each names its menu in the parameter `id`.

| Route | Method | Resource | Body | Answers |
|---|---|---|---|---|
| `hryvinskyi_mega_menu/editor/index` | GET | `::view` | | The editor's page, with its document: the menu, its draft's revision, whether the admin may change it, the descriptions of every kind, shape of submenu and kind of reference, and one signed preview address for each store view the menu serves. A menu the shop does not have is the admin's not-found page. |
| `hryvinskyi_mega_menu/editor/load` | GET | `::view` | | `{tree, revision}` |
| `hryvinskyi_mega_menu/editor/save` | POST | `::menus` | `{tree, revision}` | `{revision}` |
| `hryvinskyi_mega_menu/editor/search` | POST | `::view` | `{words, storeId, page}` | `{matches: [{kind, label, reference, name, path}], more}`, 20 a page |
| `hryvinskyi_mega_menu/editor/group` | POST | `::view` | `{partId, storeId}` | `{entries: [{category, title, own, badge, leftOut}]}` |
| `hryvinskyi_mega_menu/editor/groupLinks` | POST | `::menus` | `{partId, storeId}` | `{part: {k, values, kids}}`; nothing is stored |

A save is refused two ways with a status of its own, because the page saves by itself: a tree the engine will not read is 422 `{refused: "invalid_tree", path}`, `path` being the place of the fault, and a draft someone else has saved is 409 `{refused: "stale_draft"}`. Nothing is stored in either case. The other answers are the ones below.

A write fails one way: an engine's refusal is 422 `{refused: "<reason>", identifier}` (`name_missing`, `name_too_long`, `identifier_taken`, `no_store_view`, `unknown_store_view`, `unknown_place`, `unknown_seed`, `unknown_source`), a bad body is 400 `{error: "<member>"}`, an unknown menu is 404 `{error: "unknown_menu"}`, and anything else is 500 `{error: "error"}` and is logged. An import refused as not a menu export is 422 `{refused: "not_export", firstMember}`, and one with a fault in the file is 422 `{refused: "invalid", path}`. The file travels as text inside the JSON body. A body over three times the engine's limit (`MenuImportInterface::MAX_BYTES`, 2 MiB) is refused before it is decoded, and the page refuses a larger file before it reads it. The actor recorded on a change is the signed-in admin's user name, never a value from the request.

## Registrations

| Where | What |
|---|---|
| Admin route | frontName `hryvinskyi_mega_menu`: `menus/index`, `content`, `create`, `rename`, `duplicate`, `delete`, `export`, `importPreview`, `importCommit`, and `editor/index`, `load`, `save`, `search`, `group`, `groupLinks`. |
| Admin menu | `Hryvinskyi_MegaMenuAdminUi::mega_menu` under **Content** > **Elements**, resource `Hryvinskyi_MegaMenu::view`. |
| Layout | `hryvinskyi_mega_menu_menus_index`, `hryvinskyi_mega_menu_editor_index` and the shared handle `hryvinskyi_mega_menu_page`; the container `page.messages` of `adminhtml_system_config_edit` holds the switched-off reminder. |
| Configuration | `system.xml` section `hryvinskyi_mega_menu` in the tab `hryvinskyi` (**Hryvinskyi Extensions**), with the virtual types `HryvinskyiMegaMenuThemeStatusField`, `HryvinskyiMegaMenuBreakpointsStatusField`, `HryvinskyiMegaMenuPageCacheStatusField` and `HryvinskyiMegaMenuScheduleStatusField` as the frontend models of the four read-only rows. |
| Pool `Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer` | Argument `refusals`: the six answers (`menu`, `unknownMenu`, `notExport`, `invalidExport`, `invalidTree`, `staleDraft`) that turn a refusal into a status and a body. |

All wiring is in `etc/adminhtml/di.xml`: an area's array argument replaces the global one, so the module keeps its wiring in that one file. The package registers no table, cron job, command, event or storefront file. The islands' scripts are `view/adminhtml/web/js/admin-pages/menus.js` (the Menus page, 45,220 bytes) and `editor.js` (the editor, 63,255 bytes), built from `frontend/admin-pages`; the build refuses a source that two outputs would hold, so the editor shares no source with the Menus page. The pages load the stylesheet `view/adminhtml/web/css/admin-pages.css` and the configuration section loads `view/adminhtml/web/css/settings.css`; `bin/magento setup:static-content:deploy` publishes the scripts and both stylesheets.

## Limits

- **No placement screen, no design tab, no builder for a display rule, no versions screen.** A menu is moved to other store views with `hryvinskyi:mega-menu:place`, and a menu's Design, a campaign and a rule arrive by import.
- **The editor saves about a second after the last change and not when the page is left**, so a change made in that second is lost. It takes out columns and blocks only, has no undo, and does not merge two editors: the second save is refused. Its preview shows the plainest visit (no page facts, the store view's default customer group: a rule on another group hides the part, a rule on the page is passed over), is drawn from an address that lives 43,200 seconds, and frames only where the admin and the storefront share an origin.
- **A live menu's unpublished draft is not exported**, and a banner's picture is named by its path and does not travel in the file.
- **The admin kit's icon set has no glyph for the menu, for the "Coming up" panel or for a header menu's row**, so the kit draws its fallback glyph in those places. Its warning badge also draws a dot before `N changes not published`.

## Versioning

The package follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html). What changed in each version is in [CHANGELOG.md](CHANGELOG.md).

## Tests

Run from the Magento root.

- Unit: `vendor/bin/phpunit -c app/code/Hryvinskyi/MegaMenuAdminUi/phpunit.xml.dist`.
- Page script (Node 22.15 or later): in `app/code/Hryvinskyi/MegaMenuAdminUi/frontend/admin-pages`, `npm ci`, then `npm test` and `npm run check` (the type check), and `npm run build` then `npm run verify-build` after a change to a source.
- Integration: the platform's harness in `dev/tests/integration`, one run at a time against its own database. `cd dev/tests/integration && php -d memory_limit=4G ../../../vendor/bin/phpunit -c phpunit.xml ../../../app/code/Hryvinskyi/MegaMenuAdminUi/Test/Integration`.
- Static analysis: `vendor/bin/phpstan analyse -c app/code/Hryvinskyi/MegaMenuAdminUi/phpstan.neon.dist` and `vendor/bin/phpcs --standard=app/code/Hryvinskyi/MegaMenuAdminUi/phpcs.xml.dist app/code/Hryvinskyi/MegaMenuAdminUi`. The package's `phpstan.neon.dist` already sets level 10, which needs PHPStan 2.x: PHPStan 1.x has no level 10 and stops with `Level config file … config.level10.neon was not found`.

## Translations

The wording ships in `en_US` and 25 more locales: the official languages of the European Union, Norwegian Bokmål and Ukrainian. The translations are machine-made and no native speaker has read them. Override a phrase in a theme or a language pack.
