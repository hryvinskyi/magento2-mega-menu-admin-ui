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
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\PublishingScheduleInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * Taking away a publish that waits for its time, from the editor's address: the menu is left with none waiting
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorPublishCancelTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const ADDRESS = 'backend/hryvinskyi_mega_menu/editor/publishCancel';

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

    public function testThePublishThatWaitsForItsTimeIsTakenAway(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [1]);
        ShopMenus::draft($menu->getId(), ['Bags' => []]);
        $schedule = Bootstrap::getObjectManager()->get(PublishingScheduleInterface::class);
        self::assertInstanceOf(PublishingScheduleInterface::class, $schedule);
        $schedule->publishAt(
            $menu->getId(),
            new \DateTimeImmutable('2099-03-02 10:30:00', new \DateTimeZone('UTC')),
            ShopMenus::ACTOR
        );

        $answer = $this->post(self::ADDRESS . '/id/' . $menu->getId(), []);

        self::assertSame(['pending' => null], $answer);
        self::assertNull($schedule->pendingOf($menu->getId()));
    }
}
