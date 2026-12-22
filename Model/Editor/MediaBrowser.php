<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\AdminUi\Api\Page\KeyedAdminUrlInterface;
use Magento\Framework\AuthorizationInterface;

/**
 * The address of the shop's media browser, for an admin who may use it
 *
 * The media browser checks its own permission, so an admin without it would open a window that refuses them; the
 * editor is given no address instead and says the picture cannot be chosen here. The address is the browser's own
 * page; the screen adds the element the chosen picture goes into.
 */
class MediaBrowser
{
    private const MEDIA_GALLERY = 'Magento_Cms::media_gallery';
    private const BROWSER = 'cms/wysiwyg_images/index';

    /**
     * @param AuthorizationInterface $authorization
     * @param KeyedAdminUrlInterface $urls
     */
    public function __construct(
        private readonly AuthorizationInterface $authorization,
        private readonly KeyedAdminUrlInterface $urls
    ) {
    }

    /**
     * The media browser's address, or null for an admin who may not use it
     *
     * @return string|null
     */
    public function address(): ?string
    {
        return $this->authorization->isAllowed(self::MEDIA_GALLERY) ? $this->urls->getUrl(self::BROWSER) : null;
    }
}
