<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Clicks;

use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;

/**
 * What the Clicks page shows of a menu in one store view or in all of them
 *
 * What was counted does not depend on where the menu stands now: a menu taken out of the header keeps its report.
 *
 * @phpstan-import-type JsonLevel5 from \Hryvinskyi\AdminUi\Api\Page\IslandInterface
 */
class ClicksDocument
{
    /**
     * @param ClicksChoice $choice
     * @param UtcClockInterface $clock
     * @param ScheduleInterface $schedule
     * @param StoreCounting $counting
     * @param ReportPeriod $period
     * @param ClickHistory $history
     * @param LiveDays $live
     * @param CurrentLinks $links
     * @param DrawnMenu $drawn
     * @param NumberIdeas $ideas
     */
    public function __construct(
        private readonly ClicksChoice $choice,
        private readonly UtcClockInterface $clock,
        private readonly ScheduleInterface $schedule,
        private readonly StoreCounting $counting,
        private readonly ReportPeriod $period,
        private readonly ClickHistory $history,
        private readonly LiveDays $live,
        private readonly CurrentLinks $links,
        private readonly DrawnMenu $drawn,
        private readonly NumberIdeas $ideas
    ) {
    }

    /**
     * Build the document of a selection
     *
     * @param int|null $menu Null for the menu of the header
     * @param int|null $store Null for every store view
     * @return array<string,JsonLevel5>
     */
    public function build(?int $menu, ?int $store): array
    {
        $choice = $this->choice->of($menu, $store);
        if ($choice === null) {
            return ['failed' => true];
        }
        $now = $this->clock->now();
        ['menu' => $chosen, 'stores' => $scope] = $choice;
        $counting = $this->counting->counting($scope);
        $off = $scope !== [] && $counting === [];
        $data = [
            'failed' => false, 'now' => $now->format('Y-m-d'), 'store' => $store, 'menu' => $chosen?->getId(),
            'menus' => $choice['menus'], 'off' => $off, 'offSince' => $off ? $this->counting->offSince($scope) : null,
            'paused' => $off ? [] : array_values(array_diff($scope, $counting)),
            'published' => false, 'current' => false, 'links' => [], 'counted' => null,
            'map' => null, 'bars' => [], 'fonts' => [], 'ideas' => null,
        ];
        if ($chosen === null || $counting === []) {
            return $data;
        }
        $id = $chosen->getId();
        $data['published'] = $this->schedule->liveAt($id, $now->format('Y-m-d H:i:s')) !== null;
        $period = $this->period->of($id, $counting, $now);
        if ($period === null) {
            return $data;
        }
        $links = $this->links->of($chosen, $counting, $now);
        $live = $this->live->of($id, $period, $now);

        return $this->drawn->of($chosen, $links['reads'], $now) + [
            'current' => $links['reads'] !== [],
            'links' => $links['links'],
            'ideas' => $this->ideas->of($id, $counting),
            'counted' => $this->history->of($id, $period) + [
                'to' => $period['to'], 'since' => $period['since'], 'today' => $period['today'],
                'live' => $live['days'], 'versions' => $live['versions'],
            ],
        ] + $data;
    }
}
