<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedChanges;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedVersion;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DesignAndPlacement;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditedVersions;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\PublishingOutlookInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * The versions of a menu as the Versions page lists them, newest first, and what each changes
 *
 * A draft that would change nothing of what is live is no version of the list: there is nothing in it to publish or
 * to compare. It is still named with its revision, since a restore replaces it. The first draft of a menu never
 * published is listed, because everything in it is new.
 *
 * What a version is compared with is what a person would ask about it: the draft with the published version in
 * effect, a campaign with the menu it lies over, both measured as the editor measures them; and a published version
 * nobody left a note on with the one kept before it, so its changes can stand where the note would. The changes are
 * listed beside the versions, each naming its version, so the document stays within the depth an island's document
 * may have.
 *
 * @phpstan-import-type PlacementShape from DesignAndPlacement
 * @phpstan-import-type MomentShape from Moments
 * @phpstan-import-type ChangesShape from DescribedChanges
 * @phpstan-import-type FieldChangeShape from DescribedChanges
 * @phpstan-import-type OpenedShape from EditedVersions
 * @phpstan-type ComparedShape array{with: int|null, changes: ChangesShape, trees: array<int, TreeInterface>}
 * @phpstan-type ListedShape array{
 *     id: int,
 *     kind: string,
 *     name: string,
 *     startsAt: MomentShape|null,
 *     endsAt: MomentShape|null,
 *     revision: int,
 *     note: string,
 *     number: int|null,
 *     liveFrom: MomentShape|null,
 *     savedAt: MomentShape,
 *     savedBy: string,
 *     restoredFrom: int|null,
 *     comparedWith: int|null
 * }
 * @phpstan-type TimelineShape array{
 *     draft: array{version: int, revision: int},
 *     liveVersion: int|null,
 *     versions: list<ListedShape>,
 *     changes: list<array{
 *         version: int,
 *         kind: string,
 *         partId: string,
 *         holderId: string,
 *         position: int,
 *         fields: list<FieldChangeShape>
 *     }>,
 *     designChanges: list<array{version: int, field: string, before: string|null, after: string|null}>,
 *     placementChanged: bool,
 *     placement: PlacementShape,
 *     trees: array<int, TreeInterface>
 * }
 */
class Timeline
{
    private const NO_CHANGES = ['tree' => [], 'design' => []];

    /**
     * @param MenuVersionsInterface $versions
     * @param EditedVersions $edited
     * @param DescribedVersion $described
     * @param DescribedChanges $changes
     * @param DesignAndPlacement $designs
     * @param Moments $moments
     * @param PublishingOutlookInterface $outlook
     */
    public function __construct(
        private readonly MenuVersionsInterface $versions,
        private readonly EditedVersions $edited,
        private readonly DescribedVersion $described,
        private readonly DescribedChanges $changes,
        private readonly DesignAndPlacement $designs,
        private readonly Moments $moments,
        private readonly PublishingOutlookInterface $outlook
    ) {
    }

    /**
     * List the versions of a menu
     *
     * @param MenuInterface $menu
     * @return TimelineShape The trees are the draft's, the live version's, and those of every version compared and
     *     of what it is compared with, by version id; the placement is where the draft puts the menu
     * @throws NoSuchEntityException When the menu has no draft, which no menu of the shop is without
     * @throws LocalizedException When a version holds nothing the page can show
     */
    public function of(MenuInterface $menu): array
    {
        $versions = $this->versions->listOf($menu->getId());
        $live = $this->versions->regularInEffect($menu->getId());
        $draft = $this->versions->draftOf($menu->getId());
        $opened = $this->edited->open($menu, $draft->getId());
        $placementChanged = $live !== null && $this->outlook->movesMenu($live, $draft, $menu);
        $isListed = $live === null || $placementChanged || $opened['changes'] !== self::NO_CHANGES;

        $trees = [$draft->getId() => $opened['tree']] + $this->treeOf($live);
        $listed = [];
        $treeChanges = [];
        $designChanges = [];
        foreach ($versions as $version) {
            $id = $version->getId();
            if ($id === $draft->getId() && !$isListed) {
                continue;
            }
            $compared = $version->getKind() === VersionInterface::KIND_REGULAR
                ? $this->withTheOneBefore($version, $versions)
                : $this->withItsGround($id === $draft->getId() ? $opened : $this->edited->open($menu, $id), $id);
            $trees += $compared['trees'];
            $listed[] = $this->listed($version) + ['comparedWith' => $compared['with']];
            foreach ($compared['changes']['tree'] as $change) {
                $treeChanges[] = ['version' => $id] + $change;
            }
            foreach ($compared['changes']['design'] as $change) {
                $designChanges[] = ['version' => $id] + $change;
            }
        }

        return [
            'draft' => ['version' => $draft->getId(), 'revision' => $draft->getRevision()],
            'liveVersion' => $live?->getId(),
            'versions' => $listed,
            'changes' => $treeChanges,
            'designChanges' => $designChanges,
            'placementChanged' => $placementChanged,
            'placement' => $opened['placement'],
            'trees' => $trees,
        ];
    }

    /**
     * Compare the draft or a campaign with the version it is measured from, as the editor opened it
     *
     * @param OpenedShape $opened
     * @param int $id
     * @return ComparedShape Compared with nothing for the first draft of a menu, which is its own ground
     */
    private function withItsGround(array $opened, int $id): array
    {
        $ground = $opened['campaignBase'];

        return $ground->getId() === $id
            ? ['with' => null, 'changes' => self::NO_CHANGES, 'trees' => [$id => $opened['tree']]]
            : [
                'with' => $ground->getId(),
                'changes' => $opened['changes'],
                'trees' => [$id => $opened['tree']] + $this->treeOf($ground),
            ];
    }

    /**
     * Compare a published version nobody left a note on with the published version kept before it
     *
     * @param VersionInterface $version
     * @param list<VersionInterface> $versions Every version of the menu
     * @return ComparedShape Compared with nothing when it has a note, or none is kept before it
     */
    private function withTheOneBefore(VersionInterface $version, array $versions): array
    {
        $before = $version->getNote() === '' ? $this->keptBefore($version, $versions) : null;
        $tree = $version->getTree();
        if ($before === null || $tree === null) {
            return ['with' => null, 'changes' => self::NO_CHANGES, 'trees' => []];
        }

        return [
            'with' => $before->getId(),
            'changes' => $this->changes->of(
                $before->getTree(),
                $tree,
                $this->designs->designOf($before),
                $this->designs->designOf($version)
            ),
            'trees' => $this->treeOf($before) + $this->treeOf($version),
        ];
    }

    /**
     * The published version with the highest number below another's
     *
     * @param VersionInterface $version
     * @param list<VersionInterface> $versions
     * @return VersionInterface|null Null when none is kept
     */
    private function keptBefore(VersionInterface $version, array $versions): ?VersionInterface
    {
        $before = null;
        foreach ($versions as $other) {
            if ($other->getKind() === VersionInterface::KIND_REGULAR
                && $other->getNumber() < $version->getNumber()
                && ($before === null || $other->getNumber() > $before->getNumber())
            ) {
                $before = $other;
            }
        }

        return $before;
    }

    /**
     * The tree of a version, by the version's id
     *
     * @param VersionInterface|null $version
     * @return array<int, TreeInterface> Empty for no version, and for a campaign, which holds no tree of its own
     */
    private function treeOf(?VersionInterface $version): array
    {
        $tree = $version?->getTree();

        return $version === null || $tree === null ? [] : [$version->getId() => $tree];
    }

    /**
     * A version as the list names it
     *
     * @param VersionInterface $version
     * @return array{
     *     id: int, kind: string, name: string, startsAt: MomentShape|null, endsAt: MomentShape|null, revision: int,
     *     note: string, number: int|null, liveFrom: MomentShape|null, savedAt: MomentShape, savedBy: string,
     *     restoredFrom: int|null
     * }
     */
    private function listed(VersionInterface $version): array
    {
        return $this->described->of($version) + [
            'number' => $version->getNumber(),
            'liveFrom' => $this->moments->ofMaybe($version->getLiveFrom()),
            'savedAt' => $this->moments->of($version->getSavedAt()),
            'savedBy' => $version->getSavedBy(),
            'restoredFrom' => $version->getRestoredFrom(),
        ];
    }
}
