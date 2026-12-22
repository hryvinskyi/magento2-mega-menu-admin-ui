<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenu\Model\Tree\Tree;
use Hryvinskyi\MegaMenu\Test\Unit\Fake\CheckFixture;
use Hryvinskyi\MegaMenu\Test\Unit\Fake\ScheduleFixture;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\BarMeasures;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\LiveMenu;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\MenuOutlook;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\UsualTitles;
use Hryvinskyi\MegaMenuApi\Api\Check\CheckSubjectFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Check\MenuChecksInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\CheckSubjectInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingTone;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use PHPUnit\Framework\TestCase;

/**
 * The menu is looked at as it is live and as the campaigns due next will make it
 *
 * @phpstan-import-type SnapshotShape from LiveMenu
 */
class MenuOutlookTest extends TestCase
{
    private const DUE = ['2026-11-27 00:00:00' => 5, '2026-12-01 00:00:00' => 6, '2026-12-20 00:00:00' => 8];

    public function testTheLiveMenuAndTheNextTwoCampaignsAreLookedAtInEveryStoreView(): void
    {
        $outlook = $this->outlook(['now' => ['live'], '2026-11-27 00:00:00' => ['live', 'friday']]);

        self::assertSame(
            [[1, null], [2, null], [1, 5], [2, 5], [1, 6], [2, 6]],
            array_map(static fn (array $bar): array => [$bar['view'], $bar['campaign']], $outlook['bars'])
        );
        self::assertSame(
            [['live', null], ['friday', 5]],
            array_map(
                static fn (array $found): array => [$found['finding']->getPartId(), $found['campaign']?->getId()],
                $outlook['found']
            ),
            'What is wrong with the live menu already is not told again for a campaign that leaves it as it is.'
        );
    }

    /**
     * @param array<string, list<string>> $faults Instant → the parts something is found about
     * @return array{found: list<array{finding: FindingInterface, campaign: VersionInterface|null}>,
     *     bars: list<array{view: int, campaign: int|null}>}
     */
    private function outlook(array $faults): array
    {
        $live = $this->createStub(LiveMenu::class);
        $live->method('at')->willReturnCallback(
            fn (MenuInterface $menu, array $storeIds, string $instant): array => $this->snapshot($instant)
        );
        $subjects = $this->createStub(CheckSubjectFactoryInterface::class);
        $subjects->method('create')->willReturnCallback(
            fn (int $menuId, DraftContentInterface $content, array $stores, string $token): CheckSubjectInterface =>
                $this->createConfiguredStub(CheckSubjectInterface::class, ['getDraftToken' => $token])
        );
        $checks = $this->createStub(MenuChecksInterface::class);
        $checks->method('run')->willReturnCallback(
            static function (CheckSubjectInterface $subject) use ($faults): array {
                $findings = [(new CheckFixture())->create('fine', FindingTone::Ok)];
                foreach ($faults[$subject->getDraftToken()] ?? [] as $part) {
                    $findings[] = (new CheckFixture())->create('fault', FindingTone::Warn, $part);
                }

                return $findings;
            }
        );
        $measures = $this->createStub(BarMeasures::class);
        $measures->method('of')->willReturnCallback(
            static fn (WrittenMenuInterface $menu, int $store, ?int $campaign): array =>
                ['view' => $store, 'campaign' => $campaign]
        );
        $steps = [];
        foreach (self::DUE as $at => $id) {
            $steps[] = ['version' => ScheduleFixture::campaign($id, $at, $at), 'at' => $at, 'returns' => false];
        }

        return (new MenuOutlook(
            $live,
            $this->createStub(MenuVersionsInterface::class),
            $subjects,
            $checks,
            $measures,
            $this->createStub(UsualTitles::class)
        ))->of(
            $this->createStub(MenuInterface::class),
            ['live' => ScheduleFixture::regular(14, 14, '2026-11-03 00:00:00'), 'steps' => $steps],
            $this->snapshot('now')
        );
    }

    /**
     * @param string $instant
     * @return SnapshotShape
     */
    private function snapshot(string $instant): array
    {
        $menu = $this->createStub(WrittenMenuInterface::class);
        $read = [
            'version' => $this->createStub(VersionInterface::class), 'menu' => $menu, 'guest' => $menu,
            'day' => '2026-11-18',
        ];
        $content = $this->createConfiguredStub(DraftContentInterface::class, ['getTree' => new Tree()]);

        return [
            'reads' => [1 => $read, 2 => $read],
            'preview' => ['content' => $content, 'token' => $instant, 'addresses' => []],
        ];
    }
}
