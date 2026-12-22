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
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\DeskChecks;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\PartNames;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\PlainDates;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingTone;
use Hryvinskyi\MegaMenuApi\Api\Editing\TreeLinksInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * What the checks of a menu find is told in the words of the shop: the part by its title, a store view by its name
 */
class DeskChecksTest extends TestCase
{
    private const DEAD = ['url' => 'https://spa.test', 'outcome' => 'dead', 'status' => 404,
        'checkedAt' => '2026-11-17 02:00:00'];

    /**
     * The code of a finding, the store view it is for, its facts, and what its row then says
     *
     * @return array<string, array{string, int|null, array<string, string|int>, list<string>}>
     */
    public static function findings(): array
    {
        return [
            'titles nobody translated' => [
                'untranslated_titles', 3, ['titles' => 7], ['7 titles', 'Polski', 'English'],
            ],
            'one title nobody translated' => ['untranslated_titles', 3, ['titles' => 1], ['1 title is', 'Polski']],
            'an address that answers with an error' => [
                'outside_address', null, self::DEAD, ['“Spa” answered 404 on date|2026-11-17 02:00:00'],
            ],
            'an address that does not answer' => [
                'outside_address', null, ['outcome' => 'unreachable'] + self::DEAD, ['“Spa” did not answer'],
            ],
            'an address that is not typed to its end' => [
                'outside_address', null, ['url' => 'https://', 'outcome' => 'unfinished'],
                ['The address of “Spa” is not typed yet', 'it leads nowhere until you type its address'],
            ],
            'a path no page of the shop answers' => [
                'outside_address', null, ['url' => '/spa'] + self::DEAD,
                ['“Spa” answered 404 on date|2026-11-17 02:00:00', 'No page of the shop answers /spa.'],
            ],
            'a path that gave no answer at night' => [
                'outside_address', null, ['url' => '/spa', 'outcome' => 'unreachable'] + self::DEAD,
                ['“Spa” did not answer', '/spa gave no answer when it was last checked.'],
            ],
            'heavy pictures of a panel' => [
                'picture_weight', null, ['kb' => 640, 'pictures' => 4, 'per' => 'panel'],
                ['The heaviest panel, Spa, asks for 4 pictures, about 640 KB A panel'],
            ],
            'heavy pictures of a tab' => [
                'picture_weight', null, ['kb' => 640, 'pictures' => 4, 'per' => 'tab'],
                ['asks for 4 pictures, about 640 KB for each tab'],
            ],
            'one heavy picture loaded with every page' => [
                'picture_weight', null, ['kb' => 640, 'pictures' => 1, 'per' => 'page'],
                ['asks for 1 picture, about 640 KB, with every page'],
            ],
            'a picture without a text' => ['picture_without_alt', 3, [], ['The banner “Spa” has no alternative text']],
            'a link to an empty category, in one store view' => [
                'without_products', 3, [],
                ['“Spa” leads to a category without products', 'Only in Polski. It is left out of the menu until'],
            ],
            'a submenu the keyboard cannot open' => ['keyboard_openers', 3, [], ['“Spa” has no submenu button']],
            'a check another module adds' => ['of_a_module', null, [], ['Additional menu check']],
        ];
    }

    /**
     * @param string $code
     * @param int|null $storeId
     * @param array<string, string|int> $facts
     * @param list<string> $said
     */
    #[DataProvider('findings')]
    public function testEachFindingHasItsOwnWords(string $code, ?int $storeId, array $facts, array $said): void
    {
        $rows = $this->rows($code, $storeId, $facts, false);

        self::assertCount(1, $rows);
        self::assertNull($rows[0]['version']);
        foreach ($said as $words) {
            self::assertStringContainsString($words, $rows[0]['title'] . ' ' . $rows[0]['detail']);
        }
    }

    public function testAFindingOfACampaignNamesTheCampaignAndLeadsToIt(): void
    {
        [$row] = $this->rows('picture_without_alt', null, [], true);

        self::assertStringStartsWith('In Campaign 5. ', $row['detail']);
        self::assertSame(5, $row['version']);
    }

    public function testNothingIsSaidOfALinkThatHasItsOwnRowOrOfAnAddressNobodyAskedYet(): void
    {
        self::assertSame([], $this->rows('switched_off', null, ['kind' => 'cms', 'place' => 'link'], false));
        self::assertSame([], $this->rows('outside_address', null, ['outcome' => 'unchecked'] + self::DEAD, false));
        self::assertSame([], $this->rows('outside_address', null, ['outcome' => 'refused'] + self::DEAD, false));
    }

    /**
     * @param string $code
     * @param int|null $storeId
     * @param array<string, string|int> $facts
     * @param bool $campaign
     * @return list<array{title: string, detail: string, version: int|null}>
     */
    private function rows(string $code, ?int $storeId, array $facts, bool $campaign): array
    {
        $stores = $this->createStub(StoreViews::class);
        $stores->method('all')->willReturn([
            1 => ['id' => 1, 'name' => 'English', 'theme' => null],
            3 => ['id' => 3, 'name' => 'Polski', 'theme' => null],
        ]);
        $stores->method('defaultId')->willReturn(1);
        $names = new PartNames($stores, $this->createStub(TreeLinksInterface::class));

        return (new DeskChecks($stores, $names, new PlainDates()))->rows([[
            'finding' => (new CheckFixture())->create($code, FindingTone::Warn, 'spa', $storeId, $facts),
            'tree' => new Tree([CheckFixture::part('spa', 'item', ['t' => ['*' => 'Spa']])]),
            'campaign' => $campaign ? ScheduleFixture::campaign(5, '2026-11-27 00:00:00', '2026-12-01 00:00:00') : null,
        ]], 1);
    }
}
