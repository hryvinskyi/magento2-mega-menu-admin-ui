<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Menus;

use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Laminas\Http\Header\HeaderInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * Moving a menu between shops through the Menus page's addresses: the export is a download named by the engine,
 * reading a file for its preview writes nothing, and the import creates the file's menu as a draft with the admin's
 * choice for each link this shop does not have
 *
 * The parent class adds the access tests of the export address; an admin without the right to change menus is
 * refused the preview and the import with the page's other writes.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class MenuTransferTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const EXPORT = 'backend/hryvinskyi_mega_menu/menus/export';
    private const PREVIEW = 'backend/hryvinskyi_mega_menu/menus/importPreview';
    private const COMMIT = 'backend/hryvinskyi_mega_menu/menus/importCommit';
    private const DEFAULT_STORE_VIEW = 1;

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::menus';

    /**
     * @var string
     */
    protected $uri = self::EXPORT;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_GET;

    public function testAMenuIsDownloadedAsItsExportUnderTheNameTheEngineGivesIt(): void
    {
        $main = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::create('Footer links', MenuInterface::PLACE_MANUAL, [self::DEFAULT_STORE_VIEW]);

        $file = $this->read(self::EXPORT . '?id=' . $main->getId());

        self::assertSame(
            ['attachment; filename="main-menu-localhost.json"', 'application/json', 'mega_menu_export', ['Main menu']],
            [
                $this->header('Content-Disposition'),
                $this->header('Content-Type'),
                array_key_first($file),
                $this->menuNames($file),
            ]
        );
    }

    public function testEveryMenuIsDownloadedInOneFileNamedForTheShop(): void
    {
        ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::create('Footer links', MenuInterface::PLACE_MANUAL, [self::DEFAULT_STORE_VIEW]);

        $file = $this->read(self::EXPORT . '?all=1');

        self::assertSame(
            ['attachment; filename="mega-menu-localhost.json"', ['Footer links', 'Main menu']],
            [$this->header('Content-Disposition'), $this->menuNames($file)]
        );
    }

    public function testAPreviewTellsWhatTheFileHoldsAndWhatThisShopLacksAndWritesNothing(): void
    {
        ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);

        $preview = $this->post(self::PREVIEW, ['file' => $this->file()]);

        self::assertSame(
            [
                'menus' => [[
                    'name' => 'Main menu',
                    'code' => 'mm-ui-menu',
                    'versions' => ['Regular menu', 'Black Friday'],
                    'undated' => [],
                    'bar' => 3,
                    'withSubmenu' => 0,
                    'links' => 3,
                    'found' => 1,
                ]],
                'missing' => [
                    [
                        'key' => 'cat:mm-ui-outlet',
                        'kind' => 'cat',
                        'label' => 'mm-ui-outlet',
                        'usedIn' => ['Outlet'],
                        'address' => '/mm-ui-outlet.html',
                        'suggested' => 'leave_out',
                        'submenu' => false,
                        'block' => false,
                        'holders' => [],
                    ],
                    [
                        'key' => 'cms:mm-ui-lookbook',
                        'kind' => 'cms',
                        'label' => 'mm-ui-lookbook',
                        'usedIn' => ['Lookbook'],
                        'address' => '/lookbook-ss27',
                        'suggested' => 'keep_address',
                        'submenu' => false,
                        'block' => false,
                        'holders' => [],
                    ],
                ],
                'shop' => 'staging.example.com',
                'exported' => '16 Nov 2026',
            ],
            $preview
        );
        self::assertSame(['Main menu'], ShopMenus::names());
    }

    public function testAFileThatStartsWithAnotherMemberIsRefusedWithThatMembersName(): void
    {
        $answer = $this->post(
            self::PREVIEW,
            ['file' => (string) json_encode(['navigation' => ['items' => []]], JSON_THROW_ON_ERROR)],
            422
        );

        self::assertSame(['refused' => 'not_export', 'firstMember' => 'navigation'], $answer);
    }

    public function testAnExportWithAFaultIsRefusedWithWhatIsWrongAndWhereInTheFile(): void
    {
        $answer = $this->post(self::PREVIEW, ['file' => str_replace('"header"', '"footer"', $this->file())], 422);

        self::assertSame(
            [
                'refused' => 'invalid',
                'reason' => 'A menu in the file is placed neither in the header nor by hand.',
                'path' => 'menus[0].place',
            ],
            $answer
        );
    }

    public function testAnImportCreatesTheMenuAsADraftWithOneLinkLeftOutAndOneKeptAsAnAddress(): void
    {
        $answer = $this->post(self::COMMIT, [
            'file' => $this->file(),
            'choices' => ['cat:mm-ui-outlet' => 'leave_out', 'cms:mm-ui-lookbook' => 'keep_address'],
        ]);

        $imported = $this->service(MenuRepositoryInterface::class)->getByCode('mm-ui-menu');
        $kids = $this->draftKids($imported);
        self::assertSame(
            [
                ['Main menu (imported)'],
                ['i_lookbook', 'i_home'],
                ['k' => 'url', 'u' => '/lookbook-ss27'],
                [['name' => 'Main menu (imported)', 'versions' => 2]],
                ['Main menu (imported)'],
            ],
            [
                ShopMenus::names(),
                array_map(fn (mixed $kid): mixed => $this->at($kid, 'id'), is_array($kids) ? $kids : []),
                $this->at($kids, 0, 'link'),
                $this->at($answer, 'menus'),
                $this->namesIn($this->at($answer, 'document')),
            ]
        );
    }

    public function testAChoiceThatIsNeitherOfTheTwoIsABadRequestAndImportsNothing(): void
    {
        $answer = $this->post(
            self::COMMIT,
            ['file' => $this->file(), 'choices' => ['cat:mm-ui-outlet' => 'delete']],
            400
        );

        self::assertSame(['error' => 'choices'], $answer);
        self::assertSame([], ShopMenus::names());
    }

    /**
     * An export file of one menu with three links: a category this shop does not have, a CMS page it does not have
     * (kept as an address it offers), and its home page
     *
     * @return string
     */
    private function file(): string
    {
        return (string) json_encode([
            'mega_menu_export' => 1,
            'shop' => 'staging.example.com',
            'exported_at' => '2026-11-16 09:30:00',
            'menus' => [[
                'code' => 'mm-ui-menu',
                'name' => 'Main menu',
                'place' => 'header',
                'design' => ['align' => 'left'],
                'regular' => ['v' => 1, 'kids' => [
                    [
                        'id' => 'i_outlet',
                        'k' => 'item',
                        't' => ['*' => 'Outlet'],
                        'link' => ['k' => 'cat', 'path' => 'mm-ui-outlet', 'address' => '/mm-ui-outlet.html'],
                    ],
                    [
                        'id' => 'i_lookbook',
                        'k' => 'item',
                        't' => ['*' => 'Lookbook'],
                        'link' => ['k' => 'cms', 'id' => 'mm-ui-lookbook', 'address' => '/lookbook-ss27'],
                    ],
                    [
                        'id' => 'i_home',
                        'k' => 'item',
                        't' => ['*' => 'Home'],
                        'link' => ['k' => 'cms', 'id' => 'home', 'address' => '/home'],
                    ],
                ]],
                'campaigns' => [[
                    'name' => 'Black Friday',
                    'starts_at' => '2026-11-27 00:00:00',
                    'ends_at' => '2026-11-30 23:59:59',
                    'changes' => [['op' => 'set', 'id' => 'i_home', 't' => ['*' => 'Deals']]],
                ]],
            ]],
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }

    /**
     * The top-level parts of a menu's draft, as stored
     *
     * @param MenuInterface $menu
     * @return mixed
     */
    private function draftKids(MenuInterface $menu): mixed
    {
        $tree = $this->service(MenuVersionsInterface::class)->draftOf($menu->getId())->getTree();
        self::assertNotNull($tree);

        return $this->at(json_decode($this->service(TreeParserInterface::class)->print($tree), true), 'kids');
    }

    /**
     * The names of the menus an export file holds, in its order
     *
     * @param array<mixed> $file
     * @return list<mixed>
     */
    private function menuNames(array $file): array
    {
        return $this->namesIn($file);
    }

    /**
     * The names of the menus a document or a file lists, in its order
     *
     * @param mixed $document
     * @return list<mixed>
     */
    private function namesIn(mixed $document): array
    {
        $menus = $this->at($document, 'menus');
        self::assertIsArray($menus);

        return array_values(array_map(fn (mixed $menu): mixed => $this->at($menu, 'name'), $menus));
    }

    /**
     * A header of the last answer, as one line
     *
     * @param string $name
     * @return string
     */
    private function header(string $name): string
    {
        $header = $this->httpResponse()->getHeader($name);

        return $header instanceof HeaderInterface ? $header->getFieldValue() : '';
    }

    /**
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
