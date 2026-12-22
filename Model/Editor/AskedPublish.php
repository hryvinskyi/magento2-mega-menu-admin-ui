<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuApi\Api\Version\PublishRequestsInterface;
use Magento\Framework\Exception\AuthenticationException;

/**
 * The request to publish that stands on a menu's draft, as a screen tells of it: who asked, when, and whether that
 * is the admin who looks at the screen, since only the asker may take it back
 *
 * @phpstan-import-type MomentShape from Moments
 * @phpstan-type AskedShape array{by: string, on: MomentShape, mine: bool}
 */
class AskedPublish
{
    /**
     * @param PublishRequestsInterface $requests
     * @param Moments $moments
     * @param SignedInAdmin $admin
     */
    public function __construct(
        private readonly PublishRequestsInterface $requests,
        private readonly Moments $moments,
        private readonly SignedInAdmin $admin
    ) {
    }

    /**
     * Get the request that stands on a menu's draft
     *
     * @param int $menuId
     * @return AskedShape|null Null when nobody asked
     * @throws AuthenticationException When a request stands and no admin is signed in
     */
    public function of(int $menuId): ?array
    {
        $request = $this->requests->of($menuId);

        return $request === null ? null : [
            'by' => $request->getAskedBy(),
            'on' => $this->moments->of($request->getAskedAt()),
            'mine' => $request->getAskedBy() === $this->admin->userName(),
        ];
    }
}
