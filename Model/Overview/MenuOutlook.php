<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuApi\Api\Check\CheckSubjectFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Check\MenuChecksInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingTone;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;

/**
 * A menu looked at as it is live now and as the campaigns due next will make it, in every store view it serves
 *
 * What is wrong with the live menu already is told once: a campaign that leaves it as it is does not repeat it.
 *
 * @phpstan-import-type CourseShape from MenuCourse
 * @phpstan-import-type SnapshotShape from LiveMenu
 * @phpstan-import-type BarShape from BarMeasures
 * @phpstan-type FoundShape array{finding: FindingInterface, tree: TreeInterface, campaign: VersionInterface|null}
 */
class MenuOutlook
{
    private const CAMPAIGNS_AHEAD = 2;

    /**
     * @param LiveMenu $menus
     * @param MenuVersionsInterface $versions
     * @param CheckSubjectFactoryInterface $subjects
     * @param MenuChecksInterface $checks
     * @param BarMeasures $measures
     * @param UsualTitles $usual
     */
    public function __construct(
        private readonly LiveMenu $menus,
        private readonly MenuVersionsInterface $versions,
        private readonly CheckSubjectFactoryInterface $subjects,
        private readonly MenuChecksInterface $checks,
        private readonly BarMeasures $measures,
        private readonly UsualTitles $usual
    ) {
    }

    /**
     * Look at the menu now and at the campaigns ahead
     *
     * @param MenuInterface $menu
     * @param CourseShape $course
     * @param SnapshotShape $now The menu as it is live in the store views it serves
     * @return array{found: list<FoundShape>, bars: list<BarShape>} `campaign` is null for what the regular menu has
     */
    public function of(MenuInterface $menu, array $course, array $now): array
    {
        $regular = $this->versions->regularInEffect($menu->getId())?->getTree();
        $found = $bars = [];
        foreach ($this->looks($menu, $course, $now) as [$snapshot, $campaign]) {
            foreach ($this->findings($menu, $snapshot) as $finding) {
                $facts = $finding->getFacts();
                $key = [$finding->getCode(), $finding->getPartId(), $finding->getStoreId(), $facts];
                $found[json_encode($key, JSON_THROW_ON_ERROR)] ??= [
                    'finding' => $finding,
                    'tree' => $snapshot['preview']['content']->getTree(),
                    'campaign' => $campaign,
                ];
            }
            foreach ($snapshot['reads'] as $storeId => $read) {
                $usual = $campaign === null || $regular === null ? null : $this->usual->of(
                    $read['guest'],
                    $snapshot['preview']['content']->getTree(),
                    $regular,
                    $storeId
                );
                $bars[] = $this->measures->of($read['guest'], $storeId, $campaign?->getId(), $usual);
            }
        }

        return [
            'found' => array_values($found),
            'bars' => array_values(array_filter($bars, static fn (?array $bar): bool => $bar !== null)),
        ];
    }

    /**
     * What is looked at: the menu as it is live, then as each campaign ahead makes it
     *
     * @param MenuInterface $menu
     * @param CourseShape $course
     * @param SnapshotShape $now
     * @return list<array{SnapshotShape, VersionInterface|null}>
     */
    private function looks(MenuInterface $menu, array $course, array $now): array
    {
        $live = $course['live'];
        $campaign = $live?->getKind() === VersionInterface::KIND_CAMPAIGN ? $live : null;
        $looks = [[$now, $campaign]];
        $ahead = [];
        foreach ($course['steps'] as $step) {
            $id = $step['version']->getId();
            if ($step['version']->getKind() === VersionInterface::KIND_CAMPAIGN && $id !== $campaign?->getId()) {
                $ahead[$id] ??= $step;
            }
        }
        foreach (array_slice($ahead, 0, self::CAMPAIGNS_AHEAD) as $step) {
            $snapshot = $this->menus->at($menu, array_keys($now['reads']), $step['at']);
            if ($snapshot !== null) {
                $looks[] = [$snapshot, $step['version']];
            }
        }

        return $looks;
    }

    /**
     * What the checks find wrong
     *
     * @param MenuInterface $menu
     * @param SnapshotShape $snapshot
     * @return list<FindingInterface>
     */
    private function findings(MenuInterface $menu, array $snapshot): array
    {
        $preview = $snapshot['preview'];
        $subject = $this->subjects->create(
            $menu->getId(),
            $preview['content'],
            array_keys($snapshot['reads']),
            $preview['token']
        );

        return array_values(array_filter(
            $this->checks->run($subject),
            static fn (FindingInterface $finding): bool => $finding->getTone() !== FindingTone::Ok
        ));
    }
}
