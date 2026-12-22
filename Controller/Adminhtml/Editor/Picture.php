<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\AdminSetupWizard\Api\Http\JsonBodyInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Hryvinskyi\MegaMenuApi\Api\Editing\PictureFilesInterface;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers what a picture of the media gallery is: in, `{"path"}`, the file below the media folder; out,
 * `{"picture": {"width", "height", "bytes"}}`, or `{"picture": null}` for a file a menu cannot show as a picture
 *
 * Seeing the module is enough, as for every other answer the editor reads while a part is chosen; a body that names
 * no path is 400 naming the member.
 */
class Picture extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/picture';

    /**
     * @param Context $context
     * @param JsonBodyInterface $jsonBody
     * @param EditorRequest $requests
     * @param PictureFilesInterface $pictures
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $jsonBody,
        private readonly EditorRequest $requests,
        private readonly PictureFilesInterface $pictures,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the path from the body, and answer the picture it names
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.picture', function (): array {
            $picture = $this->pictures->of($this->requests->picturePath($this->jsonBody->read($this->getRequest())));

            return ['picture' => $picture === null ? null : [
                'width' => $picture->getWidth(),
                'height' => $picture->getHeight(),
                'bytes' => $picture->getBytes(),
            ]];
        });
    }
}
