<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * What the drawer that publishes checks the stored draft with: the editor's own module, page and draft
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class VersionsReviewTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const ADDRESS = 'backend/hryvinskyi_mega_menu/versions/review';

    /**
     * @var string
     */
    protected $resource = AdminResources::PUBLISH;

    /**
     * @var string
     */
    protected $uri = self::ADDRESS;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_POST;

    /**
     * The access tests of the parent class dispatch this address as a POST, which the admin refuses without the
     * session's form key; what they read is the permission, so they are given one
     *
     * @return void
     */
    protected function setUp(): void
    {
        parent::setUp();

        $this->httpRequest()->setQueryValue('form_key', $this->formKey());
    }

    public function testTheStoredDraftComesWithTheEditorsPageAndTheTokenItsChecksReadItUnder(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [1]);
        ShopMenus::draft($menu->getId(), ['Bags' => []]);

        $answer = $this->post(self::ADDRESS . '/id/' . $menu->getId(), []);

        $module = $this->at($answer, 'module');
        self::assertIsString($module);
        self::assertStringEndsWith('/Hryvinskyi_MegaMenuAdminUi/js/admin-pages/editor.js', $module);
        self::assertSame($menu->getId(), $this->at($answer, 'page', 'data', 'menu', 'id'));
        $tree = $this->at($answer, 'draft', 'tree');
        self::assertIsString($tree);
        self::assertStringContainsString('Bags', $tree);
        $token = $this->at($answer, 'token');
        self::assertIsString($token);
        $checked = $this->read(
            'backend/hryvinskyi_mega_menu/editor/checks/id/' . $menu->getId() . '/draft/' . $token
        );
        self::assertArrayHasKey('findings', $checked, 'the token opens the draft the checks read');
    }
}
