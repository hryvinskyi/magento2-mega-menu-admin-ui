<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Magento\Framework\App\RequestInterface;

/**
 * Reads what a request of the editor names: the menu, in the address, and in the body the printed tree and the
 * revision of a save, the words, the store view and the page of a search, or the part and the store view a
 * category group is read for
 *
 * A member that is missing or of another type refuses the request with the member's name as its reason, so the
 * endpoint answers 400 and nothing of a save or of a search is guessed. Only shapes are checked here: whether the
 * tree reads back, whether the revision is still the draft's and whether the shop has the store view are the
 * engine's to say.
 *
 * The menu travels in the address, as a segment of the path, so that every address the page prints names the menu
 * it was opened for and no body can send a save to another one. An address carries everything as text.
 */
class EditorRequest
{
    private const MENU = 'id';
    private const PART = 'partId';
    private const PART_ID = '/^[A-Za-z0-9_-]{1,40}$/D';
    private const TREE = 'tree';
    private const REVISION = 'revision';
    private const WORDS = 'words';
    private const STORE_VIEW = 'storeId';
    private const PAGE = 'page';
    private const FIRST_PAGE = 1;
    private const WHOLE_NUMBER = '/^[0-9]+$/D';

    /**
     * Read the menu a request is about, from its address
     *
     * @param RequestInterface $request
     * @return int
     * @throws InvalidWizardRequestException When the address names no whole number
     */
    public function menuId(RequestInterface $request): int
    {
        $menuId = $request->getParam(self::MENU);
        if ((is_int($menuId) || is_string($menuId)) && preg_match(self::WHOLE_NUMBER, (string)$menuId) === 1) {
            return (int)$menuId;
        }

        $this->refuse(self::MENU);
    }

    /**
     * Read the part of the menu a request is about, as the tree identifies one
     *
     * @param array<mixed> $body
     * @return string
     * @throws InvalidWizardRequestException When the body carries no part, or not an identifier a tree may hold
     */
    public function partId(array $body): string
    {
        $partId = $body[self::PART] ?? null;
        if (!is_string($partId) || preg_match(self::PART_ID, $partId) !== 1) {
            $this->refuse(self::PART);
        }

        return $partId;
    }

    /**
     * Read the tree a save carries, in the stored form the engine prints and reads
     *
     * @param array<mixed> $body
     * @return string
     * @throws InvalidWizardRequestException When the body carries no tree, or not as text
     */
    public function tree(array $body): string
    {
        $tree = $body[self::TREE] ?? null;
        if (!is_string($tree)) {
            $this->refuse(self::TREE);
        }

        return $tree;
    }

    /**
     * Read the revision a save was made against, which the load answered with the tree
     *
     * @param array<mixed> $body
     * @return int
     * @throws InvalidWizardRequestException When the body carries no revision, or not as a whole number
     */
    public function revision(array $body): int
    {
        $revision = $body[self::REVISION] ?? null;
        if (!is_int($revision)) {
            $this->refuse(self::REVISION);
        }

        return $revision;
    }

    /**
     * Read the words a search looks for, as a person typed them
     *
     * @param array<mixed> $body
     * @return string
     * @throws InvalidWizardRequestException When the body carries no words, or not as text
     */
    public function words(array $body): string
    {
        $words = $body[self::WORDS] ?? null;
        if (!is_string($words)) {
            $this->refuse(self::WORDS);
        }

        return $words;
    }

    /**
     * Read the store view a search is about, whose names and addresses it answers
     *
     * @param array<mixed> $body
     * @return int
     * @throws InvalidWizardRequestException When the body carries no store view, or not as a whole number
     */
    public function storeId(array $body): int
    {
        $storeId = $body[self::STORE_VIEW] ?? null;
        if (!is_int($storeId) || $storeId < 0) {
            $this->refuse(self::STORE_VIEW);
        }

        return $storeId;
    }

    /**
     * Read the page of the matches a search asks for, counted from the first
     *
     * @param array<mixed> $body
     * @return int
     * @throws InvalidWizardRequestException When the body carries no page, or one before the first
     */
    public function page(array $body): int
    {
        $page = $body[self::PAGE] ?? null;
        if (!is_int($page) || $page < self::FIRST_PAGE) {
            $this->refuse(self::PAGE);
        }

        return $page;
    }

    /**
     * Refuse the request for a member that is missing or mistyped
     *
     * @param string $member
     * @return never
     * @throws InvalidWizardRequestException
     */
    private function refuse(string $member): never
    {
        throw new InvalidWizardRequestException(
            $member,
            sprintf('The editor\'s request names no "%s", or not as its type.', $member)
        );
    }
}
