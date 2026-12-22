<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickLinksInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickVersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;

/**
 * What a visitor of each store view is given now
 *
 * A visitor is given the header that was written for the store view, and that may still be the one before the version
 * in effect. `current` says whether it is not.
 *
 * @phpstan-import-type CourseShape from MenuCourse
 * @phpstan-import-type SnapshotShape from LiveMenu
 * @phpstan-import-type FollowShape from CatalogueShare
 * @phpstan-import-type MomentShape from Moments
 * @phpstan-type NowShape array{
 *     kind: string,
 *     name: string,
 *     number: int|null,
 *     since: MomentShape|null,
 *     until: MomentShape|null,
 *     current: bool,
 *     items: int,
 *     links: int,
 *     follow: FollowShape,
 *     preview: string|null
 * }
 */
class NowShown
{
    /**
     * @param WrittenMenuLookupInterface $written
     * @param HeaderState $state
     * @param ClickVersionInterface $winner
     * @param ClickLinksInterface $links
     * @param CatalogueShare $share
     * @param Moments $moments
     */
    public function __construct(
        private readonly WrittenMenuLookupInterface $written,
        private readonly HeaderState $state,
        private readonly ClickVersionInterface $winner,
        private readonly ClickLinksInterface $links,
        private readonly CatalogueShare $share,
        private readonly Moments $moments
    ) {
    }

    /**
     * Describe what is shown in each store view the menu was read in
     *
     * @param int $menuId
     * @param CourseShape $course
     * @param SnapshotShape $snapshot
     * @return array<int, NowShape> Store view id → what is shown; `until` is null for the regular menu
     */
    public function of(int $menuId, array $course, array $snapshot): array
    {
        $shown = [];
        foreach ($snapshot['reads'] as $storeId => $read) {
            $version = $read['version'];
            $campaign = $version->getKind() === VersionInterface::KIND_CAMPAIGN;
            $ends = $campaign ? $course['steps'][0]['at'] ?? $version->getEndsAt() : null;
            $shown[$storeId] = [
                'kind' => $version->getKind(),
                'name' => $campaign ? $version->getName() : '',
                'number' => $version->getNumber(),
                'since' => $this->moments->ofMaybe($version->getStartsAt() ?? $version->getLiveFrom()),
                'until' => $this->moments->ofMaybe($ends),
                'current' => $this->state->live(
                    $this->winner,
                    $this->written->writtenMenuOf($menuId, $storeId)?->getHead(),
                    $read['menu']->getHead(),
                    $version->getId()
                ),
                'items' => count($read['guest']->getEntries()),
                'links' => count($this->links->of($read['guest'])),
                'follow' => $this->share->of($snapshot['preview']['content']->getTree(), $read['guest']),
                'preview' => $snapshot['preview']['addresses'][$storeId] ?? null,
            ];
        }

        return $shown;
    }
}
