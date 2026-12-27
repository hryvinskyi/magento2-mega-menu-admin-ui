<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PreviewAddresses;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftsInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewVisitFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\DraftContentFactoryInterface;
use Hryvinskyi\StorefrontPreview\Api\DraftAddressInterface;
use Magento\Customer\Api\Data\GroupInterface;

/**
 * What is live in a menu at an instant, kept so the storefront can draw it for the admin
 *
 * The content is kept once for the menu, whatever number of store views draw it: they share the tree and the Design,
 * and each has an address of its own.
 *
 * @phpstan-import-type ReadShape from GuestMenu
 * @phpstan-type PreviewShape array{
 *     content: DraftContentInterface,
 *     token: string,
 *     addresses: array<int, string|null>
 * }
 */
class LivePreview
{
    private const HOME = 'home';

    /**
     * @param ScheduleInterface $schedule
     * @param DraftContentFactoryInterface $contents
     * @param KeptDraftsInterface $kept
     * @param PreviewAddresses $addresses
     * @param PreviewVisitFactoryInterface $visits
     * @param DraftAddressInterface $drafts Writes the token into an address
     */
    public function __construct(
        private readonly ScheduleInterface $schedule,
        private readonly DraftContentFactoryInterface $contents,
        private readonly KeptDraftsInterface $kept,
        private readonly PreviewAddresses $addresses,
        private readonly PreviewVisitFactoryInterface $visits,
        private readonly DraftAddressInterface $drafts
    ) {
    }

    /**
     * Keep what is live in the menu, and address it for a guest on the home page of each store view that was read
     *
     * @param MenuInterface $menu
     * @param array<int,ReadShape> $reads Store view id → the menu read there at the instant
     * @param string $instant UTC, `Y-m-d H:i:s`
     * @return PreviewShape|null An address is null in a shop in which nothing writes one; null when nothing is live
     */
    public function of(MenuInterface $menu, array $reads, string $instant): ?array
    {
        $tree = $this->schedule->liveTreeAt($menu->getId(), $instant);
        $first = array_key_first($reads);
        if ($tree === null || $first === null) {
            return null;
        }
        $content = $this->contents->create($tree, $reads[$first]['menu']->getDesign());
        $token = $this->kept->keep($menu->getId(), $content);
        $addresses = [];
        foreach ($reads as $storeId => $read) {
            $addresses[$storeId] = $this->address($menu->getId(), $storeId, $read['day'], $token);
        }

        return ['content' => $content, 'token' => $token, 'addresses' => $addresses];
    }

    /**
     * The address at which a store view draws the kept content on a day
     *
     * @param int $menuId
     * @param int $storeId
     * @param string $day
     * @param string $token
     * @return string|null
     */
    private function address(int $menuId, int $storeId, string $day, string $token): ?string
    {
        $visit = $this->visits->create(GroupInterface::NOT_LOGGED_IN_ID, $day, self::HOME, null, null);
        $address = $this->addresses->ofVisit($menuId, $storeId, $visit);

        return $address === null ? null : $this->drafts->withDraft($address, $token);
    }
}
