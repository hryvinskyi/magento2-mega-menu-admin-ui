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

/**
 * What the Menus page says about a moment at which what is live of a menu changes, and the sentence it says when no
 * such moment is coming
 *
 * The page words each by its code:
 * - `takesOver` — a campaign takes over (`name`, `day`, `time`);
 * - `ends` — a version hands back (`name`, `day`, `time`);
 * - `version` — a regular version takes over (`number`, `day`, `time`);
 * - any other code is a sentence with no moment: its other members are empty.
 *
 * @phpstan-type SwitchShape array{code: string, name: string, number: int|null, day: string, time: string}
 */
class SwitchFacts
{
    public const TAKES_OVER = 'takesOver';
    public const ENDS = 'ends';
    public const VERSION = 'version';

    /**
     * @param AdminDates $dates
     */
    public function __construct(private readonly AdminDates $dates)
    {
    }

    /**
     * Get what the page says about a switch
     *
     * @param SwitchInterface $switch
     * @return SwitchShape
     */
    public function of(SwitchInterface $switch): array
    {
        $version = $switch->getVersion();

        return [
            'code' => $this->code($switch),
            'name' => $version->getName(),
            'number' => $version->getNumber(),
            'day' => $this->dates->day($switch->getAt()),
            'time' => $this->dates->time($switch->getAt()),
        ];
    }

    /**
     * Get a sentence that names no switch
     *
     * @param string $code
     * @return SwitchShape
     */
    public function sentence(string $code): array
    {
        return ['code' => $code, 'name' => '', 'number' => null, 'day' => '', 'time' => ''];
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
