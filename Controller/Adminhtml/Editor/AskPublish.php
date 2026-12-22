<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PublishAsking;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Asks, as the signed-in admin, for the draft of the menu its address names to be published: nothing in; out,
 * `{"asked": {"by", "on", "mine"}, "already"}` — the request that stands now, and whether it stood before
 *
 * It is for a role that changes menus and may not publish them, so changing menus opens it. What is asked for is the
 * draft as the shop has stored it: the screen saves first. A draft that does not differ from what is live is 422
 * with that reason.
 */
class AskPublish extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::MENUS;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/askPublish';

    /**
     * @param Context $context
     * @param EditorRequest $requests
     * @param PublishAsking $asking
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly EditorRequest $requests,
        private readonly PublishAsking $asking,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu from the address, leave the request on its draft, and answer it
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.askPublish', function (): array {
            return $this->asking->ask($this->requests->menuId($this->getRequest()));
        });
    }
}
