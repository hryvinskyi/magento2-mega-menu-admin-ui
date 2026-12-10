<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\AuthorizationInterface;

/**
 * Everything the editor's page shows, as one document: which menu is open, which version of it is edited, what the
 * admin may do with it, and what every kind of the shop says about itself
 *
 * - `menu`: the menu itself — its id, the identifier a widget or layout refers to it by, its name, and the store
 *   views it is edited for (`storeIds`, in the shop's order; the names are the island's own list of store views);
 * - `draft`: the version being edited, and the `revision` a save of it must name, so a screen saves without
 *   reading the menu back first;
 * - `may`: whether the admin may change the menu and whether they may publish it, each its own rule. It is what
 *   the screen draws from, never what decides: every endpoint checks the same permission again;
 * - `partKinds`, `submenuShapes`, `referenceKinds`: the descriptions (DescribedKinds), so the screen draws a form
 *   for a kind nobody wrote a line of the editor for;
 * - `previews`: one signed address for each store view the menu is edited for (PreviewAddresses), at which the
 *   storefront draws the saved draft. It stands beside `menu` and not inside it, because the document holds no
 *   more levels than that nesting would need; the list is empty in a shop that cannot draw a draft;
 * - `headers`: what publishing the menu would change about the headers of store views (HeaderTakeover), so the
 *   screen says it before it acts rather than after.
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
 * @phpstan-type DocumentShape array{
 *     menu: array{id: int, code: string, name: string, storeIds: list<int>},
 *     draft: array{version: int, revision: int},
 *     may: array{change: bool, publish: bool},
 *     partKinds: list<KindShape>,
 *     submenuShapes: list<SubmenuShape>,
 *     referenceKinds: list<ReferenceShape>,
 *     previews: list<PreviewShape>,
 *     headers: list<TakeoverShape>
 * }
 */
class EditorDocument
{
    /**
     * @param MenuRepositoryInterface $menus
     * @param MenuVersionsInterface $versions
     * @param StoreViews $storeViews
     * @param DescribedKinds $kinds
     * @param AuthorizationInterface $authorization
     * @param PreviewAddresses $previews
     * @param HeaderTakeover $headers
     */
    public function __construct(
        private readonly MenuRepositoryInterface $menus,
        private readonly MenuVersionsInterface $versions,
        private readonly StoreViews $storeViews,
        private readonly DescribedKinds $kinds,
        private readonly AuthorizationInterface $authorization,
        private readonly PreviewAddresses $previews,
        private readonly HeaderTakeover $headers
    ) {
    }

    /**
     * Build the document of one menu as the engine answers it now
     *
     * @param int $menuId
     * @return DocumentShape
     * @throws \Magento\Framework\Exception\NoSuchEntityException When no menu has the id
     */
    public function build(int $menuId): array
    {
        $menu = $this->menus->get($menuId);
        $draft = $this->versions->draftOf($menuId);
        $storeIds = $this->storeIds($menu);

        return [
            'menu' => [
                'id' => $menu->getId(),
                'code' => $menu->getCode(),
                'name' => $menu->getName(),
                'storeIds' => $storeIds,
            ],
            'draft' => ['version' => $draft->getId(), 'revision' => $draft->getRevision()],
            'may' => [
                'change' => $this->authorization->isAllowed(AdminResources::MENUS),
                'publish' => $this->authorization->isAllowed(AdminResources::PUBLISH),
            ],
            'partKinds' => $this->kinds->parts(),
            'submenuShapes' => $this->kinds->submenus(),
            'referenceKinds' => $this->kinds->references(),
            'previews' => $this->previews->of($menu->getId(), $storeIds),
            'headers' => $this->headers->of($menu->getId()),
        ];
    }

    /**
     * The store views a menu is edited for, in the shop's order
     *
     * @param MenuInterface $menu
     * @return list<int>
     */
    private function storeIds(MenuInterface $menu): array
    {
        $served = array_keys(array_intersect_key($this->storeViews->all(), array_flip($menu->getStoreIds())));

        return $served === [] ? [$this->storeViews->defaultId()] : $served;
    }
}
