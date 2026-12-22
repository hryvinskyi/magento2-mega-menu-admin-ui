<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\RefusedPlacementException;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidDesignException;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;
use Hryvinskyi\MegaMenuApi\Api\Exception\MenuRefusedException;
use Hryvinskyi\MegaMenuApi\Api\Exception\StaleDraftException;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionEditingInterface;
use Magento\Framework\Exception\AuthenticationException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * Saving the draft of one menu as the signed-in admin, against the revision the editor read it at
 *
 * The editor sends everything the draft holds at once — the tree, the Design and the placement — and they are
 * stored as one draft. Holds no rule of any of them: the draft is read by DraftContentReader, which refuses a tree or
 * a Design with the path of the fault before anything is stored, and the engine checks the placement and decides
 * whether the revision is still the draft's. The revision is always
 * carried: the screen saves by itself, so a save that left it out would silently overwrite whatever another admin
 * had saved meanwhile. A placement the engine refuses is reported as the editor's own refused placement, so its
 * answer is told apart from the refusals the menus page meets.
 *
 * Saving a draft changes nothing a visitor sees: no menu is written for a store view and no cached page is thrown
 * away. A menu never published takes the saved placement at once, which a visitor does not see either, since such a
 * menu shows nowhere. The answer is the revision the next save must name and the headers a publish would now take,
 * which follow the placement just saved.
 *
 * @phpstan-import-type TakeoverShape from HeaderTakeover
 */
class DraftWrites
{
    /**
     * @param VersionEditingInterface $editing
     * @param DraftContentReader $reader
     * @param HeaderTakeover $headers
     * @param SignedInAdmin $admin
     */
    public function __construct(
        private readonly VersionEditingInterface $editing,
        private readonly DraftContentReader $reader,
        private readonly HeaderTakeover $headers,
        private readonly SignedInAdmin $admin
    ) {
    }

    /**
     * Save a menu's draft
     *
     * @param int $menuId
     * @param string $tree The tree in the stored form the engine prints and reads
     * @param array<array-key, mixed> $design The Design in the stored form the engine reads
     * @param array{place: string, storeIds: list<int>} $placement Where the menu is shown, and its store views
     * @param int $revision The revision the editor read the draft at
     * @return array{revision: int, headers: list<TakeoverShape>} The revision the next save must name, and the
     *     headers a publish would take with the menu that holds each now
     * @throws InvalidTreeException When the engine refuses the tree, naming the place of the fault
     * @throws InvalidDesignException When the engine refuses the Design, naming the path of the value
     * @throws RefusedPlacementException When the engine refuses the placement, naming the path of the value
     * @throws StaleDraftException When the draft no longer holds the revision given; nothing is stored
     * @throws NoSuchEntityException When no menu has the id
     * @throws AuthenticationException When no admin is signed in
     */
    public function save(int $menuId, string $tree, array $design, array $placement, int $revision): array
    {
        $content = $this->reader->read($tree, $design, $placement);
        try {
            $saved = $this->editing->saveDraft($menuId, $content, $this->admin->userName(), $revision);
        } catch (MenuRefusedException $refusal) {
            throw new RefusedPlacementException(
                __('The engine refused where menu %1 is placed.', $menuId),
                $refusal->getPath(),
                $refusal
            );
        }

        return ['revision' => $saved->getRevision(), 'headers' => $this->headers->of($menuId)];
    }
}
