<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ReadsAnIslandPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * The module's pages share the admin area's glyphs in the island document.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorGlyphsTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;
    use ReadsAnIslandPage;

    /** @var string */
    protected $resource = AdminResources::VIEW;

    /** @var string */
    protected $uri = 'backend/hryvinskyi_mega_menu/editor/index';

    /** @var string */
    protected $httpMethod = HttpRequest::METHOD_GET;

    protected function setUp(): void
    {
        parent::setUp();
        $menu = ShopMenus::create('Offers', MenuInterface::PLACE_MANUAL, [1]);
        $this->uri .= '/id/' . $menu->getId();
        $this->newExchange();
        $this->httpRequest()->setMethod(HttpRequest::METHOD_GET);
    }

    public function testCampaignsChangesAndPhonesHaveDistinctDrawingsInTheIslandDocument(): void
    {
        $this->dispatch($this->uri);

        self::assertSame(200, $this->httpResponse()->getHttpResponseCode());
        $config = $this->element(
            $this->parse((string) $this->httpResponse()->getBody()),
            '//script[@data-role="mega-menu-editor-config"]'
        );
        $document = json_decode($config->textContent, true, 512, JSON_THROW_ON_ERROR);
        $icons = $this->at($document, 'kit', 'icons');
        $drawings = [];
        foreach ([
            'material-symbols-outlined' => [
                'add_circle', 'cached', 'campaign', 'mobile', 'swap_vert', 'tune',
                'view_timeline', 'layers', 'menu_open', 'edit', 'edit_note', 'arrow_forward',
                'event', 'info', 'expand_more', 'close', 'remove_circle',
            ],
            'material-symbols-filled' => ['warning', 'check_circle'],
        ] as $set => $names) {
            foreach ($names as $name) {
                $paths = $this->at($icons, $set, 'glyphs', $name);
                self::assertIsArray($paths, $set . '/' . $name);
                self::assertNotEmpty($paths, $name);
                foreach ($paths as $path) {
                    self::assertIsString($path);
                    self::assertNotSame('', trim($path), $name);
                }
                self::assertNotContains($paths, $drawings, $set . '/' . $name);
                $drawings[] = $paths;
            }
        }
    }
}
