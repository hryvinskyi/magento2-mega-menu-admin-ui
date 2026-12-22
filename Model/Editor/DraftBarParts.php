<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\ExpiredDraftException;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftMenuInterface;

/**
 * Who is in the bar of a draft a screen kept for the preview, in each store view it serves
 *
 * The draft is read once by its token, and written for each of its store views as the storefront would write it;
 * each store view answers, for each customer group, the tops that group's bar leaves out today and why.
 *
 * @phpstan-import-type GroupBarShape from BarParts
 * @phpstan-type StoreBarShape array{storeId: int, groups: list<GroupBarShape>}
 */
class DraftBarParts
{
    /**
     * @param KeptDraft $keptDraft
     * @param KeptDraftMenuInterface $menus
     * @param BarParts $barParts
     */
    public function __construct(
        private readonly KeptDraft $keptDraft,
        private readonly KeptDraftMenuInterface $menus,
        private readonly BarParts $barParts
    ) {
    }

    /**
     * Answer who is in the bar of the draft kept under a token, store view by store view
     *
     * @param int $menuId
     * @param string $token
     * @return array{stores: list<StoreBarShape>}
     * @throws ExpiredDraftException When no draft of the menu is kept under the token, or it went while it was read
     * @throws \Magento\Framework\Exception\NoSuchEntityException When the menu no longer exists
     * @throws \Magento\Framework\Exception\LocalizedException When the customer groups cannot be read
     * @throws \JsonException When a text of the draft cannot be encoded
     */
    public function of(int $menuId, string $token): array
    {
        $draft = $this->keptDraft->contentOf($menuId, $token);
        $stores = [];
        foreach ($this->keptDraft->storeIdsOf($menuId, $draft) as $storeId) {
            $menu = $this->menus->menuOf($token, $menuId, $storeId) ?? throw new ExpiredDraftException(
                __('The draft kept for the preview has gone. Preview the draft again.')
            );
            $stores[] = ['storeId' => $storeId, 'groups' => $this->barParts->of($draft->getTree(), $menu)];
        }

        return ['stores' => $stores];
    }
}
