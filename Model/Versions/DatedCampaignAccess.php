<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\Refusal\PublishNotAllowedException;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Magento\Framework\AuthorizationInterface;

/**
 * Who may change a campaign: one with dates changes what visitors see when it runs, as a publish does, so giving a
 * campaign dates, or saving or deleting one that has them, takes the right to publish; a campaign without dates
 * before and after the change reaches no visitor, and the right to change menus, which the endpoint asks for
 * itself, is enough
 *
 * Every endpoint that changes a campaign asks here, so the rule is in one place rather than in each of them.
 */
class DatedCampaignAccess
{
    /**
     * @param AuthorizationInterface $authorization
     */
    public function __construct(private readonly AuthorizationInterface $authorization)
    {
    }

    /**
     * Whether the signed-in admin's role may give a campaign dates
     *
     * @return bool
     */
    public function mayGiveDates(): bool
    {
        return $this->authorization->isAllowed(AdminResources::PUBLISH);
    }

    /**
     * Refuse a change of a campaign the signed-in admin's role may not make
     *
     * @param VersionInterface|null $before The campaign as it is stored; null for a new one
     * @param bool $datedAfter Whether the campaign has dates once the change is made
     * @return void
     * @throws PublishNotAllowedException When the campaign has dates before or after and the role may not publish
     */
    public function check(?VersionInterface $before, bool $datedAfter): void
    {
        $datedBefore = $before !== null && $before->getStartsAt() !== null;
        if (($datedBefore || $datedAfter) && !$this->mayGiveDates()) {
            throw new PublishNotAllowedException(
                __('A campaign with dates is changed only by a role that may publish the menu.')
            );
        }
    }
}
