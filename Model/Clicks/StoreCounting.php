<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Clicks;

use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickSettingsInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickSwitchInterface;

/**
 * Which store views count clicks, and since when those that do not have stopped
 */
class StoreCounting
{
    /**
     * @param ClickSettingsInterface $settings
     * @param ClickSwitchInterface $switch
     * @param StoreClocksInterface $clocks
     */
    public function __construct(
        private readonly ClickSettingsInterface $settings,
        private readonly ClickSwitchInterface $switch,
        private readonly StoreClocksInterface $clocks
    ) {
    }

    /**
     * Pick the store views that count
     *
     * @param list<int> $stores
     * @return list<int>
     */
    public function counting(array $stores): array
    {
        return array_values(array_filter($stores, $this->settings->enabled(...)));
    }

    /**
     * Get the day since which none of the store views counts
     *
     * @param list<int> $stores
     * @return string|null The day the last of them stopped on, in its own time, `Y-m-d`; null when it is not known
     *     of one of them
     */
    public function offSince(array $stores): ?string
    {
        $days = [];
        foreach ($stores as $store) {
            $moment = $this->switch->offSince($store);
            if ($moment === null) {
                return null;
            }
            $days[] = $moment->setTimezone($this->clocks->forStore($store)->now()->getTimezone())->format('Y-m-d');
        }

        return $days === [] ? null : max($days);
    }
}
