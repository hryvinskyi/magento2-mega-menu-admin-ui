<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * The address of the preview of a "View as" choice, through its address: the storefront's signed address of the
 * draft rendered as a visit of the customer group, on the day, to the page the body names; a customer group the shop
 * does not have is refused with the member that names it
 *
 * Seeing the module is enough to ask; the parent class adds the access tests, so an admin without that permission is
 * refused.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorPreviewAddressTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const PREVIEW_ADDRESS = 'backend/hryvinskyi_mega_menu/editor/previewAddress';
    private const DEFAULT_STORE_VIEW = 1;
    private const GENERAL = 1;
    private const NO_SUCH_GROUP = 9999;
    private const BAD_REQUEST = 400;

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::PREVIEW_ADDRESS;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_POST;

    public function testTheAddressIsTheStorefrontsSignedAddressOfTheChosenVisit(): void
    {
        $answer = $this->ask(self::GENERAL);
        $address = $this->at($answer, 'address');
        self::assertIsString($address, (string) json_encode($answer));
        parse_str((string) parse_url($address, PHP_URL_QUERY), $query);

        self::assertSame(
            [(string) self::GENERAL, '2026-12-24', 'cart'],
            [$query['group'] ?? null, $query['day'] ?? null, $query['page'] ?? null],
            $address
        );
        self::assertNotSame('', $query['sig'] ?? '', $address);
    }

    public function testACustomerGroupTheShopDoesNotHaveIsRefusedWithTheMemberThatNamesIt(): void
    {
        self::assertSame(['error' => 'groupId'], $this->ask(self::NO_SUCH_GROUP, self::BAD_REQUEST));
    }

    /**
     * Ask the address of a visit of the group to the cart on Christmas Eve, in the default store view
     *
     * @param int $groupId
     * @param int $status
     * @return array<mixed>
     */
    private function ask(int $groupId, int $status = 200): array
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);

        return $this->post(
            self::PREVIEW_ADDRESS . '/id/' . $menu->getId(),
            ['storeId' => self::DEFAULT_STORE_VIEW, 'groupId' => $groupId, 'day' => '2026-12-24', 'page' => 'cart'],
            $status
        );
    }
}
