<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftPublishing;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Takes away the publish of the menu its address names that waits for its time, as the signed-in admin: nothing in;
 * out, `{"pending"}` — the publish that still waits, which is none
 *
 * The draft stays as it is, and what visitors see does not change. Taking a publish back is publishing, so it takes
 * that right.
 */
class PublishCancel extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::PUBLISH;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/publishCancel';

    /**
     * @param Context $context
     * @param EditorRequest $requests
     * @param DraftPublishing $publishing
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly EditorRequest $requests,
        private readonly DraftPublishing $publishing,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu from the address, take its waiting publish away, and answer the outcome
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.publishCancel', function (): array {
            return $this->publishing->cancel($this->requests->menuId($this->getRequest()));
        });
    }
}
