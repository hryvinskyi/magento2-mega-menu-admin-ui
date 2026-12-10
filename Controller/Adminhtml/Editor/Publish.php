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
 * Makes the stored draft of the menu its address names live, as the signed-in admin: nothing in; out,
 * `{"version"}` — the number the new live version got
 *
 * The body carries nothing, because what goes live is the draft the shop has stored and not anything a request
 * could send. Publishing is a rule of its own, so a role may change menus without holding it and hold it without
 * changing menus. A draft that does not differ from the version in effect is 422 with the reason, which the screen
 * says in its own words.
 */
class Publish extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::PUBLISH;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/publish';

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
     * Read the menu from the address, publish its draft, and answer the outcome
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.publish', function (): array {
            return $this->publishing->publish($this->requests->menuId($this->getRequest()));
        });
    }
}
