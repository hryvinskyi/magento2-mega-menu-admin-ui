<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\CustomerGroups;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PreviewAddresses;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\ViewAsAddress;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\ViewAsPages;
use Hryvinskyi\MegaMenuApi\Api\Data\Preview\PreviewVisitInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidPreviewVisitException;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewAddressInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewAddressProviderInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewVisitFactoryInterface;
use Hryvinskyi\StorefrontPreviewAdminUi\Model\EditorOrigin;
use Magento\Customer\Api\Data\GroupInterface;
use Magento\Customer\Api\GroupManagementInterface;
use Magento\Framework\App\Request\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The address of the preview of a "View as" choice: the draft rendered as a visit of a customer group, on a day, to
 * a page, signed by the storefront
 *
 * A customer group the shop does not have, a page the menu cannot tell apart, and a day or any other fact the
 * storefront will not sign are refused with the member of the request that names them, so the screen can say which
 * choice is wrong. A shop in which no module writes preview addresses has none.
 */
class ViewAsAddressTest extends TestCase
{
    private const MENU = 7;
    private const STORE = 1;
    private const WHOLESALE = 2;

    public function testTheAddressIsTheStorefrontsSignedAddressOfTheVisitTheChoiceStandsFor(): void
    {
        self::assertSame(
            ['address' => 'https://shop.test/preview/7/1?g=2&d=2026-12-24&p=category&c=12&m='],
            $this->viewAs($this->writer())->of(self::MENU, self::STORE, self::WHOLESALE, '2026-12-24', 'cat:12')
        );
    }

    /**
     * @return array<string, array{int, string, string, string}>
     */
    public static function refusedChoices(): array
    {
        return [
            'a customer group the shop does not have' => [5, '2026-12-24', 'cat:12', 'groupId'],
            'a page the menu cannot tell apart' => [self::WHOLESALE, '2026-12-24', 'cat:99', 'page'],
            'a day the calendar does not have' => [self::WHOLESALE, '2026-02-30', 'cat:12', 'day'],
        ];
    }

    #[DataProvider('refusedChoices')]
    public function testAChoiceThatNamesNoVisitIsRefusedWithTheMemberThatNamesIt(
        int $groupId,
        string $day,
        string $page,
        string $member
    ): void {
        $viewAs = $this->viewAs($this->writer());

        try {
            $viewAs->of(self::MENU, self::STORE, $groupId, $day, $page);
            self::fail('A choice that names no visit was given an address.');
        } catch (InvalidWizardRequestException $refusal) {
            self::assertSame($member, $refusal->getReason());
        }
    }

    public function testAShopInWhichNoModuleWritesPreviewAddressesHasNone(): void
    {
        self::assertSame(
            ['address' => null],
            $this->viewAs(null)->of(self::MENU, self::STORE, self::WHOLESALE, '2026-12-24', 'cat:12')
        );
    }

    /**
     * A storefront that signs a visit by writing its facts into the address, and refuses a day no calendar has
     *
     * @return PreviewAddressInterface
     */
    private function writer(): PreviewAddressInterface
    {
        $writer = $this->createStub(PreviewAddressInterface::class);
        $writer->method('urlOf')->willReturnCallback(
            static function (int $menuId, int $storeId, string $origin, ?PreviewVisitInterface $as): string {
                if ($as === null || !checkdate(
                    (int) substr($as->getDate(), 5, 2),
                    (int) substr($as->getDate(), 8, 2),
                    (int) substr($as->getDate(), 0, 4)
                )) {
                    throw new InvalidPreviewVisitException(InvalidPreviewVisitException::DATE, 'No such day.');
                }

                return sprintf(
                    'https://shop.test/preview/%d/%d?g=%d&d=%s&p=%s&c=%s&m=%s',
                    $menuId,
                    $storeId,
                    $as->getCustomerGroupId(),
                    $as->getDate(),
                    $as->getPageType(),
                    (string) $as->getCategoryId(),
                    (string) $as->getCmsPage()
                );
            }
        );

        return $writer;
    }

    /**
     * The address of a choice, over the storefront given, in a shop of guests and Wholesale whose menu tells category
     * 12 apart
     *
     * @param PreviewAddressInterface|null $writer
     * @return ViewAsAddress
     */
    private function viewAs(?PreviewAddressInterface $writer): ViewAsAddress
    {
        $visits = $this->createStub(PreviewVisitFactoryInterface::class);
        $visits->method('create')->willReturnCallback(
            function (
                int $groupId,
                string $date,
                string $pageType,
                ?int $categoryId = null,
                ?string $cmsPage = null
            ): PreviewVisitInterface {
                $visit = $this->createStub(PreviewVisitInterface::class);
                $visit->method('getCustomerGroupId')->willReturn($groupId);
                $visit->method('getDate')->willReturn($date);
                $visit->method('getPageType')->willReturn($pageType);
                $visit->method('getCategoryId')->willReturn($categoryId);
                $visit->method('getCmsPage')->willReturn($cmsPage);

                return $visit;
            }
        );

        $pages = $this->createStub(ViewAsPages::class);
        $pages->method('find')->willReturnCallback(
            static fn (int $menuId, int $storeId, string $value): ?array => $value === 'cat:12'
                ? [
                    'value' => $value,
                    'label' => 'Category: Bags',
                    'visit' => ['pageType' => 'category', 'categoryId' => 12, 'cmsPage' => null],
                ]
                : null
        );

        $request = $this->createStub(Http::class);
        $request->method('isSecure')->willReturn(true);
        $request->method('getHttpHost')->willReturn('admin.shop.test');

        return new ViewAsAddress(
            new PreviewAddresses(
                new EditorOrigin($request),
                $this->createConfiguredStub(PreviewAddressProviderInterface::class, ['writer' => $writer]),
                $visits,
                'home'
            ),
            $visits,
            new CustomerGroups($this->customerGroups()),
            $pages
        );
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
        $groups->method('getLoggedInGroups')->willReturn([$group(self::WHOLESALE, 'Wholesale')]);

        return $groups;
    }
}
