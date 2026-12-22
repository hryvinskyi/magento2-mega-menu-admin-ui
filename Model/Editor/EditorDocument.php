<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\ShopTime;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * Everything the editor's page shows, as one document: which menu is open, which version of it is edited, what the
 * admin may do with it, and what every kind of the shop says about itself
 *
 * - `menu`: the menu itself — its id, the identifier a widget or layout refers to it by, its name, and the store
 *   views it is edited for (`storeIds`, in the shop's order; the names are the island's own list of store views);
 * - `draft`: the menu's draft, and the `revision` a save of it must name, so a screen saves without reading the
 *   menu back first;
 * - `version`: the version open on the screen — the draft unless the address names a campaign — with its kind, its
 *   name, when a campaign starts and ends, and the revision a save of it must name (EditedVersions); `versions`: the
 *   versions the editor offers to open, the draft first, then each campaign not over yet (VersionChoices);
 * - `changes`: what the open version changes, as data — the draft's tree and Design against the regular version in
 *   effect, a campaign's tree against the regular menu it is laid over; none for a menu never published;
 * - `pending`: the publish that waits for its time, with when it goes live, who set it and its note; null when none
 *   waits (PendingPublish);
 * - `asked`: the request to publish that stands on the draft, with who asked, when, and whether that is the admin
 *   who looks at the screen; null when nobody asked (AskedPublish);
 * - `topCategories`: how many top-level categories a first publish of the shop's catalogue shows; null for a menu that
 *   is live (FirstPublishCount);
 * - `may`: whether the admin may change the menu and whether they may publish it, each its own rule. It is what
 *   the screen draws from, never what decides: every endpoint checks the same permission again;
 * - `partKinds`, `submenuShapes`, `referenceKinds`: the descriptions (DescribedKinds), so the screen draws a form
 *   for a kind nobody wrote a line of the editor for;
 * - `previews`: one signed address for each store view the menu is edited for (PreviewAddresses), at which the
 *   storefront draws the saved draft. It stands beside `menu` and not inside it, because the document holds no
 *   more levels than that nesting would need; the list is empty in a shop that cannot draw a draft;
 * - `headers`: what publishing the menu would change about the headers of store views (HeaderTakeover), so the
 *   screen says it before it acts rather than after;
 * - `design` and `placement`: the open version's Design as stored and where it places the menu, which a save sends
 *   back whole. A campaign uses the regular menu's Design and the menu's current placement.
 * - `pictureLoading` and `submenuLoading` give the first store view's loading settings, for a Design that leaves
 *   them to the shop.
 * - `live`: the Design and the placement the menu shows now, so the screen can say what a publish changes, with the
 *   number of the version that shows them, when it went live and who published it; null for a menu never published;
 * - `now` and `zone`: the instant used to offer campaigns and the shop's time zone for scheduling;
 * - `linked`: what the open tree links to, as each store view the menu serves names it, with its address and the
 *   products its page lists (LinkedNames);
 * - `mediaBrowserUrl`: the address of the shop's media browser, null for an admin who may not use it (MediaBrowser);
 * - `stores`: every store view a menu may serve, with its theme's family, the menu other than this one that holds
 *   its header, its own today, its locale and whether it is the shop's default store view (EditorStores).
 * - `families` describes every theme family, with its breakpoints, the
 *   screens a part may be left off (phones first), where its bar starts, its colours, and the font and measures its
 *   bar is drawn with (DescribedFamilies);
 * - `accentSwatches`: the named colours the screen offers for the accent, in the order configured;
 * - `customerGroups` and `defaultCustomerGroup`: the shop's customer groups, guests first, and the group of a
 *   visitor who is not signed in (CustomerGroups);
 * - `pages`: the pages a "View as" choice can be in, for each store view the menu is edited for (`storeId`, `pages`),
 *   each with the visit it stands for (ViewAsPages): a store view's pages are its own shop's.
 *
 * A menu is edited for the store views it serves, and a menu that serves none for the shop's default store view:
 * the catalogue's names and addresses are a store view's, so there must always be one to read them in. A store
 * view the shop no longer has is not one of them.
 *
 * @phpstan-import-type KindShape from DescribedKinds
 * @phpstan-import-type SubmenuShape from DescribedKinds
 * @phpstan-import-type ReferenceShape from DescribedKinds
 * @phpstan-import-type PreviewShape from PreviewAddresses
 * @phpstan-import-type TakeoverShape from HeaderTakeover
 * @phpstan-import-type DesignShape from DesignAndPlacement
 * @phpstan-import-type PlacementShape from DesignAndPlacement
 * @phpstan-import-type LiveShape from DesignAndPlacement
 * @phpstan-import-type StoreShape from EditorStores
 * @phpstan-import-type FamilyShape from DescribedFamilies
 * @phpstan-import-type GroupShape from CustomerGroups
 * @phpstan-import-type PageShape from ViewAsPages
 * @phpstan-import-type LinkedShape from LinkedNames
 * @phpstan-import-type VersionShape from DescribedVersion
 * @phpstan-import-type MomentShape from Moments
 * @phpstan-import-type ChangesShape from DescribedChanges
 * @phpstan-import-type PendingShape from PendingPublish
 * @phpstan-import-type AskedShape from AskedPublish
 * @phpstan-type SwatchShape array{name: string, value: string}
 * @phpstan-type StorePagesShape array{storeId: int, pages: list<PageShape>}
 * @phpstan-type DocumentShape array{
 *     menu: array{id: int, code: string, name: string, storeIds: list<int>},
 *     selectedStore?: int|null,
 *     draft: array{version: int, revision: int},
 *     version: VersionShape,
 *     versions: list<VersionShape>,
 *     now: MomentShape,
 *     zone: string,
 *     changes: ChangesShape,
 *     pending: PendingShape|null,
 *     asked: AskedShape|null,
 *     topCategories: int|null,
 *     may: array{change: bool, publish: bool},
 *     partKinds: list<KindShape>,
 *     submenuShapes: list<SubmenuShape>,
 *     referenceKinds: list<ReferenceShape>,
 *     previews: list<PreviewShape>,
 *     linked: list<LinkedShape>,
 *     headers: list<TakeoverShape>,
 *     design: DesignShape,
 *     placement: PlacementShape,
 *     pictureLoading: string,
 *     submenuLoading: string,
 *     live: LiveShape|null,
 *     mediaBrowserUrl: string|null,
 *     stores: list<StoreShape>,
 *     families: list<FamilyShape>,
 *     accentSwatches: list<SwatchShape>,
 *     customerGroups: list<GroupShape>,
 *     defaultCustomerGroup: int,
 *     pages: list<StorePagesShape>
 * }
 */
class EditorDocument
{
    private const INSTANT = 'Y-m-d H:i:s';

    /**
     * @param MenuRepositoryInterface $menus
     * @param UtcClockInterface $clock
     * @param Moments $moments
     * @param ShopTime $times
     * @param DescribedKinds $kinds
     * @param AuthorizationInterface $authorization
     * @param PreviewAddresses $previews
     * @param HeaderTakeover $headers
     * @param DesignAndPlacement $designAndPlacement
     * @param MediaBrowser $mediaBrowser
     * @param EditorStores $stores
     * @param DescribedFamilies $families
     * @param CustomerGroups $customerGroups
     * @param ViewAsPages $pages
     * @param LinkedNames $linkedNames
     * @param EditedVersions $editedVersions
     * @param VersionChoices $versionChoices
     * @param PendingPublish $pendingPublish
     * @param AskedPublish $askedPublish
     * @param FirstPublishCount $firstPublish
     * @param array<string,SwatchShape> $accentSwatches Each named colour of the accent, by a key of its own
     */
    public function __construct(
        private readonly MenuRepositoryInterface $menus,
        private readonly UtcClockInterface $clock,
        private readonly Moments $moments,
        private readonly ShopTime $times,
        private readonly DescribedKinds $kinds,
        private readonly AuthorizationInterface $authorization,
        private readonly PreviewAddresses $previews,
        private readonly HeaderTakeover $headers,
        private readonly DesignAndPlacement $designAndPlacement,
        private readonly MediaBrowser $mediaBrowser,
        private readonly EditorStores $stores,
        private readonly DescribedFamilies $families,
        private readonly CustomerGroups $customerGroups,
        private readonly ViewAsPages $pages,
        private readonly LinkedNames $linkedNames,
        private readonly EditedVersions $editedVersions,
        private readonly VersionChoices $versionChoices,
        private readonly PendingPublish $pendingPublish,
        private readonly AskedPublish $askedPublish,
        private readonly FirstPublishCount $firstPublish,
        private readonly array $accentSwatches = []
    ) {
    }

    /**
     * Build the document of one menu, open at one of its versions, as the engine answers it now
     *
     * @param int $menuId
     * @param int|null $versionId The version to open; null for the draft
     * @return DocumentShape
     * @throws NoSuchEntityException When no menu has the id, or no version of it the editor opens has the version id
     * @throws LocalizedException When the shop's customer groups or a store view's catalogue cannot be read
     */
    public function build(int $menuId, ?int $versionId = null): array
    {
        $menu = $this->menus->get($menuId);
        $opened = $this->editedVersions->open($menu, $versionId);
        $now = $this->clock->now()->format(self::INSTANT);
        $choices = $this->versionChoices->of($menuId, $opened['version'], $now);
        $draft = $choices[0];
        $storeIds = $this->stores->idsFor($menu);
        $stores = $this->stores->of($menu->getId());
        $live = $this->designAndPlacement->live($menu);

        return [
            'menu' => [
                'id' => $menu->getId(),
                'code' => $menu->getCode(),
                'name' => $menu->getName(),
                'storeIds' => $storeIds,
            ],
            'draft' => ['version' => $draft['id'], 'revision' => $draft['revision']],
            'version' => $opened['version'],
            'versions' => $choices,
            'now' => $this->moments->of($now),
            'zone' => $this->times->zone(),
            'changes' => $opened['changes'],
            'pending' => $this->pendingPublish->of($menu->getId()),
            'asked' => $this->askedPublish->of($menu->getId()),
            'topCategories' => $this->firstPublish->of($storeIds[0], $live !== null),
            'may' => [
                'change' => $this->authorization->isAllowed(AdminResources::MENUS),
                'publish' => $this->authorization->isAllowed(AdminResources::PUBLISH),
            ],
            'partKinds' => $this->kinds->parts(),
            'submenuShapes' => $this->kinds->submenus(),
            'referenceKinds' => $this->kinds->references(),
            'previews' => $this->previews->of($menu->getId(), $storeIds, array_column($stores, 'today', 'id')),
            'linked' => $this->linkedNames->of($opened['tree'], $storeIds),
            'headers' => $this->headers->of($menu->getId()),
            'design' => $opened['design'],
            'placement' => $opened['placement'],
            'pictureLoading' => $this->designAndPlacement->pictureLoading($storeIds[0]),
            'submenuLoading' => $this->designAndPlacement->submenuLoading($storeIds[0]),
            'live' => $live,
            'mediaBrowserUrl' => $this->mediaBrowser->address(),
            'stores' => $stores,
            'families' => $this->families->all(),
            'accentSwatches' => $this->swatches(),
            'customerGroups' => $this->customerGroups->all(),
            'defaultCustomerGroup' => $this->customerGroups->defaultId(),
            'pages' => array_map(
                fn (int $storeId): array => [
                    'storeId' => $storeId,
                    'pages' => $this->pages->of($menu->getId(), $storeId),
                ],
                $storeIds
            ),
        ];
    }

    /**
     * The named colours of the accent, in the order configured, each name as the admin reads it
     *
     * @return list<SwatchShape>
     */
    private function swatches(): array
    {
        return array_values(array_map(
            static fn (array $swatch): array => ['name' => (string)__($swatch['name']), 'value' => $swatch['value']],
            $this->accentSwatches
        ));
    }
}
