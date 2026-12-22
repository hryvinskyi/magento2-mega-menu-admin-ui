<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Overview\LinkedPage;
use Magento\Cms\Api\Data\PageInterface;
use Magento\Cms\Api\Data\PageSearchResultsInterface;
use Magento\Cms\Api\PageRepositoryInterface;
use Magento\Framework\Api\SearchCriteria;
use Magento\Framework\Api\SearchCriteriaBuilder;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Why a store view does not show a page a menu links to
 */
class LinkedPageTest extends TestCase
{
    /** Each page: its address, the store view it is for (0 for every one), its title, whether it is switched on */
    private const PAGES = [
        ['care', 0, 'Care guide', false], ['terms', 2, 'Terms', true], ['imprint', 1, 'Imprint', false],
        ['imprint', 0, 'Imprint for all', true],
    ];

    /**
     * @return array<string, array{string, array{state: string, name: string, switched: string}}>
     */
    public static function pages(): array
    {
        return [
            'switched off for every store view' => [
                'care', ['state' => 'off', 'name' => 'Care guide', 'switched' => 'care'],
            ],
            'the page of the store view itself comes before the one of every store view' => [
                'imprint', ['state' => 'off', 'name' => 'Imprint', 'switched' => 'imprint'],
            ],
            'for another store view only' => ['terms', ['state' => 'absent', 'name' => 'Terms', 'switched' => 'terms']],
            'deleted' => ['repairs', ['state' => 'gone', 'name' => '', 'switched' => 'repairs']],
        ];
    }

    /**
     * @param string $identifier
     * @param array{state: string, name: string, switched: string} $expected
     */
    #[DataProvider('pages')]
    public function testTheReasonIsReadFromThePagesOfTheShop(string $identifier, array $expected): void
    {
        $asked = [];
        $criteria = $this->createStub(SearchCriteriaBuilder::class);
        $criteria->method('addFilter')->willReturnCallback(
            static function (string $field, mixed $value) use (&$asked, $criteria): SearchCriteriaBuilder {
                $asked[$field] = $value;

                return $criteria;
            }
        );
        $criteria->method('create')->willReturn($this->createStub(SearchCriteria::class));
        $pages = $this->createStub(PageRepositoryInterface::class);
        $pages->method('getList')->willReturnCallback(function () use (&$asked): PageSearchResultsInterface {
            $found = array_filter(self::PAGES, static fn (array $page): bool => $page[0] === $asked['identifier']
                && (!isset($asked['store_id']) || $page[1] === $asked['store_id']));
            $asked = [];

            return $this->createConfiguredStub(PageSearchResultsInterface::class, ['getItems' => array_map(
                fn (array $page): PageInterface => $this->createConfiguredStub(
                    PageInterface::class,
                    ['getTitle' => $page[2], 'isActive' => $page[3]]
                ),
                $found
            )]);
        });

        self::assertSame($expected, (new LinkedPage($pages, $criteria))->of($identifier, 1));
    }
}
