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
use Hryvinskyi\MegaMenuApi\Api\Version\PublishRequestingInterface;
use Magento\Framework\Exception\AuthenticationException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * Asking, as the signed-in admin, for a menu's draft to be published by someone who may, and taking that back
 *
 * Holds no rule of the request: the engine keeps one for a draft, refuses one for a draft with nothing to publish,
 * lets go of it when the draft is published or withdrawn, and lets only the asker take it back.
 *
 * @phpstan-import-type AskedShape from AskedPublish
 */
class PublishAsking
{
    /**
     * @param PublishRequestingInterface $requesting
     * @param AskedPublish $asked
     * @param SignedInAdmin $admin
     */
    public function __construct(
        private readonly PublishRequestingInterface $requesting,
        private readonly AskedPublish $asked,
        private readonly SignedInAdmin $admin
    ) {
    }

    /**
     * Ask for a menu's draft to be published
     *
     * @param int $menuId
     * @return array{asked: AskedShape|null, already: bool} The request that stands now, and whether it stood before
     * @throws NothingToPublishException When the draft does not differ from the version in effect
     * @throws NoSuchEntityException When no menu has the id
     * @throws AuthenticationException When no admin is signed in
     */
    public function ask(int $menuId): array
    {
        $left = $this->requesting->ask($menuId, $this->admin->userName());

        return ['asked' => $this->asked->of($menuId), 'already' => !$left];
    }

    /**
     * Take back what the signed-in admin asked for
     *
     * @param int $menuId
     * @return array{asked: AskedShape|null} The request that still stands: none, or someone else's
     * @throws NoSuchEntityException When no menu has the id
     * @throws AuthenticationException When no admin is signed in
     */
    public function takeBack(int $menuId): array
    {
        $this->requesting->takeBack($menuId, $this->admin->userName());

        return ['asked' => $this->asked->of($menuId)];
    }
}
