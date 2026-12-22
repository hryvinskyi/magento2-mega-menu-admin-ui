<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor\Rule;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\CustomerGroups;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule\WhoSees;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\ViewAsPages;
use Hryvinskyi\MegaMenuApi\Api\Data\Visit\VisitInterface;
use Hryvinskyi\MegaMenuApi\Api\Rule\RuleTryingInterface;
use Hryvinskyi\MegaMenuApi\Api\VisitFactoryInterface;
use Magento\Customer\Api\Data\GroupInterface;
use Magento\Customer\Api\GroupManagementInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Clock\ClockInterface;

/**
 * Who sees a part with a rule: every customer group, one answer for each stretch of days, on one page
 *
 * The stretches start on the store view's today and are cut at the days on which the rule's answer can change;
 * neighbouring stretches in which every group gets the same answer are one. Each answer is the engine's own for a
 * visit of that group, on the first day of the stretch, to the page chosen.
 *
 * The store view's today is 10 December 2026. The shop has two customer groups: guests (0) and Wholesale (2).
 */
class WhoSeesTest extends TestCase
{
    private const MENU = 7;
    private const STORE = 1;
    private const TODAY = '2026-12-10';

    /**
     * @return array<string, array{
     *     \Closure(VisitInterface): bool,
     *     list<string>,
     *     string,
     *     list<array{from: string, to: string|null}>,
     *     list<list<bool>>
     * }>
     */
    public static function rules(): array
    {
        $fromTheTwentieth = static fn (VisitInterface $visit): bool => $visit->getDate() >= '2026-12-20';

        return [
            'a rule shown from a day to come, for both groups' => [
                $fromTheTwentieth,
                ['2026-12-20'],
                'home',
                [['from' => self::TODAY, 'to' => '2026-12-19'], ['from' => '2026-12-20', 'to' => null]],
                [[false, true], [false, true]],
            ],
            'a rule whose only change day is already past' => [
                static fn (VisitInterface $visit): bool => $visit->getDate() >= '2026-12-01',
                ['2026-12-01'],
                'home',
                [['from' => self::TODAY, 'to' => null]],
                [[true], [true]],
            ],
            'two stretches in which every group gets the same answer' => [
                $fromTheTwentieth,
                ['2026-12-15', '2026-12-20'],
                'home',
                [['from' => self::TODAY, 'to' => '2026-12-19'], ['from' => '2026-12-20', 'to' => null]],
                [[false, true], [false, true]],
            ],
            'a rule about one customer group' => [
                static fn (VisitInterface $visit): bool => $visit->getCustomerGroupId() === 2,
                [],
                'home',
                [['from' => self::TODAY, 'to' => null]],
                [[false], [true]],
            ],
            'a rule about the cart, asked on the home page' => [
                static fn (VisitInterface $visit): bool => $visit->getPageType() === 'cart',
                [],
                'home',
                [['from' => self::TODAY, 'to' => null]],
                [[false], [false]],
            ],
            'a rule about the cart, asked on the cart' => [
                static fn (VisitInterface $visit): bool => $visit->getPageType() === 'cart',
                [],
                'cart',
                [['from' => self::TODAY, 'to' => null]],
                [[true], [true]],
            ],
        ];
    }

    /**
     * @param \Closure(VisitInterface): bool $holds
     * @param list<string> $changeDays
     * @param list<array{from: string, to: string|null}> $stretches
     * @param list<list<bool>> $shown For guests, then Wholesale
     */
    #[DataProvider('rules')]
    public function testEachGroupHasOneAnswerForEachStretchOfDaysCutWhereTheRulesAnswerCanChange(
        \Closure $holds,
        array $changeDays,
        string $page,
        array $stretches,
        array $shown
    ): void {
        $table = $this->whoSees($holds, $changeDays)->table(self::MENU, ['aggregator' => 'all'], self::STORE, $page);

        self::assertSame(
            [
                'stretches' => $stretches,
                'rows' => [
                    ['groupId' => 0, 'name' => 'Not logged in', 'shown' => $shown[0]],
                    ['groupId' => 2, 'name' => 'Wholesale', 'shown' => $shown[1]],
                ],
            ],
            $table
        );
    }

    public function testAPageTheMenuCannotTellApartIsRefused(): void
    {
        $whoSees = $this->whoSees(static fn (): bool => true, []);

        try {
            $whoSees->table(self::MENU, ['aggregator' => 'all'], self::STORE, 'cat:99');
            self::fail('A page the menu cannot tell apart was asked about.');
        } catch (InvalidWizardRequestException $refusal) {
            self::assertSame('page', $refusal->getReason());
        }
    }

    /**
     * Who sees it, with an engine whose rule holds as a test says and changes on the days it gives
     *
     * @param \Closure(VisitInterface): bool $holds
     * @param list<string> $changeDays
     * @return WhoSees
     */
    private function whoSees(\Closure $holds, array $changeDays): WhoSees
    {
        $rules = $this->createStub(RuleTryingInterface::class);
        $rules->method('holds')->willReturnCallback(
            static fn (array $rule, VisitInterface $visit): bool => $holds($visit)
        );
        $rules->method('changeDays')->willReturn($changeDays);

        $visits = $this->createStub(VisitFactoryInterface::class);
        $visits->method('forPage')->willReturnCallback(
            function (
                int $storeId,
                int $groupId,
                string $pageType,
                ?int $categoryId = null,
                ?string $cmsPage = null,
                ?string $date = null
            ): VisitInterface {
                $visit = $this->createStub(VisitInterface::class);
                $visit->method('getStoreId')->willReturn($storeId);
                $visit->method('getCustomerGroupId')->willReturn($groupId);
                $visit->method('getPageType')->willReturn($pageType);
                $visit->method('getDate')->willReturn($date ?? self::TODAY);

                return $visit;
            }
        );

        $pages = $this->createStub(ViewAsPages::class);
        $pages->method('find')->willReturnCallback(
            static fn (int $menuId, int $storeId, string $value): ?array => in_array($value, ['home', 'cart'], true)
                ? [
                    'value' => $value,
                    'label' => ucfirst($value),
                    'visit' => ['pageType' => $value, 'categoryId' => null, 'cmsPage' => null],
                ]
                : null
        );

        $clock = $this->createStub(ClockInterface::class);
        $clock->method('now')->willReturn(new \DateTimeImmutable(self::TODAY . ' 18:00:00'));
        $clocks = $this->createStub(StoreClocksInterface::class);
        $clocks->method('forStore')->willReturnMap([[self::STORE, $clock]]);

        return new WhoSees($rules, $visits, new CustomerGroups($this->customerGroups()), $pages, $clocks);
    }

    /**
     * The shop's customer groups: guests and Wholesale
     *
     * @return GroupManagementInterface
     */
    private function customerGroups(): GroupManagementInterface
    {
        $group = function (int $id, string $code): GroupInterface {
            $group = $this->createStub(GroupInterface::class);
            $group->method('getId')->willReturn($id);
            $group->method('getCode')->willReturn($code);

            return $group;
        };
        $groups = $this->createStub(GroupManagementInterface::class);
        $groups->method('getNotLoggedInGroup')->willReturn($group(0, 'NOT LOGGED IN'));
        $groups->method('getLoggedInGroups')->willReturn([$group(2, 'Wholesale')]);

        return $groups;
    }
}
