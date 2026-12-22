<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Magento\Cms\Api\PageRepositoryInterface;
use Magento\Framework\Api\SearchCriteriaBuilder;
use Magento\Framework\Exception\LocalizedException;

/**
 * The CMS pages of the shop, each once, as a choice names them: by the identifier its address is made of, under its
 * title
 *
 * Pages of several store views may share an identifier; a rule names a page by its identifier, so they are one
 * choice, under the title of the first of them.
 *
 * @phpstan-type CmsPageShape array{value: string, label: string}
 */
class CmsPages
{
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
     * Every CMS page, each identifier once
     *
     * @return list<CmsPageShape>
     * @throws LocalizedException When the pages cannot be read
     */
    public function all(): array
    {
        $byIdentifier = [];
        foreach ($this->pages->getList($this->criteria->create())->getItems() as $page) {
            $identifier = (string)$page->getIdentifier();
            $byIdentifier[$identifier] ??= ['value' => $identifier, 'label' => (string)$page->getTitle()];
        }

        return array_values($byIdentifier);
    }
}
