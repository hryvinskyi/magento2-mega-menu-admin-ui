<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;

/**
 * What visitors are given now, and what takes over from it, up to the day the regular menu is back
 *
 * A moment at which the same version goes on, such as a publish under a running campaign, is no step: nothing changes
 * for a visitor then.
 *
 * @phpstan-type StepShape array{version: VersionInterface, at: string, returns: bool}
 * @phpstan-type CourseShape array{live: VersionInterface|null, steps: list<StepShape>}
 */
class MenuCourse
{
    private const MOST_STEPS = 6;

    /**
     * @param ScheduleInterface $schedule
     */
    public function __construct(private readonly ScheduleInterface $schedule)
    {
    }

    /**
     * Read the course of a menu from an instant on
     *
     * @param int $menuId
     * @param string $instant UTC, `Y-m-d H:i:s`
     * @return CourseShape `returns` marks the step at which a campaign hands back to the regular menu
     */
    public function of(int $menuId, string $instant): array
    {
        $live = $shown = $this->schedule->liveAt($menuId, $instant);
        $steps = [];
        $at = $this->schedule->nextSwitchAfter($menuId, $instant);
        while ($at !== null && count($steps) < self::MOST_STEPS) {
            $next = $this->schedule->liveAt($menuId, $at);
            if ($next !== null && $next->getId() !== $shown?->getId()) {
                $returns = $next->getKind() === VersionInterface::KIND_REGULAR
                    && $shown?->getKind() === VersionInterface::KIND_CAMPAIGN;
                $steps[] = ['version' => $next, 'at' => $at, 'returns' => $returns];
                if ($returns) {
                    break;
                }
                $shown = $next;
            }
            $at = $this->schedule->nextSwitchAfter($menuId, $at);
        }

        return ['live' => $live, 'steps' => $steps];
    }
}
