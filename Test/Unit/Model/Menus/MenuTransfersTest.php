<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\AdminDates;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuTransfers;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenusDocument;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\TransferRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\DatedCampaignAccess;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Transfer\ArrivedMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Transfer\ImportPreviewInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Transfer\ImportedMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Transfer\MissingLinkInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuExportInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuImportInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\MissingLinkChoice;
use Magento\Framework\AuthorizationInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Moving menus between shops from the Menus page, through the engine's contracts: the admin's choice for each link
 * this shop does not have is passed on as the engine's choice, a choice for a link the file does not miss is refused
 * before anything is imported, and the page is told what the engine says arrived
 */
class MenuTransfersTest extends TestCase
{
    private const FILE = '{"mega_menu_export":1}';
    private const OUTLET = 'cat:women/outlet';
    private const LOOKBOOK = 'cms:lookbook-ss27';

    /**
     * @var list<array<mixed>> The choices each import was asked with
     */
    private array $imported = [];

    /**
     * @var bool Whether the last import kept the dates of campaigns
     */
    private bool $withDates = false;

    public function testALinkWithoutAChoiceIsPassedOnWithNoneSoTheEngineLeavesItOut(): void
    {
        $this->transfers()->import(['file' => self::FILE, 'choices' => [self::LOOKBOOK => 'keep_address']]);

        self::assertSame([[self::LOOKBOOK => MissingLinkChoice::KeepAddress]], $this->imported);
    }

    public function testARoleThatMayNotPublishIsToldWhichCampaignsLoseTheirDatesAndImportsThemWithoutDates(): void
    {
        $told = [];
        foreach ([true, false] as $mayPublish) {
            $transfers = $this->transfers(mayPublish: $mayPublish);
            $undated = $transfers->preview(['file' => self::FILE])['menus'][0]['undated'];
            $transfers->import(['file' => self::FILE]);
            $told[] = [$undated, $this->withDates];
        }

        self::assertSame([[[], true], [['Black Friday'], false]], $told);
    }

    public function testAChoiceForALinkTheFileDoesNotMissIsRefusedBeforeAnythingIsImported(): void
    {
        try {
            $this->transfers()->import(['file' => self::FILE, 'choices' => ['cat:men' => 'leave_out']]);
            self::fail('A choice for a link the file does not miss is accepted.');
        } catch (InvalidWizardRequestException $refusal) {
            self::assertSame(['choices', []], [$refusal->getReason(), $this->imported]);
        }
    }

    public function testTheImportSaysWhatTheEngineReportsArrivedTheLinksOfEveryMenuTogether(): void
    {
        $answer = $this->transfers()->import([
            'file' => self::FILE,
            'choices' => [self::OUTLET => 'leave_out', self::LOOKBOOK => 'keep_address'],
        ]);

        self::assertSame(
            [
                [
                    ['name' => 'Main menu (imported)', 'versions' => 3],
                    ['name' => 'Footer links (imported)', 'versions' => 1],
                ],
                42,
            ],
            [$answer['menus'], $answer['links']]
        );
    }

    /**
     * @return array<string, array{string, string, array{shop: string, exported: string}}>
     */
    public static function origins(): array
    {
        return [
            'a file that says where and when it was exported' => [
                'staging.linden-co.example',
                '2026-11-16 09:30:00',
                ['shop' => 'staging.linden-co.example', 'exported' => 'worded 2026-11-16 09:30:00'],
            ],
            'a file that does not' => ['', '', ['shop' => '', 'exported' => '']],
        ];
    }

    /**
     * @param string $shop
     * @param string $exportedAt
     * @param array{shop: string, exported: string} $answered
     */
    #[DataProvider('origins')]
    public function testThePreviewSaysWhereTheFileWasExportedAndWhenWordedForTheAdmin(
        string $shop,
        string $exportedAt,
        array $answered
    ): void {
        $preview = $this->transfers($shop, $exportedAt)->preview(['file' => self::FILE]);

        self::assertSame($answered, ['shop' => $preview['shop'], 'exported' => $preview['exported']]);
    }

    public function testThePreviewTellsWhatEachMissingLinkIsAndWhatLeavingItOutTakesWithIt(): void
    {
        $preview = $this->transfers()->preview(['file' => self::FILE]);

        self::assertSame(
            [
                'key' => self::OUTLET,
                'kind' => 'cat',
                'label' => 'women/outlet',
                'usedIn' => ['Sale › “Outlet”', 'Black Friday › “Outlet”'],
                'address' => '/women/outlet',
                'suggested' => 'keep_address',
                'submenu' => true,
                'block' => false,
                'holders' => [['title' => 'Sale', 'links' => [self::OUTLET]]],
            ],
            $preview['missing'][0]
        );
    }

    public function testABodyWithoutTheFilesTextIsRefusedWithThatMember(): void
    {
        self::assertSame('file', $this->reasonOf(fn () => $this->transfers()->preview(['file' => 12])));
    }

    public function testAnExportThatNamesNoMenuIsRefused(): void
    {
        self::assertSame('id', $this->reasonOf(fn () => $this->transfers()->export([])));
    }

    /**
     * The reason a request is refused with
     *
     * @param callable $work
     * @return string
     */
    private function reasonOf(callable $work): string
    {
        try {
            $work();
        } catch (InvalidWizardRequestException $refusal) {
            return $refusal->getReason();
        }
        self::fail('The request is not refused.');
    }

    /**
     * The transfers over an engine whose file holds one menu with three versions and 41 links, two of them to things
     * this shop does not have: a category linked from two places and a CMS page linked from one. Its import reports
     * two menus with figures of their own, which no reading of the preview gives.
     *
     * @param string $shop Where the file says it was exported
     * @param string $exportedAt When the file says it was exported, in UTC
     * @param bool $mayPublish Whether the signed-in admin's role may publish
     * @return MenuTransfers
     */
    private function transfers(
        string $shop = 'staging.linden-co.example',
        string $exportedAt = '2026-11-16 09:30:00',
        bool $mayPublish = true
    ): MenuTransfers {
        $import = $this->createMock(MenuImportInterface::class);
        $import->method('preview')->willReturn($this->createConfiguredMock(ImportPreviewInterface::class, [
            'getMenus' => [$this->createConfiguredMock(ImportedMenuInterface::class, [
                'getName' => 'Main menu',
                'getCode' => 'main-menu',
                'getVersionNames' => ['Regular menu', 'Black Friday', 'Christmas gifting'],
                'getDatedCampaigns' => ['Black Friday'],
                'getBarItems' => 10,
                'getBarItemsWithSubmenu' => 3,
                'getLinks' => 41,
                'getLinksFound' => 39,
            ])],
            'getMissingLinks' => [
                $this->missing(self::OUTLET, ['Sale › “Outlet”', 'Black Friday › “Outlet”']),
                $this->missing(self::LOOKBOOK, ['About']),
            ],
            'getShop' => $shop,
            'getExportedAt' => $exportedAt,
        ]));
        $import->method('import')->willReturnCallback(
            function (string $json, array $choices, string $actor, bool $withDates): array {
                $this->imported[] = $choices;
                $this->withDates = $withDates;

                return [
                    $this->arrived('Main menu (imported)', 3, 38),
                    $this->arrived('Footer links (imported)', 1, 4),
                ];
            }
        );
        $document = $this->createMock(MenusDocument::class);
        $document->method('build')->willReturn([
            'menus' => [],
            'headers' => [],
            'upcoming' => [],
            'seeds' => [],
            'may' => ['change' => true],
            'editor' => null,
            'import' => ['maxBytes' => MenuImportInterface::MAX_BYTES],
        ]);

        return new MenuTransfers(
            new TransferRequest(),
            $this->createMock(MenuExportInterface::class),
            $import,
            $this->createMock(MenuRepositoryInterface::class),
            $document,
            $this->createConfiguredMock(SignedInAdmin::class, ['userName' => 'anna']),
            $this->dates(),
            new DatedCampaignAccess($this->createConfiguredStub(
                AuthorizationInterface::class,
                ['isAllowed' => $mayPublish]
            ))
        );
    }

    /**
     * The page's dates, each worded as the instant it was given, so a test sees which instant was worded
     *
     * @return AdminDates
     */
    private function dates(): AdminDates
    {
        $dates = $this->createMock(AdminDates::class);
        $dates->method('dateWithYear')->willReturnCallback(static fn (string $instant): string => 'worded ' . $instant);

        return $dates;
    }

    /**
     * A menu as the engine reports it arrived
     *
     * @param string $name
     * @param int $versions
     * @param int $links
     * @return ArrivedMenuInterface
     */
    private function arrived(string $name, int $versions, int $links): ArrivedMenuInterface
    {
        return $this->createConfiguredMock(ArrivedMenuInterface::class, [
            'getMenu' => $this->createConfiguredMock(MenuInterface::class, ['getName' => $name]),
            'getVersions' => $versions,
            'getLinks' => $links,
        ]);
    }

    /**
     * A link of the file to a thing this shop does not have
     *
     * @param string $key
     * @param list<string> $usedIn
     * @return MissingLinkInterface
     */
    private function missing(string $key, array $usedIn): MissingLinkInterface
    {
        return $this->createConfiguredMock(MissingLinkInterface::class, [
            'getKey' => $key,
            'getKind' => strstr($key, ':', true),
            'getLabel' => substr((string) strstr($key, ':'), 1),
            'getUsedIn' => $usedIn,
            'getAddress' => '/' . substr((string) strstr($key, ':'), 1),
            'getSuggestedChoice' => MissingLinkChoice::KeepAddress,
            'takesSubmenu' => true,
            'takesBlock' => false,
            'getHolders' => [['title' => 'Sale', 'links' => [$key]]],
        ]);
    }
}
