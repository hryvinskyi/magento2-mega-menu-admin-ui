<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Magento\Cms\Api\Data\PageInterface;
use Magento\Cms\Api\PageRepositoryInterface;
use Magento\Framework\Api\SearchCriteriaBuilder;

/**
 * Why a store view does not show a page
 *
 * A page made for the store view comes before one made for every store view, as it does for a visitor.
 *
 * @phpstan-import-type TargetShape from LinkedTargetInterface
 */
class LinkedPage implements LinkedTargetInterface
{
    private const STORE = 'store_id';
    private const EVERY_STORE_VIEW = 0;

    /**
     * @param PageRepositoryInterface $pages
     * @param SearchCriteriaBuilder $criteria
     */
    public function __construct(
        private readonly PageRepositoryInterface $pages,
        private readonly SearchCriteriaBuilder $criteria
    ) {
    }

    /**
     * @inheritDoc
     */
    public function of(string $reference, int $storeId): array
    {
        $own = $this->page($reference, $storeId) ?? $this->page($reference, self::EVERY_STORE_VIEW);
        $page = $own ?? $this->page($reference, null);
        $state = match (true) {
            $page === null => self::GONE,
            $own !== null && !$own->isActive() => self::OFF,
            default => self::ABSENT,
        };

        return ['state' => $state, 'name' => (string)$page?->getTitle(), 'switched' => $reference];
    }

    /**
     * The page an address leads to, switched on or off
     *
     * @param string $identifier
     * @param int|null $storeId Null for a page of any store view
     * @return PageInterface|null
     */
    private function page(string $identifier, ?int $storeId): ?PageInterface
    {
        $criteria = $this->criteria->addFilter(PageInterface::IDENTIFIER, $identifier);
        if ($storeId !== null) {
            $criteria->addFilter(self::STORE, $storeId);
        }
        foreach ($this->pages->getList($criteria->create())->getItems() as $page) {
            return $page;
        }

        return null;
    }
}
