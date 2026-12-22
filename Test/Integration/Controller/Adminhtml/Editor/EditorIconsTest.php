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
 * The icons a person chooses from, through their address, out of the icon sets the shop ships
 *
 * Seeing the module is enough to read them; the parent class adds the access tests, so an admin without that
 * permission is refused.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorIconsTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const ICONS = 'backend/hryvinskyi_mega_menu/editor/icons';

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::ICONS;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_GET;

    public function testTheIconsOfAShippedSetAreFoundByWordsWithTheirDrawings(): void
    {
        $answer = $this->read(self::ICONS . '/id/1/set/lucide/words/house/offset/0');

        self::assertSame(
            ['0 0 24 24', 'none', 'house'],
            [
                $this->at($answer, 'viewBox'),
                $this->at($answer, 'attributes', 'fill'),
                $this->at($answer, 'icons', 0, 'name'),
            ]
        );
        self::assertIsString($this->at($answer, 'icons', 0, 'paths', 0));
    }

    public function testASetTheShopDoesNotOfferIsRefusedWithItsMember(): void
    {
        self::assertSame(
            ['error' => 'set'],
            $this->read(self::ICONS . '/id/1/set/none-such/words/house/offset/0', 400)
        );
    }
}
