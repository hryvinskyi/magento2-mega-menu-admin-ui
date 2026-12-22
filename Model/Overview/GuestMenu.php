<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuForVisitInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\ScheduledMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\VisitFactoryInterface;
use Magento\Customer\Api\Data\GroupInterface;

/**
 * The menu a visitor who is not signed in is given on the home page of a store view at an instant
 *
 * The rules of a menu read the calendar of the store view the visitor is in, so the visit is on the day that store
 * view has then.
 *
 * @phpstan-type ReadShape array{
 *     version: VersionInterface,
 *     menu: WrittenMenuInterface,
 *     guest: WrittenMenuInterface,
 *     day: string
 * }
 */
class GuestMenu
{
    private const HOME = 'home';
    private const CALENDAR_DAY = 'Y-m-d';

    /**
     * @param ScheduledMenuInterface $scheduled
     * @param StoreClocksInterface $clocks
     * @param UtcClockInterface $utc
     * @param VisitFactoryInterface $visits
     * @param MenuForVisitInterface $storefront
     */
    public function __construct(
        private readonly ScheduledMenuInterface $scheduled,
        private readonly StoreClocksInterface $clocks,
        private readonly UtcClockInterface $utc,
        private readonly VisitFactoryInterface $visits,
        private readonly MenuForVisitInterface $storefront
    ) {
    }

    /**
     * Read the menu a guest of the store view is given
     *
     * @param MenuInterface $menu
     * @param int $storeId
     * @param string $instant UTC, `Y-m-d H:i:s`
     * @return ReadShape|null `menu` holds what every visitor's menu is taken from; null when nothing is live then
     */
    public function at(MenuInterface $menu, int $storeId, string $instant): ?array
    {
        $scheduled = $this->scheduled->at($menu, $storeId, $instant);
        if ($scheduled === null) {
            return null;
        }
        $written = $scheduled['menu'];
        $day = $this->dayIn($storeId, $instant);
        $visit = $this->visits->forPage($storeId, GroupInterface::NOT_LOGGED_IN_ID, self::HOME, null, null, $day);

        return [
            'version' => $scheduled['version'],
            'menu' => $written,
            'guest' => $this->storefront->prepare($written, $this->storefront->variantOf($written->getHead(), $visit)),
            'day' => $day,
        ];
    }

    /**
     * The day a store view's calendar has at an instant
     *
     * @param int $storeId
     * @param string $instant
     * @return string `Y-m-d`
     */
    private function dayIn(int $storeId, string $instant): string
    {
        $at = $this->utc->now()->modify($instant);
        if ($at === false) {
            throw new \LogicException('Invalid scheduled switch instant.');
        }

        return $at->setTimezone($this->clocks->forStore($storeId)->now()->getTimezone())->format(self::CALENDAR_DAY);
    }
}
