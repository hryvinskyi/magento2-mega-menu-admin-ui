<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Model\Editor;

use Hryvinskyi\MegaMenu\Test\Integration\Fixture\Objects;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorDocument;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Magento\Cms\Api\PageRepositoryInterface;
use Magento\Cms\Model\Page;
use Magento\Store\Model\ScopeInterface;
use Magento\Store\Model\StoreManagerInterface;
use Magento\Store\Test\Fixture\Store as StoreFixture;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\Config;
use Magento\TestFramework\Fixture\DataFixtureBeforeTransaction;
use Magento\TestFramework\Fixture\DbIsolation;
use PHPUnit\Framework\TestCase;

#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorStoreViewsTest extends TestCase
{
    private const PAGE = 'mm-editor-about';

    #[
        DataFixtureBeforeTransaction(StoreFixture::class, ['code' => 'de', 'name' => 'Deutsch']),
        Config('general/locale/code', 'en_GB', ScopeInterface::SCOPE_STORE, 'default'),
        Config('general/locale/code', 'de_DE', ScopeInterface::SCOPE_STORE, 'de'),
    ]
    public function testTheEditorPairsEachStoreViewsLocaleAndDefaultFlagWithItsOwnLinkedPageTitle(): void
    {
        $shop = Objects::get(StoreManagerInterface::class);
        $english = (int) $shop->getStore('default')->getId();
        $german = (int) $shop->getStore('de')->getId();
        $this->aboutPage($english, 'About us');
        $this->aboutPage($german, 'Über uns');

        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_MANUAL, [$english, $german]);
        $tree = Objects::get(TreeParserInterface::class)->parse(json_encode([
            'v' => 1,
            'kids' => [['id' => 'i_about', 'k' => 'item', 'link' => ['k' => 'cms', 'id' => self::PAGE]]],
        ], JSON_THROW_ON_ERROR));
        ShopMenus::saveDraft($menu->getId(), $tree);

        $document = Objects::get(EditorDocument::class)->build($menu->getId());
        $stores = array_column($document['stores'], null, 'id');
        $titles = array_column($document['linked'], 'name', 'storeId');
        self::assertSame('Deutsch', $stores[$german]['name']);
        self::assertSame(
            ['en_GB', true, 'About us'],
            [$stores[$english]['locale'], $stores[$english]['isDefault'], $titles[$english]]
        );
        self::assertSame(
            ['de_DE', false, 'Über uns'],
            [$stores[$german]['locale'], $stores[$german]['isDefault'], $titles[$german]]
        );
    }

    private function aboutPage(int $storeId, string $title): void
    {
        $page = Objects::create(Page::class);
        $page->setStoreId($storeId);
        $page->setIdentifier(self::PAGE);
        $page->setTitle($title);
        $page->setIsActive(true);
        Objects::get(PageRepositoryInterface::class)->save($page);
    }
}
