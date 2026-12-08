<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Editing\CategoryGroupEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\CategoryGroupViewInterface;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * A category group of a menu's draft as the screen that edits it reads it, for one store view
 *
 * Every subcategory the group considers travels, those it leaves out among them, each with the rule that leaves it
 * out — empty for one the menu prints — so the screen says which are left out and why without knowing a rule of
 * the engine. This module knows nothing of the catalogue: the names, the order and the rules all come through a
 * contract of the engine.
 *
 * @phpstan-type EntryShape array{category: int, title: string, own: string, badge: string, leftOut: string}
 * @phpstan-type ViewShape array{entries: list<EntryShape>}
 */
class GroupView
{
    /**
     * @param CategoryGroupViewInterface $groups
     */
    public function __construct(private readonly CategoryGroupViewInterface $groups)
    {
    }

    /**
     * The subcategories a category group of a menu's draft considers, in the catalogue's order
     *
     * @param int $menuId
     * @param string $partId
     * @param int $storeId
     * @return ViewShape
     * @throws NoSuchEntityException When the draft holds no category group of that identifier
     */
    public function of(int $menuId, string $partId, int $storeId): array
    {
        return [
            'entries' => array_map(
                static function (CategoryGroupEntryInterface $entry): array {
                    $reason = $entry->getLeftOutBy();

                    return [
                        'category' => $entry->getCategoryId(),
                        'title' => $entry->getTitle(),
                        'own' => $entry->getOwnTitle(),
                        'badge' => $entry->getBadge(),
                        'leftOut' => $reason === null ? '' : $reason->value,
                    ];
                },
                $this->groups->of($menuId, $partId, $storeId)
            ),
        ];
    }
}
