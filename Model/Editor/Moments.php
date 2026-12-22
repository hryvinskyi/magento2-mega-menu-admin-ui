<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\AdminDates;

/**
 * An instant of the engine as the editor's document carries it: the instant itself, as the engine stores it in UTC,
 * beside its date ("27 Nov"), its day ("Fri 27 Nov") and its time of day ("00:00") written for the admin
 *
 * The island writes no date of its own, so every word it shows about an instant comes from here; the instant itself
 * travels too, so the island can compare and order instants without reading the words.
 *
 * @phpstan-type MomentShape array{at: string, date: string, day: string, time: string}
 */
class Moments
{
    /**
     * @param AdminDates $dates
     */
    public function __construct(private readonly AdminDates $dates)
    {
    }

    /**
     * Describe an instant
     *
     * @param string $instant In UTC, `Y-m-d H:i:s`
     * @return MomentShape
     */
    public function of(string $instant): array
    {
        return [
            'at' => $instant,
            'date' => $this->dates->date($instant),
            'day' => $this->dates->day($instant),
            'time' => $this->dates->time($instant),
        ];
    }

    /**
     * Describe an instant that may not be there
     *
     * @param string|null $instant In UTC, `Y-m-d H:i:s`
     * @return MomentShape|null Null when there is no instant
     */
    public function ofMaybe(?string $instant): ?array
    {
        return $instant === null ? null : $this->of($instant);
    }
}
