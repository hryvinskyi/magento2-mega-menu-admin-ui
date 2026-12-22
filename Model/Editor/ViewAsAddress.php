<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidPreviewVisitException;
use Hryvinskyi\MegaMenuApi\Api\Preview\PreviewVisitFactoryInterface;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * The address of the preview of a "View as" choice: the draft rendered as a visit of a customer group, on a day, to
 * a page of the menu, signed by the storefront
 *
 * A customer group the shop does not have and a page the menu cannot tell apart are refused here; a day, or any other
 * fact of the visit, the storefront will not sign is refused by the storefront. Each refusal names the member of the
 * request the screen chose it with. A shop in which no module writes preview addresses has none.
 */
class ViewAsAddress
{
    /** The member of a request each fact of a visit is chosen with */
    private const MEMBERS = [
        InvalidPreviewVisitException::CUSTOMER_GROUP => self::GROUP,
        InvalidPreviewVisitException::DATE => 'day',
        InvalidPreviewVisitException::PAGE_TYPE => self::PAGE,
        InvalidPreviewVisitException::CATEGORY => self::PAGE,
        InvalidPreviewVisitException::CMS_PAGE => self::PAGE,
    ];
    private const GROUP = 'groupId';
    private const PAGE = 'page';

    /**
     * @param PreviewAddresses $addresses
     * @param PreviewVisitFactoryInterface $visits
     * @param CustomerGroups $groups
     * @param ViewAsPages $pages
     */
    public function __construct(
        private readonly PreviewAddresses $addresses,
        private readonly PreviewVisitFactoryInterface $visits,
        private readonly CustomerGroups $groups,
        private readonly ViewAsPages $pages
    ) {
    }

    /**
     * The address of the draft rendered as a visit
     *
     * @param int $menuId
     * @param int $storeId
     * @param int $groupId
     * @param string $day `Y-m-d`, in the store view's calendar
     * @param string $page A page of the menu, as a "View as" choice names it
     * @return array{address: string|null} Null in a shop in which nothing writes an address
     * @throws InvalidWizardRequestException When the group, the day or the page names no visit, with that member
     * @throws NoSuchEntityException When no menu has the id
     * @throws LocalizedException When the shop's customer groups or the store view's catalogue cannot be read
     */
    public function of(int $menuId, int $storeId, int $groupId, string $day, string $page): array
    {
        if (!$this->groups->has($groupId)) {
            throw new InvalidWizardRequestException(
                self::GROUP,
                sprintf('The shop has no customer group %d.', $groupId)
            );
        }
        $visit = $this->pages->find($menuId, $storeId, $page)['visit'] ?? throw new InvalidWizardRequestException(
            self::PAGE,
            sprintf('Menu %d tells no page "%s" apart.', $menuId, $page)
        );
        try {
            return ['address' => $this->addresses->ofVisit(
                $menuId,
                $storeId,
                $this->visits->create($groupId, $day, $visit['pageType'], $visit['categoryId'], $visit['cmsPage'])
            )];
        } catch (InvalidPreviewVisitException $refusal) {
            throw new InvalidWizardRequestException(
                self::MEMBERS[$refusal->getFact()] ?? self::PAGE,
                $refusal->getMessage(),
                $refusal
            );
        }
    }
}
