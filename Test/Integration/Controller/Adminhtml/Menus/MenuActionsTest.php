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
use Hryvinskyi\MegaMenuApi\Api\Config\MenuSwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\TestFramework\Bootstrap as TestBootstrap;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\Config;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;
use PHPUnit\Framework\Attributes\DataProvider;

/**
 * The Menus page's endpoints, through their addresses: each action calls the engine as the signed-in admin and
 * answers the page's fresh document; a refusal of the engine is 422 with its reason, a body that does not hold is
 * 400, a menu that does not exist is 404, and an admin without the permission to change menus is refused every write
 *
 * The parent class adds the access tests of the document endpoint.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class MenuActionsTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const CREATE = 'backend/hryvinskyi_mega_menu/menus/create';
    private const RENAME = 'backend/hryvinskyi_mega_menu/menus/rename';
    private const DUPLICATE = 'backend/hryvinskyi_mega_menu/menus/duplicate';
    private const DELETE = 'backend/hryvinskyi_mega_menu/menus/delete';
    private const IMPORT_PREVIEW = 'backend/hryvinskyi_mega_menu/menus/importPreview';
    private const IMPORT_COMMIT = 'backend/hryvinskyi_mega_menu/menus/importCommit';
    private const CONTENT = 'backend/hryvinskyi_mega_menu/menus/content';
    private const BARS = 'backend/hryvinskyi_mega_menu/menus/bars';
    private const MENUS = 'Hryvinskyi_MegaMenu::menus';
    private const DEFAULT_STORE_VIEW = 1;
    private const NO_ACCESS = 403;
    private const EXPORT = '{"mega_menu_export":1,"shop":"","exported_at":"2026-11-16 09:30:00","menus":[{"code":'
        . '"summer-menu","name":"Summer menu","place":"manual","design":{},"regular":{"v":1,"kids":[]},'
        . '"campaigns":[]}]}';

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::CONTENT;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_GET;

    public function testTheDocumentAloneIsAnsweredForTryingAgain(): void
    {
        $main = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);

        $document = $this->read(self::CONTENT);

        self::assertSame([$main->getId()], $this->ids($document));
    }

    public function testTheBarOfASavedDraftIsDescribedWithTheRoomASubmenuTakesBesideItsTitle(): void
    {
        $main = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::draft($main->getId(), ['Bags' => ['Totes'], 'Journal' => []]);

        $answer = $this->read(self::BARS);

        self::assertSame($main->getId(), $this->at($answer, 'menus', 0, 'id'));
        $entries = $this->at($answer, 'menus', 0, 'bars', 0, 'entries');
        self::assertIsArray($entries);
        self::assertSame(['Bags', 'Journal'], array_column($entries, 'title'));
        $extra = array_column($entries, 'extra');
        self::assertGreaterThan($extra[1] ?? null, $extra[0] ?? null);
        self::assertNotSame([], $this->at($answer, 'fonts'));
        self::assertSame(0, $this->at($answer, 'menus', 0, 'warnings'), 'the submenu opens and shows no picture');
    }

    public function testCreatingAMenuAddsItAsTheAdminAndAnswersTheDocumentWithItsId(): void
    {
        $answer = $this->post(self::CREATE, [
            'name' => 'Summer menu',
            'place' => MenuInterface::PLACE_MANUAL,
            'stores' => [self::DEFAULT_STORE_VIEW],
            'seed' => 'empty',
            'copyOf' => null,
        ]);

        $id = $this->at($answer, 'id');
        self::assertIsInt($id);
        $menu = ShopMenus::get($id);
        self::assertSame(['Summer menu', TestBootstrap::ADMIN_NAME], [$menu->getName(), $menu->getUpdatedBy()]);
        self::assertSame([$id], $this->ids($this->at($answer, 'document')));
        self::assertSame(
            'draft',
            $this->at($answer, 'document', 'menus', 0, 'status'),
            'the created menu is a draft in the answered document'
        );
    }

    public function testAnAdminWithoutSuggestionRightsCannotSeedAnInitialProposal(): void
    {
        $this->deny('Hryvinskyi_MegaMenu::suggestions');
        $answer = $this->post(self::CREATE, [
            'name' => 'Summer menu',
            'place' => MenuInterface::PLACE_MANUAL,
            'stores' => [],
            'seed' => 'ai',
        ], 400);

        self::assertSame('seed', $this->at($answer, 'error'));
        self::assertSame([], ShopMenus::names());
    }

    public function testACreateTheEngineRefusesIsAnsweredWithItsReasonAndTheTakenIdentifier(): void
    {
        ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);

        $answer = $this->post(self::CREATE, [
            'name' => 'Main menu',
            'place' => MenuInterface::PLACE_HEADER,
            'stores' => [self::DEFAULT_STORE_VIEW],
            'seed' => 'empty',
        ], 422);

        self::assertSame(['refused' => 'identifier_taken', 'identifier' => 'main-menu'], $answer);
        self::assertSame(['Main menu'], ShopMenus::names());
    }

    public function testRenamingAMenuAnswersTheDocumentWithTheNewName(): void
    {
        $main = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);

        $answer = $this->post(self::RENAME, ['id' => $main->getId(), 'name' => 'Summer menu']);

        self::assertSame(
            ['Summer menu', 'main-menu', 'Summer menu'],
            [
                ShopMenus::get($main->getId())->getName(),
                $this->at($answer, 'document', 'menus', 0, 'code'),
                $this->at($answer, 'document', 'menus', 0, 'name'),
            ]
        );
    }

    public function testDuplicatingAMenuAnswersTheDocumentWithTheCopysId(): void
    {
        $main = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);

        $answer = $this->post(self::DUPLICATE, ['id' => $main->getId()]);

        $copy = $this->at($answer, 'id');
        self::assertIsInt($copy);
        self::assertNotSame($main->getId(), $copy);
        self::assertSame(['Main menu', 'Main menu (copy)'], ShopMenus::names());
        self::assertEqualsCanonicalizing([$main->getId(), $copy], $this->ids($this->at($answer, 'document')));
    }

    public function testDeletingALiveMenuNamesTheStoreViewsThatLostItsHeader(): void
    {
        $main = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::draft($main->getId(), ['Bags' => []]);
        ShopMenus::publish($main->getId());

        $answer = $this->post(self::DELETE, ['id' => $main->getId()]);

        self::assertSame(['stores' => ['Default Store View'], 'menus' => []], [
            'stores' => $this->at($answer, 'stores'),
            'menus' => $this->at($answer, 'document', 'menus'),
        ]);
        $this->expectException(NoSuchEntityException::class);
        ShopMenus::get($main->getId());
    }

    #[Config(MenuSwitchInterface::XML_PATH_ENABLED, 0, 'store', 'default')]
    public function testDeletingADisabledHeaderDoesNotReportThatTheThemeMenuWasRestored(): void
    {
        $main = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::draft($main->getId(), ['Bags' => []]);
        ShopMenus::publish($main->getId());

        $answer = $this->post(self::DELETE, ['id' => $main->getId()]);

        self::assertFalse($this->at($answer, 'document', 'headers', 0, 'enabled'));
        self::assertSame([], $this->at($answer, 'stores'));
    }

    public function testAnActionOnAMenuThatDoesNotExistIsNotFound(): void
    {
        $answer = $this->post(self::RENAME, ['id' => 987654, 'name' => 'Summer menu'], 404);

        self::assertSame(['error' => 'unknown_menu'], $answer);
    }

    /**
     * @return array<string, array{0: string, 1: string}>
     */
    public static function badBodies(): array
    {
        return [
            'a body that is not JSON' => ['name=Summer+menu', 'body'],
            'a body without a name' => [
                (string) json_encode(['place' => 'manual', 'stores' => [1], 'seed' => 'empty']),
                'name',
            ],
        ];
    }

    #[DataProvider('badBodies')]
    public function testABodyThatDoesNotHoldIsABadRequest(string $body, string $reason): void
    {
        $answer = $this->post(self::CREATE, $body, 400);

        self::assertSame(['error' => $reason], $answer);
        self::assertSame([], ShopMenus::names());
    }

    /**
     * Each write of the page, with the body it would take
     *
     * @return array<string, array{0: string, 1: \Closure(int): array<string, mixed>}>
     */
    public static function writes(): array
    {
        return [
            'create' => [self::CREATE, static fn (int $id): array => [
                'name' => 'Summer menu',
                'place' => 'manual',
                'stores' => [1],
                'seed' => 'empty',
            ]],
            'rename' => [self::RENAME, static fn (int $id): array => ['id' => $id, 'name' => 'Summer menu']],
            'duplicate' => [self::DUPLICATE, static fn (int $id): array => ['id' => $id]],
            'delete' => [self::DELETE, static fn (int $id): array => ['id' => $id]],
            'read a file to import' => [self::IMPORT_PREVIEW, static fn (int $id): array => ['file' => self::EXPORT]],
            'import a file' => [self::IMPORT_COMMIT, static fn (int $id): array => ['file' => self::EXPORT]],
        ];
    }

    /**
     * @param string $path
     * @param \Closure(int): array<string, mixed> $body
     * @return void
     */
    #[DataProvider('writes')]
    public function testAnAdminWithoutTheRightToChangeMenusIsRefusedEveryWriteAndNothingChanges(
        string $path,
        \Closure $body
    ): void {
        $main = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        $this->deny(self::MENUS);

        $response = $this->send($path, $body($main->getId()));

        self::assertSame(self::NO_ACCESS, $response->getHttpResponseCode());
        self::assertSame(['Main menu'], ShopMenus::names());
    }

    /**
     * The ids of the menus a document lists, in its order
     *
     * @param mixed $document
     * @return list<mixed>
     */
    private function ids(mixed $document): array
    {
        $menus = $this->at($document, 'menus');
        self::assertIsArray($menus);

        return array_values(array_map(fn (mixed $row): mixed => $this->at($row, 'id'), $menus));
    }
}
