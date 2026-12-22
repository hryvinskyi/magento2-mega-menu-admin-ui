<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenu\Model\Check\Address\AddressCheckStoreInterface;
use Hryvinskyi\MegaMenu\Model\Check\Address\AddressOutcome;
use Hryvinskyi\MegaMenu\Model\Check\Address\AddressValueFactoryInterface;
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
use Magento\TestFramework\Fixture\Config;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * The checks of the draft on the editor's screen, through their address: the draft is the one the screen kept for
 * the preview, named by its token, and the shop's checks run over it; each finding is answered with what the screen
 * words it from. A token that reads nothing is answered 410, and the screen asks again after its next render
 *
 * Seeing the module is enough to ask; the parent class adds the access tests, so an admin without that permission is
 * refused.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorChecksTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const CHECKS = 'backend/hryvinskyi_mega_menu/editor/checks';
    private const DEFAULT_STORE_VIEW = 1;
    private const GONE = 410;
    private const OUTSIDE = 'https://example.com/mm-checks-endpoint';

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::CHECKS;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_GET;

    public function testTheChecksOfAKeptDraftAreAnsweredWithWhatTheScreenWordsEachFindingFrom(): void
    {
        self::assertSame(
            [[
                'code' => 'outside_address',
                'tone' => 'warn',
                'partId' => 'i_out',
                'storeId' => null,
                'facts' => ['url' => self::OUTSIDE, 'outcome' => 'unchecked'],
            ]],
            $this->outsideAddressFindings()
        );
    }

    /**
     * The nightly check keeps the time of an answer in UTC; the screen shows it as the shop's own clock read then
     */
    #[Config('general/locale/timezone', 'Europe/Berlin')]
    public function testTheTimeAnAddressWasCheckedIsAnsweredInTheTimeZoneOfTheShop(): void
    {
        $this->service(AddressCheckStoreInterface::class)->record(
            self::OUTSIDE,
            $this->service(AddressValueFactoryInterface::class)->answer(AddressOutcome::Dead, self::GONE),
            '2026-11-17 23:10:00'
        );

        self::assertEquals(
            [[
                'code' => 'outside_address',
                'tone' => 'error',
                'partId' => 'i_out',
                'storeId' => null,
                'facts' => [
                    'url' => self::OUTSIDE,
                    'outcome' => 'dead',
                    'status' => self::GONE,
                    'checkedAt' => [
                        'at' => '2026-11-17 23:10:00',
                        'date' => '18 Nov',
                        'day' => 'Wed 18 Nov',
                        'time' => '00:10',
                    ],
                ],
            ]],
            $this->outsideAddressFindings()
        );
    }

    public function testATokenThatReadsNothingIsAnsweredGone(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);

        self::assertSame(
            ['refused' => 'expired_draft'],
            $this->read(self::CHECKS . '/id/' . $menu->getId() . '/draft/' . str_repeat('0', 64), self::GONE)
        );
    }

    /**
     * What the endpoint answers about the one outside address of a kept draft
     *
     * @return list<array<array-key, mixed>>
     */
    private function outsideAddressFindings(): array
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        $token = $this->keep($menu->getId(), [
            ['id' => 'i_out', 'k' => 'item', 't' => ['*' => 'Journal'], 'link' => ['k' => 'url', 'u' => self::OUTSIDE]],
        ]);
        $findings = $this->at($this->read(self::CHECKS . '/id/' . $menu->getId() . '/draft/' . $token), 'findings');
        self::assertIsArray($findings);

        return array_values(array_filter(
            $findings,
            static fn (mixed $finding): bool => is_array($finding) && $finding['code'] === 'outside_address'
        ));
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
