<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Version\PublishingScheduleInterface;

/**
 * The publish of a menu that waits for its time, as the editor tells of it: the version, its number, when it goes
 * live, who set it and the note saved with it
 *
 * @phpstan-import-type MomentShape from Moments
 * @phpstan-type PendingShape array{
 *     version: int,
 *     number: int|null,
 *     liveFrom: MomentShape,
 *     savedBy: string,
 *     note: string
 * }
 */
class PendingPublish
{
    /**
     * @param PublishingScheduleInterface $schedule
     * @param Moments $moments
     */
    public function __construct(
        private readonly PublishingScheduleInterface $schedule,
        private readonly Moments $moments
    ) {
    }

    /**
     * Get the publish of a menu that waits for its time
     *
     * @param int $menuId
     * @return PendingShape|null Null when none waits
     */
    public function of(int $menuId): ?array
    {
        $pending = $this->schedule->pendingOf($menuId);
        if ($pending === null) {
            return null;
        }

        return [
            'version' => $pending->getId(),
            'number' => $pending->getNumber(),
            'liveFrom' => $this->moments->of($pending->getLiveFrom() ?? $pending->getSavedAt()),
            'savedBy' => $pending->getSavedBy(),
            'note' => $pending->getNote(),
        ];
    }
}
