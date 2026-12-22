<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;

/**
 * The course of a menu as the page tells it: what is live, what takes over and in how many days
 *
 * The regular menu has no name of its own here. The page calls it the regular menu, by its number.
 *
 * @phpstan-import-type CourseShape from MenuCourse
 * @phpstan-import-type MomentShape from Moments
 * @phpstan-type LiveShape array{kind: string, name: string, number: int|null, since: MomentShape|null}
 * @phpstan-type NextShape array{kind: string, name: string, at: MomentShape, days: int, returns: bool}
 * @phpstan-type CampaignShape array{id: int, name: string, day: string, days: int, live: bool}
 */
class CourseFacts
{
    /**
     * @param Moments $moments
     * @param ShopDays $days
     */
    public function __construct(private readonly Moments $moments, private readonly ShopDays $days)
    {
    }

    /**
     * Describe a course
     *
     * @param CourseShape $course
     * @return array{live: LiveShape|null, course: list<NextShape>, campaigns: list<CampaignShape>} `campaigns`: the
     *     one that is live and those due, each once, at the first moment it takes over
     */
    public function of(array $course): array
    {
        $live = $course['live'];
        $since = $live?->getStartsAt() ?? $live?->getLiveFrom();
        $next = $campaigns = [];
        if ($live !== null && $since !== null && $live->getKind() === VersionInterface::KIND_CAMPAIGN) {
            $campaigns[$live->getId()] = $this->campaign($live, $since, 0, true);
        }
        foreach ($course['steps'] as $step) {
            $version = $step['version'];
            $days = max(0, $this->days->until($step['at']));
            $next[] = [
                'kind' => $version->getKind(),
                'name' => $this->nameOf($version),
                'at' => $this->moments->of($step['at']),
                'days' => $days,
                'returns' => $step['returns'],
            ];
            if ($version->getKind() === VersionInterface::KIND_CAMPAIGN) {
                $campaigns[$version->getId()] ??= $this->campaign($version, $step['at'], $days, false);
            }
        }

        return [
            'live' => $live === null ? null : [
                'kind' => $live->getKind(),
                'name' => $this->nameOf($live),
                'number' => $live->getNumber(),
                'since' => $this->moments->ofMaybe($since),
            ],
            'course' => $next,
            'campaigns' => array_values($campaigns),
        ];
    }

    /**
     * One campaign
     *
     * @param VersionInterface $version
     * @param string $at When it takes over, or took over
     * @param int $days
     * @param bool $live
     * @return CampaignShape
     */
    private function campaign(VersionInterface $version, string $at, int $days, bool $live): array
    {
        return [
            'id' => $version->getId(),
            'name' => $version->getName(),
            'day' => $this->moments->of($at)['day'],
            'days' => $days,
            'live' => $live,
        ];
    }

    /**
     * The name of a campaign
     *
     * @param VersionInterface $version
     * @return string Empty for the regular menu
     */
    private function nameOf(VersionInterface $version): string
    {
        return $version->getKind() === VersionInterface::KIND_CAMPAIGN ? $version->getName() : '';
    }
}
