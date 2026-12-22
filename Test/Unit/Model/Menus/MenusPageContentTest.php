<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\AdminUi\Api\Page\KeyedAdminUrlInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenusDocument;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenusPageContent;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Magento\Framework\App\RequestInterface;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

class MenusPageContentTest extends TestCase
{
    public function testAnInitialReadFailureLeavesThePageAvailableForRetryWithItsStoreViewsAndTheirThemes(): void
    {
        $document = $this->createStub(MenusDocument::class);
        $document->method('build')->willThrowException(new \RuntimeException('Read failed'));
        $english = ['id' => 1, 'name' => 'English', 'theme' => 'Linen-based'];
        $storeViews = $this->createStub(StoreViews::class);
        $storeViews->method('all')->willReturn([1 => $english]);
        $content = new MenusPageContent(
            $this->createStub(KeyedAdminUrlInterface::class),
            $document,
            $storeViews,
            $this->createStub(RequestInterface::class),
            $this->createStub(LoggerInterface::class)
        );

        self::assertSame(['unavailable' => true, 'stores' => [$english]], $content->getData());
    }
}
