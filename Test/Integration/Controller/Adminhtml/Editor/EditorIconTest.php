<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * One icon of a set with its drawing, through its address, out of the icon sets the shop ships
 *
 * Seeing the module is enough to read it; the parent class adds the access tests, so an admin without that
 * permission is refused.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorIconTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const ICON = 'backend/hryvinskyi_mega_menu/editor/icon';

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::ICON;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_GET;

    public function testAnIconOfAShippedSetIsAnsweredByItsNameWithItsDrawing(): void
    {
        $answer = $this->read(self::ICON . '/id/1/set/lucide/name/house');

        self::assertSame('house', $this->at($answer, 'icons', 0, 'name'));
        self::assertIsString($this->at($answer, 'icons', 0, 'paths', 0));
    }
}
