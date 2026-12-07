<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuApi\Api\MissingLinkChoice;

/**
 * Reads what moving menus between shops asks for, strictly: the menus an export names, and the file and the choices
 * an import carries
 *
 * A member that is missing or of another type refuses the request with the member's name as its reason, so the
 * endpoint answers 400 and nothing is guessed. A choice is one of the engine's two codes, for a link the file's
 * preview lists; a link without a choice is passed on without one, and the engine leaves it out.
 */
class TransferRequest
{
    private const EVERY_MENU = '1';

    /**
     * Read the menu an export names: `id`, or every menu: `all=1`
     *
     * @param array<mixed> $params The request's parameters
     * @return int|null The menu's id; null for every menu
     * @throws InvalidWizardRequestException When neither is asked for (reason `id`)
     */
    public function exported(array $params): ?int
    {
        if (($params['all'] ?? null) === self::EVERY_MENU) {
            return null;
        }
        $id = $params['id'] ?? null;
        if (!is_string($id) || !ctype_digit($id)) {
            $this->refuse('id');
        }

        return (int) $id;
    }

    /**
     * Read the text of the file to import: `{"file"}`
     *
     * @param array<mixed> $body
     * @return string
     * @throws InvalidWizardRequestException When it is missing or not text
     */
    public function file(array $body): string
    {
        $file = $body['file'] ?? null;
        if (!is_string($file)) {
            $this->refuse('file');
        }

        return $file;
    }

    /**
     * Read the choices for the links the file has to things this shop does not have: `{"choices": {key: code}}`
     *
     * @param array<mixed> $body
     * @param list<string> $missing The keys of the links the file's preview lists
     * @return array<string, MissingLinkChoice> By the link's key
     * @throws InvalidWizardRequestException When a choice is no code of the engine's, or for a key the preview does
     *     not list (reason `choices`)
     */
    public function choices(array $body, array $missing): array
    {
        $given = $body['choices'] ?? [];
        if (!is_array($given)) {
            $this->refuse('choices');
        }
        $listed = array_flip($missing);
        $choices = [];
        foreach ($given as $key => $code) {
            $choice = is_string($code) ? MissingLinkChoice::tryFrom($code) : null;
            if ($choice === null || !isset($listed[(string) $key])) {
                $this->refuse('choices');
            }
            $choices[(string) $key] = $choice;
        }

        return $choices;
    }

    /**
     * Refuse the request for a member that is missing or does not hold
     *
     * @param string $member
     * @return never
     * @throws InvalidWizardRequestException
     */
    private function refuse(string $member): never
    {
        throw new InvalidWizardRequestException(
            $member,
            sprintf('The request\'s "%s" is missing or does not hold.', $member)
        );
    }
}
