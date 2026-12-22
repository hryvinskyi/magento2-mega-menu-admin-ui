<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Magento\Framework\App\RequestInterface;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * The menu the Versions page is opened for: the one its address names, or, when the module's tab opens the page
 * without one, the first of the shop's menus by name
 */
class PageMenu
{
    /**
     * @param VersionsRequest $requests
     * @param MenuRepositoryInterface $menus
     */
    public function __construct(
        private readonly VersionsRequest $requests,
        private readonly MenuRepositoryInterface $menus
    ) {
    }

    /**
     * Get the menu a request opens the Versions page for
     *
     * @param RequestInterface $request
     * @return MenuInterface|null Null when the address names none and the shop has no menu
     * @throws InvalidWizardRequestException When the address names a menu that is no whole number
     * @throws NoSuchEntityException When no menu has the id the address names
     */
    public function of(RequestInterface $request): ?MenuInterface
    {
        $menuId = $this->requests->pageMenu($request);

        return $menuId === null ? $this->menus->getList()[0] ?? null : $this->menus->get($menuId);
    }
}
