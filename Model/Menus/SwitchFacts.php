<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\MegaMenuApi\Api\Data\SwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;

/**
 * A moment at which what is live of a menu changes, told by its code, and the sentence said when no such moment is
 * coming
 *
 * - `takesOver` — a campaign takes over (`name`);
 * - `resumes` — a campaign is back when a later one ends (`name`); `regular` — the regular version is back;
 * - `ends` — a version hands back (`name`), told where what it hands back to is not asked for;
 * - `version` — a new regular version is live; `base` — one is, under a campaign that goes on (`name`);
 * - `first` — the menu's first publication;
 * - any other code is a sentence with no moment: its other members are empty.
 *
 * @phpstan-type SwitchShape array{code: string, name: string, number: int|null, day: string, time: string}
 * @phpstan-type MomentShape array{code: string, name: string, day: string, time: string}
 */
class SwitchFacts
{
    public const TAKES_OVER = 'takesOver';
    public const ENDS = 'ends';
    public const VERSION = 'version';
    public const BASE = 'base';
    public const RESUMES = 'resumes';
    public const REGULAR = 'regular';
    public const FIRST = 'first';

    /**
     * @param AdminDates $dates
     */
    public function __construct(private readonly AdminDates $dates)
    {
    }

    /**
     * Tell a switch by the version it is about; a regular start can change the base of a campaign that goes on
     *
     * @param SwitchInterface $switch
     * @param ScheduleInterface $schedule
     * @return SwitchShape
     */
    public function of(SwitchInterface $switch, ScheduleInterface $schedule): array
    {
        $version = $switch->getVersion();
        $code = $this->code($switch);
        $name = $version->getName();
        if ($code === self::VERSION) {
            $winner = $schedule->liveAt($switch->getMenuId(), $switch->getAt());
            if ($winner?->getKind() === VersionInterface::KIND_CAMPAIGN) {
                $code = self::BASE;
                $name = $winner->getName();
            }
        }

        return [
            'code' => $code,
            'name' => $name,
            'number' => $version->getNumber(),
            'day' => $this->dates->day($switch->getAt()),
            'time' => $this->dates->time($switch->getAt()),
        ];
    }

    /**
     * Tell a switch by what is live after it
     *
     * At a campaign's end the schedule may give the bar back to an earlier campaign that still runs.
     *
     * @param SwitchInterface $switch
     * @param ScheduleInterface $schedule
     * @return MomentShape
     */
    public function scheduled(SwitchInterface $switch, ScheduleInterface $schedule): array
    {
        $fact = $this->of($switch, $schedule);
        $winner = $switch->isStart() ? null : $schedule->liveAt($switch->getMenuId(), $switch->getAt());
        if ($winner === null) {
            return $this->moment($fact['code'], $fact['name'], $switch);
        }

        return $winner->getKind() === VersionInterface::KIND_CAMPAIGN
            ? $this->moment(self::RESUMES, $winner->getName(), $switch)
            : $this->moment(self::REGULAR, '', $switch);
    }

    /**
     * Tell the switch a menu is first published at
     *
     * @param SwitchInterface $switch
     * @return MomentShape
     */
    public function first(SwitchInterface $switch): array
    {
        return $this->moment(self::FIRST, '', $switch);
    }

    /**
     * Get a sentence that names no switch
     *
     * @param string $code
     * @return MomentShape
     */
    public function sentence(string $code): array
    {
        return ['code' => $code, 'name' => '', 'day' => '', 'time' => ''];
    }

    /**
     * A switch with its day and its time
     *
     * @param string $code
     * @param string $name
     * @param SwitchInterface $switch
     * @return MomentShape
     */
    private function moment(string $code, string $name, SwitchInterface $switch): array
    {
        return [
            'code' => $code,
            'name' => $name,
            'day' => $this->dates->day($switch->getAt()),
            'time' => $this->dates->time($switch->getAt()),
        ];
    }

    /**
     * The code of a switch: a version that hands back ends; one that takes over is a campaign or a regular version
     *
     * @param SwitchInterface $switch
     * @return string
     */
    private function code(SwitchInterface $switch): string
    {
        if (!$switch->isStart()) {
            return self::ENDS;
        }

        return $switch->getVersion()->getKind() === VersionInterface::KIND_REGULAR ? self::VERSION : self::TAKES_OVER;
    }
}
