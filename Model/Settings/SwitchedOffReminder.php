<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Settings;

use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\MegaMenuApi\Api\Config\MenuSwitchInterface;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Store\Model\ScopeInterface;

/**
 * The reminder at the top of the module's settings page that the module is switched off in the scope shown
 *
 * A website can override the default. Only report that every store view is off when none of them is enabled.
 */
class SwitchedOffReminder
{
    public const SECTION = 'hryvinskyi_mega_menu';

    /**
     * @param ScopeConfigInterface $config
     * @param StoreViewListInterface $stores
     */
    public function __construct(
        private readonly ScopeConfigInterface $config,
        private readonly StoreViewListInterface $stores
    ) {
    }

    /**
     * Get the reminder for a configuration page
     *
     * @param string $section The section the page shows
     * @param int|null $websiteId The website of the scope shown; null at the default scope
     * @param int|null $storeId The store view of the scope shown; null unless a store view is shown
     * @return string|null Null when the page holds no reminder
     */
    public function sentence(string $section, ?int $websiteId, ?int $storeId): ?string
    {
        if ($section !== self::SECTION) {
            return null;
        }
        if ($storeId !== null) {
            return $this->unlessEnabled(ScopeInterface::SCOPE_STORES, $storeId, $this->ofTheWebsite());
        }
        if ($websiteId !== null) {
            return $this->unlessEnabled(ScopeInterface::SCOPE_WEBSITES, $websiteId, $this->ofTheWebsite());
        }

        if ($this->config->isSetFlag(MenuSwitchInterface::XML_PATH_ENABLED)) {
            return null;
        }
        foreach ($this->stores->all() as $store) {
            $id = $store['id'];
            if ($this->config->isSetFlag(MenuSwitchInterface::XML_PATH_ENABLED, ScopeInterface::SCOPE_STORES, $id)) {
                return (string)__(
                    'Mega Menu is switched off by default. Websites that enable it still show their menus.'
                );
            }
        }

        return (string)__(
            'Mega Menu is switched off. Every store view shows its theme’s own menu; the menus, their versions '
            . 'and their schedules are kept.'
        );
    }

    /**
     * The reminder, unless "Enabled" is Yes in a scope
     *
     * @param string $scopeType
     * @param int|null $scopeId
     * @param string $reminder
     * @return string|null
     */
    private function unlessEnabled(string $scopeType, ?int $scopeId, string $reminder): ?string
    {
        return $this->config->isSetFlag(MenuSwitchInterface::XML_PATH_ENABLED, $scopeType, $scopeId)
            ? null
            : $reminder;
    }

    /**
     * The reminder for the store views of one website
     *
     * @return string
     */
    private function ofTheWebsite(): string
    {
        return (string) __(
            'Mega Menu is switched off. Every store view of this website shows its theme’s own menu; the menus, '
            . 'their versions and their schedules are kept.'
        );
    }
}
