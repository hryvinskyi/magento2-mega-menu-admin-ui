<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Magento\Framework\App\Response\File;
use Magento\Framework\App\Response\FileFactory;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers an export as a JSON file for the browser to save: the export's text as the body, offered under the file
 * name the engine gives it
 *
 * The platform's file response writes the name into its `Content-Disposition` header when it is sent; nothing is
 * written to disk. Its options are two texts under keys fixed here, which the object factory passes on as they are. A
 * request that names no menu, or a menu that does not exist, is answered the way every Menus endpoint answers one
 * (MenuAnswer), without a file.
 */
class ExportDownload
{
    private const ENDPOINT = 'mega_menu.menus.export';
    private const CONTENT_TYPE = 'application/json';

    /**
     * @param MenuTransfers $transfers
     * @param MenuAnswer $answer
     * @param FileFactory $fileResponses
     */
    public function __construct(
        private readonly MenuTransfers $transfers,
        private readonly MenuAnswer $answer,
        private readonly FileFactory $fileResponses
    ) {
    }

    /**
     * The export the request asks for, as a file
     *
     * @param array<mixed> $params `id`, or `all=1`
     * @return File|Json
     */
    public function answer(array $params): File|Json
    {
        try {
            $file = $this->transfers->export($params);
        } catch (\Throwable $failure) {
            return $this->answer->answer(
                self::ENDPOINT,
                static function () use ($failure): array {
                    throw $failure;
                }
            );
        }
        $response = $this->fileResponses->create([
            'options' => ['fileName' => $file['fileName'], 'contentType' => self::CONTENT_TYPE],
        ]);
        $response->setBody($file['text']);

        return $response;
    }
}
