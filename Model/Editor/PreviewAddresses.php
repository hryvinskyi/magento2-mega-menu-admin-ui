<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Preview\PreviewVisitInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidPreviewVisitException;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewAddressProviderInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewVisitFactoryInterface;
use Hryvinskyi\StorefrontPreviewAdminUi\Api\EditorOriginInterface;
use Magento\Customer\Api\Data\GroupInterface;

/**
 * The signed addresses the editor frames its preview from: one for each store view the menu is edited for, and one
 * for a visit the admin chooses to view the draft as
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
     * @param EditorOriginInterface $origin
     * @param PreviewAddressProviderInterface $provider
     * @param PreviewVisitFactoryInterface $visits
     * @param string $homePage
     */
    public function __construct(
        private readonly EditorOriginInterface $origin,
        private readonly PreviewAddressProviderInterface $provider,
        private readonly PreviewVisitFactoryInterface $visits,
        private readonly string $homePage
    ) {
    }

    /**
     * Get an address for each store view, in the order given
     *
     * @param int $menuId
     * @param list<int> $storeIds
     * @param array<int, string> $todayByStore The dates shown in the editor, keyed by store view
     * @return list<PreviewShape>
     */
    public function of(int $menuId, array $storeIds, array $todayByStore): array
    {
        $writer = $this->provider->writer();
        if ($writer === null) {
            return [];
        }
        $origin = $this->origin->get();
        $previews = [];
        foreach ($storeIds as $storeId) {
            $visit = $this->visits->create(
                GroupInterface::NOT_LOGGED_IN_ID,
                $todayByStore[$storeId],
                $this->homePage,
                null,
                null
            );
            $previews[] = ['storeId' => $storeId, 'address' => $writer->urlOf($menuId, $storeId, $origin, $visit)];
        }

        return $previews;
    }

    /**
     * Get the address of the draft rendered as one visit, for a store view
     *
     * @param int $menuId
     * @param int $storeId
     * @param PreviewVisitInterface $visit
     * @return string|null Null in a shop in which nothing writes an address
     * @throws InvalidPreviewVisitException When the storefront will not sign the visit, naming the fact it refuses
     */
    public function ofVisit(int $menuId, int $storeId, PreviewVisitInterface $visit): ?string
    {
        return $this->provider->writer()?->urlOf($menuId, $storeId, $this->origin->get(), $visit);
    }
}
