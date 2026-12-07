<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenusDocument;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers the Menus page's document alone, the one the page draws from when it opens: what the page loads again when
 * the admin tries again after the list could not be loaded
 */
class Content extends Action implements HttpGetActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/menus/content';

    /**
     * @param Context $context
     * @param MenusDocument $document
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly MenusDocument $document,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Answer the document
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.menus.content', fn (): array => $this->document->build());
    }
}
