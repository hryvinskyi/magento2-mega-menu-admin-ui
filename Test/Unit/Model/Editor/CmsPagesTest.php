<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\CmsPages;
use Magento\Cms\Api\Data\PageInterface;
use Magento\Cms\Api\Data\PageSearchResultsInterface;
use Magento\Cms\Api\PageRepositoryInterface;
use Magento\Framework\Api\SearchCriteria;
use Magento\Framework\Api\SearchCriteriaBuilder;
use PHPUnit\Framework\TestCase;

/**
 * A rule names a CMS page by its identifier, so pages of several store views that share one are a single choice,
 * under the title of the first of them
 */
class CmsPagesTest extends TestCase
{
    public function testPagesThatShareAnIdentifierAreOneChoiceUnderTheFirstTitle(): void
    {
        $page = function (string $identifier, string $title): PageInterface {
            $page = $this->createStub(PageInterface::class);
            $page->method('getIdentifier')->willReturn($identifier);
            $page->method('getTitle')->willReturn($title);

            return $page;
        };
        $results = $this->createStub(PageSearchResultsInterface::class);
        $results->method('getItems')->willReturn([
            $page('about', 'About us'),
            $page('contact', 'Contact'),
            $page('about', 'Über uns'),
        ]);
        $repository = $this->createStub(PageRepositoryInterface::class);
        $repository->method('getList')->willReturn($results);
        $criteria = $this->createStub(SearchCriteriaBuilder::class);
        $criteria->method('create')->willReturn($this->createStub(SearchCriteria::class));

        self::assertSame(
            [['value' => 'about', 'label' => 'About us'], ['value' => 'contact', 'label' => 'Contact']],
            (new CmsPages($repository, $criteria))->all()
        );
    }
}
