<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuApi\Api\Exception\NothingToPublishException;
use Hryvinskyi\MegaMenuApi\Api\PublishingInterface;
use Magento\Framework\Exception\AuthenticationException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * Making the stored draft of one menu live, recorded against the signed-in admin
 *
 * What goes live is the draft as the shop has it stored, never anything the request carries: the screen saves
 * first and publishes after, so what a person is looking at is what visitors are given. Who published it is read
 * from the session, as every change of a menu is.
 *
 * Holds no rule of publishing: the engine decides what the new version holds, which headers it takes and whether
 * there is anything to publish at all, and its refusal travels on to be answered as itself.
 */
class DraftPublishing
{
    /**
     * @param PublishingInterface $publishing
     * @param SignedInAdmin $admin
     */
    public function __construct(
        private readonly PublishingInterface $publishing,
        private readonly SignedInAdmin $admin
    ) {
    }

    /**
     * Publish a menu's draft
     *
     * @param int $menuId
     * @return array{version: int} The number the new live version got
     * @throws NothingToPublishException When the draft does not differ from the version in effect
     * @throws NoSuchEntityException When no menu has the id
     * @throws AuthenticationException When no admin is signed in
     */
    public function publish(int $menuId): array
    {
        $version = $this->publishing->publish($menuId, $this->admin->userName());

        return ['version' => (int) $version->getNumber()];
    }
}
