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
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftsInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\DraftContentFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * Who is in the bar of the draft on the editor's screen, through its address: the draft is the one the screen kept
 * for the preview, named by its token, and each store view it serves answers, for each customer group, the tops the
 * storefront leaves out of that group's bar today and why
 *
 * Seeing the module is enough to ask; the parent class adds the access tests, so an admin without that permission is
 * refused.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorBarPartsTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const BAR_PARTS = 'backend/hryvinskyi_mega_menu/editor/barParts';
    private const DEFAULT_STORE_VIEW = 1;
    private const GUESTS = 0;
    private const GENERAL = 1;

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::BAR_PARTS;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_GET;

    public function testEachStoreViewOfAKeptDraftAnswersTheTopsEachGroupsBarLeavesOutAndWhy(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        $token = $this->keep($menu->getId(), [
            ['id' => 'i_bags', 'k' => 'item', 't' => ['*' => 'Bags'], 'link' => ['k' => 'url', 'u' => '/bags']],
            [
                'id' => 'i_trade',
                'k' => 'item',
                't' => ['*' => 'Trade'],
                'link' => ['k' => 'url', 'u' => '/trade'],
                'cond' => [
                    'type' => 'mega_menu/combine',
                    'aggregator' => 'all',
                    'conditions' => [[
                        'type' => 'customer_group',
                        'attribute' => null,
                        'operator' => '==',
                        'value' => (string) self::GENERAL,
                    ]],
                ],
            ],
        ]);

        $stores = $this->at($this->read(self::BAR_PARTS . '/id/' . $menu->getId() . '/draft/' . $token), 'stores');
        self::assertIsArray($stores);
        $groups = $this->at($stores, 0, 'groups');
        self::assertIsArray($groups);
        $leftOut = array_column($groups, 'leftOut', 'group');

        self::assertSame(
            [
                'store views' => [self::DEFAULT_STORE_VIEW],
                'guests' => [['part' => 'i_trade', 'reason' => 'rule']],
                'general' => [],
            ],
            [
                'store views' => array_column($stores, 'storeId'),
                'guests' => $leftOut[self::GUESTS] ?? null,
                'general' => $leftOut[self::GENERAL] ?? null,
            ]
        );
    }

    /**
     * Keep a draft of a menu for the preview, as the editor's screen keeps it, its Design the saved draft's
     *
     * @param int $menuId
     * @param list<array<string, mixed>> $kids The bar, as the stored tree holds it
     * @return string The token it is kept under
     */
    private function keep(int $menuId, array $kids): string
    {
        $tree = $this->service(TreeParserInterface::class)->parse(
            (string) json_encode(['v' => 1, 'kids' => $kids], JSON_THROW_ON_ERROR)
        );
        $design = $this->service(MenuVersionsInterface::class)->draftOf($menuId)->getDesign();
        self::assertNotNull($design);

        return $this->service(KeptDraftsInterface::class)->keep(
            $menuId,
            $this->service(DraftContentFactoryInterface::class)->create($tree, $design)
        );
    }

    /**
     * A service of the real container
     *
     * @template T of object
     * @param class-string<T> $type
     * @return T
     */
    private function service(string $type): object
    {
        $service = Bootstrap::getObjectManager()->get($type);
        self::assertInstanceOf($type, $service);

        return $service;
    }
}
