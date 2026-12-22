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
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftsInterface;
use Magento\Framework\App\Cache\StateInterface;
use Magento\Framework\App\Cache\TypeListInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * The editor's preview endpoint, through its address: a draft on the screen is read as a save reads it and kept
 * under a token, without being saved, and the storefront's contract writes the menu of that token from what was
 * kept — with every cache type of Cache Management switched off, as a developer's shop often has them
 *
 * A keep that names the token it replaces leaves only the new one. A tree a save would refuse is answered 422 with
 * the path of the fault, a body larger than a draft may be 413. An admin who may see the module but not change menus
 * is refused: the parent class's access tests run against this endpoint.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorPreviewDraftTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const PREVIEW_DRAFT = 'backend/hryvinskyi_mega_menu/editor/previewDraft';
    private const DEFAULT_STORE_VIEW = 1;
    private const REFUSED = 422;
    private const TOO_LARGE = 413;
    private const DESIGN = ['align' => 'left'];
    private const IN_THE_HEADER = ['place' => MenuInterface::PLACE_HEADER, 'storeIds' => [self::DEFAULT_STORE_VIEW]];

    /** A bar of one item, titled */
    private const BAR = '{"v":1,"kids":[{"id":"i_bags","k":"item","t":{"*":"%s"},"link":{"k":"none"}}]}';

    /** A panel holding a CMS block that names no block: a tree the engine refuses */
    private const EMPTY_REQUIRED_FIELD = '{"v":1,"kids":[{"id":"i_bags","k":"item","link":{"k":"none"},'
        . '"sub":"mega","kids":[{"id":"c_1","k":"col","w":12,"kids":[{"id":"b_1","k":"cms"}]}]}]}';

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::menus';

    /**
     * @var string
     */
    protected $uri = self::PREVIEW_DRAFT;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_POST;

    /**
     * @var array<string, bool>
     */
    private array $cacheTypesBefore = [];

    protected function tearDown(): void
    {
        $state = $this->service(StateInterface::class);
        foreach ($this->cacheTypesBefore as $type => $enabled) {
            $state->setEnabled($type, $enabled);
        }
        parent::tearDown();
    }

    public function testADraftOnScreenIsKeptUnsavedWithEveryCacheTypeOffAndAKeepThatReplacesItLeavesOnlyTheNewOne(): void
    {
        $this->switchEveryCacheTypeOff();
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::draft($menu->getId(), ['Bags' => []]);

        $first = $this->at($this->post($this->address($menu->getId()), $this->body('Luggage')), 'token');
        self::assertIsString($first);
        $second = $this->at(
            $this->post($this->address($menu->getId()), $this->body('Rucksacks') + ['replacing' => $first]),
            'token'
        );
        self::assertIsString($second);

        $drafts = $this->service(KeptDraftsInterface::class);
        $menus = $this->service(KeptDraftMenuInterface::class);
        $written = $menus->menuOf($second, $menu->getId(), self::DEFAULT_STORE_VIEW);
        self::assertSame(
            [
                'replaced' => null,
                'kept' => ['Rucksacks'],
                'saved draft' => ['Bags'],
            ],
            [
                'replaced' => $drafts->contentOf($first, $menu->getId()),
                'kept' => $written === null ? null : array_map(
                    static fn (WrittenEntryInterface $entry): string => $entry->getTitle(),
                    $written->getEntries()
                ),
                'saved draft' => ShopMenus::draftBar($menu->getId()),
            ]
        );
    }

    public function testATreeASaveWouldRefuseIsAnsweredWithThePlaceOfTheFault(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);

        $answer = $this->post(
            $this->address($menu->getId()),
            ['tree' => self::EMPTY_REQUIRED_FIELD, 'design' => self::DESIGN, 'placement' => self::IN_THE_HEADER],
            self::REFUSED
        );

        self::assertSame(['refused' => 'invalid_tree', 'path' => 'kids[0].kids[0].kids[0].ident'], $answer);
    }

    public function testABodyLargerThanADraftMayBeIsAnsweredTooLarge(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);

        $answer = $this->post(
            $this->address($menu->getId()),
            $this->body(str_repeat('a', 512 * 1024)),
            self::TOO_LARGE
        );

        self::assertSame(['refused' => 'too_large'], $answer);
    }

    /**
     * Switch every cache type of Cache Management off for this test, remembering how each was
     *
     * @return void
     */
    private function switchEveryCacheTypeOff(): void
    {
        $state = $this->service(StateInterface::class);
        foreach (array_keys($this->service(TypeListInterface::class)->getTypes()) as $type) {
            $this->cacheTypesBefore[(string) $type] = (bool) $state->isEnabled((string) $type);
            $state->setEnabled((string) $type, false);
        }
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

    /**
     * The body of a preview: a bar of one item titled, the Design and the placement
     *
     * @param string $title
     * @return array<string, mixed>
     */
    private function body(string $title): array
    {
        return ['tree' => sprintf(self::BAR, $title), 'design' => self::DESIGN, 'placement' => self::IN_THE_HEADER];
    }

    /**
     * The endpoint's address for one menu, as the page builds it
     *
     * @param int $menuId
     * @return string
     */
    private function address(int $menuId): string
    {
        return self::PREVIEW_DRAFT . '/id/' . $menuId;
    }
}
