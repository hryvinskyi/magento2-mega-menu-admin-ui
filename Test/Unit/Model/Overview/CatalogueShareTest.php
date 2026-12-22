<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenu\Model\Tree\Tree;
use Hryvinskyi\MegaMenu\Test\Unit\Fake\CheckFixture;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\CatalogueShare;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenSubmenuInterface;
use PHPUnit\Framework\TestCase;

/**
 * What of a menu changes by itself when the catalogue does, among the items a visitor is shown
 */
class CatalogueShareTest extends TestCase
{
    private const CATEGORY = ['link' => ['k' => 'cat', 'id' => 12]];
    private const TYPED = ['t' => ['*' => 'Typed'], 'link' => ['k' => 'cat', 'id' => 12]];

    public function testNamesSubcategoriesAndProductsAreToldApart(): void
    {
        $parts = [
            CheckFixture::part('bags', 'item', self::CATEGORY, [
                CheckFixture::part('col', 'col', [], [
                    CheckFixture::part('kinds', 'cats', ['root' => ['k' => 'root']]),
                ]),
            ]),
            CheckFixture::part('small', 'item', self::TYPED + ['sub' => 'tabs', 'src' => ['k' => 'root']]),
            CheckFixture::part('gifts', 'item', self::TYPED, [
                CheckFixture::part('picks', 'products', ['cat' => ['k' => 'root'], 'src' => 'new', 'n' => 2]),
            ]),
        ];

        self::assertSame(
            ['bar' => 0, 'names' => true, 'under' => ['BAGS', 'SMALL'], 'products' => true],
            $this->share($parts, ['bags' => true, 'small' => true, 'gifts' => true])
        );
        self::assertSame(
            ['bar' => 0, 'names' => false, 'under' => [], 'products' => true],
            $this->share($parts, ['gifts' => true]),
            'An item the visitor is not shown says nothing about the menu.'
        );
        self::assertSame(
            ['bar' => 0, 'names' => false, 'under' => [], 'products' => false],
            $this->share($parts, ['small' => false]),
            'A list of categories that has nothing to show opens nothing.'
        );
    }

    public function testEveryItemACategoryGroupPutsInTheBarIsCounted(): void
    {
        $group = CheckFixture::part('all', 'cats', ['root' => ['k' => 'root']]);
        $share = (new CatalogueShare())->of(new Tree([$group]), $this->menu([
            $this->entry('all', 'Bags', false),
            $this->entry('all', 'Shoes', false),
        ]));

        self::assertSame(2, $share['bar']);
    }

    /**
     * @param list<PartInterface> $parts
     * @param array<string, bool> $shown Part id of an item in the bar → whether anything opens under it
     * @return array{bar: int, names: bool, under: list<string>, products: bool}
     */
    private function share(array $parts, array $shown): array
    {
        $entries = [];
        foreach ($shown as $id => $opens) {
            $entries[] = $this->entry($id, strtoupper($id), $opens);
        }

        return (new CatalogueShare())->of(new Tree($parts), $this->menu($entries));
    }

    /**
     * @param string $part
     * @param string $title
     * @param bool $opens
     * @return WrittenEntryInterface
     */
    private function entry(string $part, string $title, bool $opens): WrittenEntryInterface
    {
        return $this->createConfiguredStub(WrittenEntryInterface::class, [
            'getPartId' => $part,
            'getTitle' => $title,
            'getSubmenu' => $opens ? $this->createStub(WrittenSubmenuInterface::class) : null,
        ]);
    }

    /**
     * @param list<WrittenEntryInterface> $entries
     * @return WrittenMenuInterface
     */
    private function menu(array $entries): WrittenMenuInterface
    {
        return $this->createConfiguredStub(WrittenMenuInterface::class, ['getEntries' => $entries]);
    }
}
