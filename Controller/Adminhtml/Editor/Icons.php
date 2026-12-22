<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorIcons;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers a page of the icons a person may choose for a part: in, `set`, `words` and `offset` in the address; out,
 * `{"viewBox", "attributes": {name: value}, "icons": [{"name", "paths"}], "sets": [{"code", "found"}]}` — at
 * most 120 icons of the set found by the words, from the offset, and how many every offered set has for those words.
 * A set the shop does not offer is refused with 400 `{"error": "set"}`
 *
 * Seeing the module is enough to read it. The menu is named in the address like every address of the editor, though
 * the icons are the shop's and not the menu's.
 */
class Icons extends Action implements HttpGetActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/icons';

    /**
     * @param Context $context
     * @param EditorRequest $requests
     * @param EditorIcons $icons
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly EditorRequest $requests,
        private readonly EditorIcons $icons,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Check the address names a menu, and answer the icons its words find
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.icons', function (): array {
            $request = $this->getRequest();
            $this->requests->menuId($request);

            return $this->icons->find(
                $this->requests->iconSetIn($request),
                $this->requests->wordsIn($request),
                $this->requests->offsetIn($request)
            );
        });
    }
}
