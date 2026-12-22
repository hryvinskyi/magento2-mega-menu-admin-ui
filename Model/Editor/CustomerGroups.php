<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Magento\Customer\Api\Data\GroupInterface;
use Magento\Customer\Api\GroupManagementInterface;
use Magento\Framework\Exception\LocalizedException;

/**
 * The customer groups of the shop, as the editor names them: the group of visitors who are not signed in first, then
 * every group a signed-in customer can be in
 *
 * The visitors' group is named as a person reads it, since the shop keeps it under a code written in capitals.
 *
 * The first is the default: a visitor is in it until they sign in, so a screen that shows a visit shows that one.
 *
 * @phpstan-type GroupShape array{id: int, code: string}
 */
class CustomerGroups
{
    /**
     * @param GroupManagementInterface $groups
     */
    public function __construct(private readonly GroupManagementInterface $groups)
    {
    }

    /**
     * Every customer group, the default first
     *
     * @return list<GroupShape>
     * @throws LocalizedException When the shop's groups cannot be read
     */
    public function all(): array
    {
        $all = [['id' => $this->defaultId(), 'code' => (string)__('Not logged in')]];
        foreach ($this->groups->getLoggedInGroups() as $group) {
            $all[] = $this->shape($group);
        }

        return $all;
    }

    /**
     * The group of visitors who are not signed in
     *
     * @return int
     * @throws LocalizedException When the shop's groups cannot be read
     */
    public function defaultId(): int
    {
        return (int)$this->groups->getNotLoggedInGroup()->getId();
    }

    /**
     * Whether the shop has a customer group
     *
     * @param int $groupId
     * @return bool
     * @throws LocalizedException When the shop's groups cannot be read
     */
    public function has(int $groupId): bool
    {
        return in_array($groupId, array_column($this->all(), 'id'), true);
    }

    /**
     * @param GroupInterface $group
     * @return GroupShape
     */
    private function shape(GroupInterface $group): array
    {
        return ['id' => (int)$group->getId(), 'code' => (string)$group->getCode()];
    }
}
