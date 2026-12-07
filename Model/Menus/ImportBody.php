<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\AdminSetupWizard\Api\Http\JsonBodyInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuImportInterface;
use Magento\Framework\App\PlainTextRequestInterface;
use Magento\Framework\App\RequestInterface;

/**
 * Reads the JSON body that carries a file to import, measured before it is decoded
 *
 * The file travels as text inside the body, so a body is bounded by what a file within the import's limit can become
 * once escaped into a JSON string, with the choices beside it. A larger body is refused with the reason `body` and is
 * never decoded; the engine measures the file's own text again.
 */
class ImportBody
{
    /**
     * The largest body read, in bytes
     *
     * A JSON text escapes nothing but its quotes, its backslashes and the line breaks and tabs between its members,
     * each into two bytes, so a file within the limit takes at most twice the limit as a JSON string. The choices are
     * keyed by names the file itself holds, so they take at most the limit again.
     */
    public const MAX_BODY_BYTES = 3 * MenuImportInterface::MAX_BYTES;

    /**
     * @param JsonBodyInterface $jsonBody
     */
    public function __construct(private readonly JsonBodyInterface $jsonBody)
    {
    }

    /**
     * Decode the body when it is not larger than an import reads
     *
     * @param RequestInterface $request
     * @return array<mixed> The object's fields, keyed by name
     * @throws InvalidWizardRequestException When the body is too large, or not a JSON object (reason `body`)
     */
    public function read(RequestInterface $request): array
    {
        $content = $request instanceof PlainTextRequestInterface ? $request->getContent() : '';
        if (strlen((string) $content) > self::MAX_BODY_BYTES) {
            throw new InvalidWizardRequestException(
                InvalidWizardRequestException::REASON_BODY,
                'The body is larger than an import reads.'
            );
        }

        return $this->jsonBody->read($request);
    }
}
