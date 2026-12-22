<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\ExpiredDraftException;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\CheckedStoreViews;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftsInterface;

/**
 * The draft a screen kept for the preview, as the editor reads it back by its token
 *
 * A token that reads nothing for the menu is a draft that has gone. The draft is read for the store views its
 * placement names, or for those the menu serves when it names none (the placement the draft leaves as it is), in
 * that order; a store view the shop no longer has is left out.
 */
class KeptDraft
{
    /**
     * @param KeptDraftsInterface $drafts
     * @param MenuRepositoryInterface $menus
     * @param CheckedStoreViews $storeViews
     */
    public function __construct(
        private readonly KeptDraftsInterface $drafts,
        private readonly MenuRepositoryInterface $menus,
        private readonly CheckedStoreViews $storeViews
    ) {
    }

    /**
     * Read the draft kept under a token for a menu
     *
     * @param int $menuId
     * @param string $token
     * @return DraftContentInterface
     * @throws ExpiredDraftException When no draft of the menu is kept under the token
     */
    public function contentOf(int $menuId, string $token): DraftContentInterface
    {
        return $this->drafts->contentOf($token, $menuId) ?? throw new ExpiredDraftException(
            __('The draft kept for the preview has gone. Preview the draft again.')
        );
    }

    /**
     * Get the store views a kept draft is read for
     *
     * @param int $menuId
     * @param DraftContentInterface $draft
     * @return list<int> In the order the placement names them
     * @throws \Magento\Framework\Exception\NoSuchEntityException When the draft names no placement and the menu
     *         no longer exists
     */
    public function storeIdsOf(int $menuId, DraftContentInterface $draft): array
    {
        return $this->storeViews->among(
            $draft->getPlacement()?->getStoreIds() ?? $this->menus->get($menuId)->getStoreIds()
        );
    }
}
