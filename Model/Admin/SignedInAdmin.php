<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Admin;

use Magento\Backend\Model\Auth\Session;
use Magento\Framework\Exception\AuthenticationException;

/**
 * The admin signed in to the backend session of the request, as the engine records who changed a menu
 *
 * The name is read from the session, never from anything the browser sent.
 */
class SignedInAdmin
{
    /**
     * @param Session $session
     */
    public function __construct(private readonly Session $session)
    {
    }

    /**
     * Get the signed-in admin's user name
     *
     * @return string
     * @throws AuthenticationException When no admin is signed in, so no change is recorded for nobody
     */
    public function userName(): string
    {
        $userName = $this->session->getUser()?->getUserName();
        if (!is_string($userName) || $userName === '') {
            throw new AuthenticationException(__('Sign in to the admin to change a menu.'));
        }

        return $userName;
    }
}
