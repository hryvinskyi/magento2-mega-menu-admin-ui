<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuApi\Api\Data\NewMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\NewMenuFactoryInterface;

/**
 * Reads the members of a Menus endpoint's JSON body strictly, as the island sends them
 *
 * A member that is missing or of another type refuses the request with the member's name as its reason, so the
 * endpoint answers 400 and nothing is guessed. Only shapes are checked here: whether a name, a place, a store view
 * or a seed holds is the engine's to say.
 */
class MenuRequest
{
    /**
     * @param NewMenuFactoryInterface $newMenus
     */
    public function __construct(private readonly NewMenuFactoryInterface $newMenus)
    {
    }

    /**
     * Read a new menu: `{"name", "place", "stores": [ids], "seed", "copyOf": id or null}`, `copyOf` optional
     *
     * @param array<mixed> $body
     * @return NewMenuInterface
     * @throws InvalidWizardRequestException When a member is missing or mistyped
     */
    public function newMenu(array $body): NewMenuInterface
    {
        $copyOf = $body['copyOf'] ?? null;
        if ($copyOf !== null && !is_int($copyOf)) {
            $this->refuse('copyOf');
        }

        return $this->newMenus->create(
            $this->name($body),
            $this->text($body, 'place'),
            $this->storeIds($body),
            $this->text($body, 'seed'),
            $copyOf
        );
    }

    /**
     * Read the menu an action is on: `{"id"}`
     *
     * @param array<mixed> $body
     * @return int
     * @throws InvalidWizardRequestException When the id is missing or not a whole number
     */
    public function menuId(array $body): int
    {
        $id = $body['id'] ?? null;
        if (!is_int($id)) {
            $this->refuse('id');
        }

        return $id;
    }

    /**
     * Read a menu's name: `{"name"}`, as typed
     *
     * @param array<mixed> $body
     * @return string
     * @throws InvalidWizardRequestException When the name is missing or not text
     */
    public function name(array $body): string
    {
        return $this->text($body, 'name');
    }

    /**
     * Read a member that must be text
     *
     * @param array<mixed> $body
     * @param string $member
     * @return string
     * @throws InvalidWizardRequestException
     */
    private function text(array $body, string $member): string
    {
        $value = $body[$member] ?? null;
        if (!is_string($value)) {
            $this->refuse($member);
        }

        return $value;
    }

    /**
     * Read the store views: a list of ids
     *
     * @param array<mixed> $body
     * @return list<int>
     * @throws InvalidWizardRequestException
     */
    private function storeIds(array $body): array
    {
        $stores = $body['stores'] ?? null;
        if (!is_array($stores) || !array_is_list($stores)) {
            $this->refuse('stores');
        }
        $storeIds = [];
        foreach ($stores as $storeId) {
            if (!is_int($storeId)) {
                $this->refuse('stores');
            }
            $storeIds[] = $storeId;
        }

        return $storeIds;
    }

    /**
     * Refuse the request for a member that is missing or mistyped
     *
     * @param string $member
     * @return never
     * @throws InvalidWizardRequestException
     */
    private function refuse(string $member): never
    {
        throw new InvalidWizardRequestException(
            $member,
            sprintf('The body\'s "%s" is missing or not of its type.', $member)
        );
    }
}
