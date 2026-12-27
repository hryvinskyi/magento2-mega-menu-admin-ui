<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PreviewAddresses;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftsInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewVisitFactoryInterface;
use Hryvinskyi\StorefrontPreview\Api\DraftAddressInterface;
use Magento\Customer\Api\Data\GroupInterface;

/**
 * Both frames share a signed visit. Each keeps its own content for that visit.
 *
 * @phpstan-type Addresses array{regular: string|null, selected: string|null}
 */
class ComparisonPreviews
{
    public const UNAVAILABLE = ['regular' => null, 'selected' => null];

    /**
     * @param PreviewAddresses $addresses
     * @param PreviewVisitFactoryInterface $visits
     * @param KeptDraftsInterface $kept
     * @param DraftAddressInterface $drafts Writes the token into an address
     * @param string $homePage The identifier of the page the frames show
     */
    public function __construct(
        private readonly PreviewAddresses $addresses,
        private readonly PreviewVisitFactoryInterface $visits,
        private readonly KeptDraftsInterface $kept,
        private readonly DraftAddressInterface $drafts,
        private readonly string $homePage
    ) {
    }

    /**
     * Keep the two contents and sign an address for each
     *
     * @param int $menuId
     * @param int $storeId
     * @param string $day `Y-m-d`
     * @param DraftContentInterface $regular
     * @param DraftContentInterface $selected
     * @return Addresses
     */
    public function of(
        int $menuId,
        int $storeId,
        string $day,
        DraftContentInterface $regular,
        DraftContentInterface $selected
    ): array {
        $visit = $this->visits->create(GroupInterface::NOT_LOGGED_IN_ID, $day, $this->homePage, null, null);
        $address = $this->addresses->ofVisit($menuId, $storeId, $visit);
        if ($address === null) {
            return self::UNAVAILABLE;
        }

        return [
            'regular' => $this->drafts->withDraft($address, $this->kept->keep($menuId, $regular)),
            'selected' => $this->drafts->withDraft($address, $this->kept->keep($menuId, $selected)),
        ];
    }
}
