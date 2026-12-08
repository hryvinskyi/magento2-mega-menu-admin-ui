<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Magento\Framework\App\Request\Http;

/**
 * The origin of the page the admin has the editor open on: the scheme, the host and the port the browser asked for
 *
 * The storefront's render tells the editor's page what a visitor did in it, and it addresses that page by this origin,
 * so it is the origin of the request itself and not the one the shop is configured with: the two differ when the
 * admin is reached through another host or a proxy.
 */
class EditorOrigin
{
    /**
     * @param Http $request The admin request the editor's page is rendered for
     */
    public function __construct(private readonly Http $request)
    {
    }

    /**
     * Get the origin, such as `https://admin.shop.test:8443`
     *
     * @return string
     */
    public function get(): string
    {
        $scheme = $this->request->isSecure() ? 'https' : 'http';

        return $scheme . '://' . (string)$this->request->getHttpHost(false);
    }
}
