<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewAddressInterface;

/**
 * The signed addresses the editor frames its preview from: one for each store view the menu is edited for
 *
 * The signature needs the installation's key, so the browser cannot write or alter an address and the document is the
 * only place the screen has one from. A shop in which nothing can write an address, because it installs no module
 * that renders a draft, has no preview: the list is empty and the screen says so while the rest of it works.
 *
 * @phpstan-type PreviewShape array{storeId: int, address: string}
 */
class PreviewAddresses
{
    /**
     * @param EditorOrigin $origin
     * @param PreviewAddressInterface|null $addresses Writes the addresses; null when no module of the shop does
     */
    public function __construct(
        private readonly EditorOrigin $origin,
        private readonly ?PreviewAddressInterface $addresses = null
    ) {
    }

    /**
     * Get an address for each store view, in the order given
     *
     * @param int $menuId
     * @param list<int> $storeIds
     * @return list<PreviewShape>
     */
    public function of(int $menuId, array $storeIds): array
    {
        if ($this->addresses === null) {
            return [];
        }
        $origin = $this->origin->get();
        $previews = [];
        foreach ($storeIds as $storeId) {
            $previews[] = ['storeId' => $storeId, 'address' => $this->addresses->urlOf($menuId, $storeId, $origin)];
        }

        return $previews;
    }
}
