<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickReportInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickSettingsInterface;

/**
 * The clicks a menu had in a store view over the last thirty days of its calendar
 *
 * @phpstan-import-type Totals from ClickSummary
 */
class CountedClicks
{
    /**
     * @param ClickSettingsInterface $settings
     * @param ClickReportInterface $report
     * @param ClickSummary $summary
     * @param StoreClocksInterface $clocks
     */
    public function __construct(
        private readonly ClickSettingsInterface $settings,
        private readonly ClickReportInterface $report,
        private readonly ClickSummary $summary,
        private readonly StoreClocksInterface $clocks
    ) {
    }

    /**
     * Add up the clicks
     *
     * @param int $menuId
     * @param int $storeId
     * @param array<array-key,string> $titles Entry key → what the item of the bar is called
     * @return Totals|null Null for a store view that counts no clicks
     */
    public function of(int $menuId, int $storeId, array $titles): ?array
    {
        if (!$this->settings->enabled($storeId)) {
            return null;
        }
        $today = $this->clocks->forStore($storeId)->now();
        [$from, $to] = $this->summary->range($today);

        return $this->summary->of(
            $today,
            $this->report->since($menuId, [$storeId]),
            $this->report->daily($menuId, [$storeId], $from, $to),
            $titles
        );
    }
}
