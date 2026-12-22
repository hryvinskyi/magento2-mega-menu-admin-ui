<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftPreviews;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PreviewDraftBody;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Keeps the draft on the screen of the menu its address names for the preview, without saving it: `{"tree",
 * "design", "placement": {"place", "storeIds"}, "replacing"?}` in, where `replacing` is the token the screen holds
 * for the menu; out, `{"token"}` — the token the preview asks for the draft by
 *
 * A tree or a Design a save would refuse is 422 with the path of the fault, as a save answers it, and nothing is
 * kept; a body larger than 512 KB is 413 and is not read. Keeping a draft is changing the menu's preview, so it takes
 * the right to change menus, as a save does.
 */
class PreviewDraft extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::MENUS;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/previewDraft';

    /**
     * @param Context $context
     * @param PreviewDraftBody $body
     * @param EditorRequest $requests
     * @param DraftPreviews $previews
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly PreviewDraftBody $body,
        private readonly EditorRequest $requests,
        private readonly DraftPreviews $previews,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu from the address and the draft from the body, keep it, and answer its token
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.preview_draft', function (): array {
            $request = $this->getRequest();
            $body = $this->body->read($request);

            return $this->previews->keep(
                $this->requests->menuId($request),
                $this->requests->tree($body),
                $this->requests->design($body),
                $this->requests->placement($body),
                $this->requests->replacing($body)
            );
        });
    }
}
