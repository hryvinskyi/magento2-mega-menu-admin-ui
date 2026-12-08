<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ReadsAnIslandPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\KindDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\ReferenceDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\SubmenuDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\KindDescriptionsInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * The editor's page, rendered by the real admin: the island root with the document it reads at mount — which menu is
 * open, which draft of it is edited and the revision a save must name, the addresses of that menu's endpoints, and
 * what every kind of the shop says about itself — and what the page answers an admin who may not change menus, one
 * who may not see the module at all, and an address naming a menu the shop does not have
 *
 * Seeing the module opens the editor; changing the menu is a permission of its own, and the endpoints check it again.
 * The island's built file is not run here.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorPageTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;
    use ReadsAnIslandPage;

    private const PAGE = 'backend/hryvinskyi_mega_menu/editor/index';
    private const SAVE = 'backend/hryvinskyi_mega_menu/editor/save';
    private const ISLAND = 'mega-menu-editor';
    private const VIEW = 'Hryvinskyi_MegaMenu::view';
    private const MENUS = 'Hryvinskyi_MegaMenu::menus';
    private const DEFAULT_STORE_VIEW = 1;
    private const NO_ACCESS = 403;
    private const NOT_FOUND = 404;

    /** A bar of one item, titled */
    private const BAR = '{"v":1,"kids":[{"id":"i_bags","k":"item","t":{"*":"Luggage"},"link":{"k":"none"}}]}';

    /**
     * @var string
     */
    protected $resource = self::VIEW;

    /**
     * @var string
     */
    protected $uri = self::PAGE;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_GET;

    /**
     * The menu the editor is opened for; one per test, since the page is addressed by its id
     *
     * @var MenuInterface|null
     */
    private ?MenuInterface $menu = null;

    protected function setUp(): void
    {
        parent::setUp();
        $this->menu = ShopMenus::create(
            'Menu ' . substr(sha1($this->name()), 0, 8),
            MenuInterface::PLACE_HEADER,
            [self::DEFAULT_STORE_VIEW]
        );
        $this->uri = self::PAGE . '/id/' . $this->menu->getId();
    }

    public function testTheEditorOpensForTheMenuItsAddressNamesWithThatMenusOwnEndpoints(): void
    {
        $menu = $this->openMenu();

        $page = $this->islandPage($this->html(), self::ISLAND);

        self::assertSame(
            [
                'id' => $menu->getId(),
                'code' => $menu->getCode(),
                'name' => $menu->getName(),
                'storeIds' => [self::DEFAULT_STORE_VIEW],
            ],
            [
                'id' => $this->at($page, 'data', 'menu', 'id'),
                'code' => $this->at($page, 'data', 'menu', 'code'),
                'name' => $this->at($page, 'data', 'menu', 'name'),
                'storeIds' => $this->at($page, 'data', 'menu', 'storeIds'),
            ]
        );
        foreach (['load', 'save', 'search'] as $endpoint) {
            $address = $this->at($page, 'urls', $endpoint);
            self::assertIsString($address, $endpoint);
            self::assertStringContainsString('/editor/' . $endpoint . '/id/' . $menu->getId() . '/', $address);
        }
        self::assertStringContainsString('Hryvinskyi_MegaMenuAdminUi/js/admin-pages/editor', $this->html());
    }

    public function testEveryKindOfTheShopIsCarriedWithTheFieldsAndTheChoicesItDescribes(): void
    {
        $this->openMenu();
        $kinds = $this->shopKinds();

        $data = $this->at($this->islandPage($this->html(), self::ISLAND), 'data');

        self::assertSame(
            [
                array_map(
                    static fn (KindDescriptionInterface $kind): string => $kind->getCode(),
                    $kinds->parts()
                ),
                array_map(
                    static fn (SubmenuDescriptionInterface $shape): string => $shape->getCode(),
                    $kinds->submenus()
                ),
                array_map(
                    static fn (ReferenceDescriptionInterface $kind): string => $kind->getCode(),
                    $kinds->references()
                ),
            ],
            [
                $this->codes($this->at($data, 'partKinds')),
                $this->codes($this->at($data, 'submenuShapes')),
                $this->codes($this->at($data, 'referenceKinds')),
            ]
        );
        $banner = $this->kind($this->at($data, 'partKinds'), 'banner');
        self::assertSame(
            [['', 'img', 'record'], ['img', 'file', 'text'], ['img', 'w', 'number'], ['img', 'h', 'number']],
            array_slice($this->places($this->at($banner, 'fields')), 0, 4),
            (string) json_encode($this->at($banner, 'fields'))
        );
        $item = $this->kind($this->at($data, 'partKinds'), 'item');
        self::assertContains('mega', $this->offered($this->at($item, 'choices'), 'sub'));
    }

    public function testTheDocumentCarriesASignedPreviewAddressForTheStoreViewTheMenuIsEditedFor(): void
    {
        $menu = $this->openMenu();

        $previews = $this->at($this->islandPage($this->html(), self::ISLAND), 'data', 'previews');

        self::assertIsArray($previews);
        self::assertCount(1, $previews, 'a menu placed in one store view has one preview address');
        self::assertSame(self::DEFAULT_STORE_VIEW, $this->at($previews, 0, 'storeId'));
        $address = $this->at($previews, 0, 'address');
        self::assertIsString($address);
        parse_str((string)parse_url($address, PHP_URL_QUERY), $query);
        self::assertSame((string)$menu->getId(), $query['menu'] ?? null, $address);
        self::assertNotSame('', $query['sig'] ?? '', $address);
    }

    public function testTheRevisionTheDocumentCarriesIsTheOneASaveOfTheDraftMustName(): void
    {
        $menu = $this->openMenu();
        $revision = $this->at($this->islandPage($this->html(), self::ISLAND), 'data', 'draft', 'revision');
        self::assertIsInt($revision);

        $saved = $this->post(self::SAVE . '/id/' . $menu->getId(), ['tree' => self::BAR, 'revision' => $revision]);

        self::assertSame($revision + 1, $this->at($saved, 'revision'));
        self::assertSame(['Luggage'], ShopMenus::draftBar($menu->getId()));
    }

    public function testAnAdminWhoMayNotChangeMenusOpensTheEditorAndIsToldTheyMayNotChangeIt(): void
    {
        $this->deny(self::MENUS);
        $this->openMenu();

        $page = $this->islandPage($this->html(), self::ISLAND);

        self::assertFalse($this->at($page, 'data', 'may', 'change'));
    }

    public function testAnAdminWhoMayNotSeeTheModuleIsRefusedAndNoDocumentIsPrinted(): void
    {
        $this->deny(self::VIEW);

        $this->dispatch($this->uri);

        self::assertSame(self::NO_ACCESS, $this->httpResponse()->getHttpResponseCode());
        self::assertFalse($this->islandIsPrinted($this->html(), self::ISLAND));
    }

    public function testAnAddressNamingAMenuTheShopDoesNotHaveAnswersTheAdminsNotFoundPage(): void
    {
        $absent = $this->openedMenu()->getId() + 1000;

        $this->dispatch(self::PAGE . '/id/' . $absent);

        self::assertSame(self::NOT_FOUND, $this->httpResponse()->getHttpResponseCode());
        self::assertFalse($this->islandIsPrinted($this->html(), self::ISLAND));
    }

    /**
     * Open the editor of this test's menu as an admin does
     *
     * @return MenuInterface
     */
    private function openMenu(): MenuInterface
    {
        $menu = $this->openedMenu();
        $this->httpRequest()->setMethod(HttpRequest::METHOD_GET);
        $this->dispatch($this->uri);
        self::assertSame(200, $this->httpResponse()->getHttpResponseCode(), $this->html());

        return $menu;
    }

    /**
     * The menu this test's editor is opened for
     *
     * @return MenuInterface
     */
    private function openedMenu(): MenuInterface
    {
        self::assertInstanceOf(MenuInterface::class, $this->menu);

        return $this->menu;
    }

    /**
     * What the kinds of this shop say about themselves, as the engine answers them
     *
     * @return KindDescriptionsInterface
     */
    private function shopKinds(): KindDescriptionsInterface
    {
        $kinds = Bootstrap::getObjectManager()->get(KindDescriptionsInterface::class);
        self::assertInstanceOf(KindDescriptionsInterface::class, $kinds);

        return $kinds;
    }

    /**
     * @return string
     */
    private function html(): string
    {
        return (string) $this->httpResponse()->getBody();
    }

    /**
     * The codes of a list of descriptions, in their order
     *
     * @param mixed $descriptions
     * @return list<mixed>
     */
    private function codes(mixed $descriptions): array
    {
        self::assertIsArray($descriptions);

        return array_values(array_map(fn (mixed $one): mixed => $this->at($one, 'code'), $descriptions));
    }

    /**
     * Each field of a kind as the record it stands in, its name and what it holds
     *
     * @param mixed $fields
     * @return list<array{mixed, mixed, mixed}>
     */
    private function places(mixed $fields): array
    {
        self::assertIsArray($fields);

        return array_values(array_map(
            fn (mixed $field): array => [
                $this->at($field, 'in'),
                $this->at($field, 'name'),
                $this->at($field, 'type'),
            ],
            $fields
        ));
    }

    /**
     * The values one field of a kind offers, in their order
     *
     * @param mixed $choices
     * @param string $field
     * @return list<mixed>
     */
    private function offered(mixed $choices, string $field): array
    {
        self::assertIsArray($choices);
        $offered = [];
        foreach ($choices as $choice) {
            if ($this->at($choice, 'in') === '' && $this->at($choice, 'field') === $field) {
                $offered[] = $this->at($choice, 'value');
            }
        }

        return $offered;
    }

    /**
     * The description of one kind among a list of them
     *
     * @param mixed $descriptions
     * @param string $code
     * @return mixed
     */
    private function kind(mixed $descriptions, string $code): mixed
    {
        self::assertIsArray($descriptions);
        foreach ($descriptions as $one) {
            if ($this->at($one, 'code') === $code) {
                return $one;
            }
        }

        self::fail('The shop has no kind "' . $code . '".');
    }
}
