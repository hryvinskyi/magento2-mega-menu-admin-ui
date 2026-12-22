<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\AdminSetupWizard\Api\Http\JsonBodyInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\TooLargeBodyException;
use Magento\Framework\App\PlainTextRequestInterface;
use Magento\Framework\App\RequestInterface;

/**
 * Reads the JSON body that carries a draft on the editor's screen to the preview, measured before it is decoded
 *
 * The screen sends its draft after every pause in the typing, and every draft accepted is held in the shop's cache
 * for a while, so a body is bounded: one larger than 512 KB is refused as too large and is never decoded.
 */
class PreviewDraftBody
{
    /** The largest body read, in bytes */
    public const MAX_BODY_BYTES = 512 * 1024;

    /**
     * @param JsonBodyInterface $jsonBody
     */
    public function __construct(private readonly JsonBodyInterface $jsonBody)
    {
    }

    /**
     * Decode the body when it is not larger than a draft sent for the preview may be
     *
     * @param RequestInterface $request
     * @return array<mixed> The object's fields, keyed by name
     * @throws TooLargeBodyException When the body is larger than 512 KB
     * @throws InvalidWizardRequestException When the body is not a JSON object (reason `body`)
     */
    public function read(RequestInterface $request): array
    {
        $content = $request instanceof PlainTextRequestInterface ? $request->getContent() : '';
        if (strlen((string) $content) > self::MAX_BODY_BYTES) {
            throw new TooLargeBodyException(__('The draft is larger than a preview reads.'));
        }

        return $this->jsonBody->read($request);
    }
}
