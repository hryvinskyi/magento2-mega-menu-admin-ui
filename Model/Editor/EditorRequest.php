<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuApi\Api\Editing\FilterValuesInterface;
use Magento\Framework\App\RequestInterface;

/**
 * Reads what a request of the editor names: the menu, in the address, with the version a load opens, the store view
 * a catalogue is read in or the kept draft the checks and the bar's parts are read from; and in the body the printed
 * tree, the Design, the placement and the revision of a save, the token a preview of the draft replaces, the words,
 * the store view and the page of a search, the part and the store view a category group is read for, the rule, the
 * customer group, the day and the page a visit is tried or previewed for, or the source, the category and the count
 * of products a block would show. An address may also name an icon set with the words an icon of it is looked for by
 * and how many found icons to skip, or with the name of one icon
 *
 * A member that is missing or of another type refuses the request with the member's name as its reason, so the
 * endpoint answers 400 and nothing of a save, a search or a visit is guessed. Only shapes are checked here: whether
 * the tree, the Design and the rule read back, whether the revision is still the draft's, and whether the shop has
 * the store view, the customer group, the day and the page are the engine's and the storefront's to say.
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
    private const DESIGN = 'design';
    private const PLACEMENT = 'placement';
    private const PLACE = 'place';
    private const STORE_VIEWS = 'storeIds';
    private const RULE = 'rule';
    private const GROUP = 'groupId';
    private const DAY = 'day';
    private const PICTURE = 'path';
    private const REPLACING = 'replacing';
    private const DRAFT = 'draft';
    private const WHOLE_NUMBER = '/^[0-9]+$/D';
    private const VERSION = 'version';
    private const SOURCE = 'source';
    private const CATEGORY = 'categoryId';
    private const ATTRIBUTE = 'attribute';
    private const COUNT = 'count';
    private const ICON_SET = 'set';
    private const ICON = 'name';
    private const OFFSET = 'offset';
    private const FEWEST_PRODUCTS = 1;
    private const MOST_PRODUCTS = 24;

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
     * Read the version of the menu an address opens, if it names one
     *
     * @param RequestInterface $request
     * @return int|null Null when the address names no version, for the draft
     * @throws InvalidWizardRequestException When the address names a version that is no whole number
     */
    public function versionId(RequestInterface $request): ?int
    {
        $versionId = $request->getParam(self::VERSION);

        return $versionId === null ? null : $this->wholeNumberIn($versionId, self::VERSION);
    }

    /**
     * Read the store view an address asks to be answered in
     *
     * @param RequestInterface $request
     * @return int
     * @throws InvalidWizardRequestException When the address names no store view, or not as a whole number
     */
    public function storeViewIn(RequestInterface $request): int
    {
        return $this->wholeNumberIn($request->getParam(self::STORE_VIEW), self::STORE_VIEW);
    }

    /**
     * Read the category whose listed products supply the filter values.
     *
     * @param RequestInterface $request
     * @return int
     * @throws InvalidWizardRequestException When the category id is not a positive whole number
     */
    public function filterCategoryIn(RequestInterface $request): int
    {
        $category = $this->wholeNumberIn($request->getParam(self::CATEGORY), self::CATEGORY);
        if ($category < 1) {
            $this->refuse(self::CATEGORY);
        }

        return $category;
    }

    /**
     * Read an attribute code in the form a filter block stores.
     *
     * @param RequestInterface $request
     * @return string
     * @throws InvalidWizardRequestException When the address has no valid attribute code
     */
    public function attributeIn(RequestInterface $request): string
    {
        $attribute = $request->getParam(self::ATTRIBUTE);
        if (!is_string($attribute) || !preg_match(FilterValuesInterface::ATTRIBUTE_PATTERN, $attribute)) {
            $this->refuse(self::ATTRIBUTE);
        }

        return $attribute;
    }

    /**
     * Read the icon set an address asks about; whether the shop offers it is the engine's to say
     *
     * @param RequestInterface $request
     * @return string
     * @throws InvalidWizardRequestException When the address names no set
     */
    public function iconSetIn(RequestInterface $request): string
    {
        return $this->textIn($request, self::ICON_SET);
    }

    /**
     * Read the name of the icon an address asks for
     *
     * @param RequestInterface $request
     * @return string
     * @throws InvalidWizardRequestException When the address names no icon
     */
    public function iconIn(RequestInterface $request): string
    {
        return $this->textIn($request, self::ICON);
    }

    /**
     * Read the words an address looks for something by, as a person typed them; empty words look for everything
     *
     * @param RequestInterface $request
     * @return string
     * @throws InvalidWizardRequestException When the address carries no words, not even empty ones
     */
    public function wordsIn(RequestInterface $request): string
    {
        return $this->textIn($request, self::WORDS);
    }

    /**
     * Read how many of the things found an address asks to skip
     *
     * @param RequestInterface $request
     * @return int
     * @throws InvalidWizardRequestException When the address carries no whole number of them
     */
    public function offsetIn(RequestInterface $request): int
    {
        return $this->wholeNumberIn($request->getParam(self::OFFSET), self::OFFSET);
    }

    /**
     * Read the source a products block chooses its products by, such as best sellers; whether the shop has it is the
     * engine's to say
     *
     * @param array<mixed> $body
     * @return string
     * @throws InvalidWizardRequestException When the body carries no source, or not as text that says something
     */
    public function source(array $body): string
    {
        $source = $body[self::SOURCE] ?? null;
        if (!is_string($source) || $source === '') {
            $this->refuse(self::SOURCE);
        }

        return $source;
    }

    /**
     * Read the category a products block takes its products from
     *
     * @param array<mixed> $body
     * @return int|null Null for the whole catalogue of the store view
     * @throws InvalidWizardRequestException When the body carries a category that is not a whole number
     */
    public function categoryId(array $body): ?int
    {
        $categoryId = $body[self::CATEGORY] ?? null;
        if ($categoryId !== null && (!is_int($categoryId) || $categoryId < 0)) {
            $this->refuse(self::CATEGORY);
        }

        return $categoryId;
    }

    /**
     * Read how many products a block shows: one at least, and never more than a screen of the editor shows
     *
     * @param array<mixed> $body
     * @return int
     * @throws InvalidWizardRequestException When the body carries no count, or one outside those bounds
     */
    public function productCount(array $body): int
    {
        $count = $body[self::COUNT] ?? null;
        if (!is_int($count) || $count < self::FEWEST_PRODUCTS || $count > self::MOST_PRODUCTS) {
            $this->refuse(self::COUNT);
        }

        return $count;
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
     * Read the Design a save carries, in the stored form the engine reads
     *
     * @param array<mixed> $body
     * @return array<array-key, mixed>
     * @throws InvalidWizardRequestException When the body carries no Design, or not as an object
     */
    public function design(array $body): array
    {
        $design = $body[self::DESIGN] ?? null;
        if (!is_array($design)) {
            $this->refuse(self::DESIGN);
        }

        return $design;
    }

    /**
     * Read the placement a save carries: where the menu is shown and the store views it serves
     *
     * @param array<mixed> $body
     * @return array{place: string, storeIds: list<int>}
     * @throws InvalidWizardRequestException When the body carries no placement, or one without a place as text and a
     *     list of whole numbers as its store views
     */
    public function placement(array $body): array
    {
        $placement = $body[self::PLACEMENT] ?? null;
        $place = is_array($placement) ? $placement[self::PLACE] ?? null : null;
        $storeIds = is_array($placement) ? $placement[self::STORE_VIEWS] ?? null : null;
        if (!is_string($place) || !is_array($storeIds) || !array_is_list($storeIds)) {
            $this->refuse(self::PLACEMENT);
        }
        $whole = [];
        foreach ($storeIds as $storeId) {
            if (!is_int($storeId)) {
                $this->refuse(self::PLACEMENT);
            }
            $whole[] = $storeId;
        }

        return [self::PLACE => $place, self::STORE_VIEWS => $whole];
    }

    /**
     * Read the display rule a request asks about, in the stored form of the expression builder
     *
     * @param array<mixed> $body
     * @return array<array-key, mixed>
     * @throws InvalidWizardRequestException When the body carries no rule, or not as an object
     */
    public function rule(array $body): array
    {
        $rule = $body[self::RULE] ?? null;
        if (!is_array($rule)) {
            $this->refuse(self::RULE);
        }

        return $rule;
    }

    /**
     * Read the page a visit is of, as a "View as" choice names it, such as `home` or `cat:12`
     *
     * @param array<mixed> $body
     * @return string
     * @throws InvalidWizardRequestException When the body carries no page, or not as text
     */
    public function viewedPage(array $body): string
    {
        $page = $body[self::PAGE] ?? null;
        if (!is_string($page)) {
            $this->refuse(self::PAGE);
        }

        return $page;
    }

    /**
     * Read the customer group a visit is of
     *
     * @param array<mixed> $body
     * @return int
     * @throws InvalidWizardRequestException When the body carries no customer group, or not as a whole number
     */
    public function groupId(array $body): int
    {
        $groupId = $body[self::GROUP] ?? null;
        if (!is_int($groupId) || $groupId < 0) {
            $this->refuse(self::GROUP);
        }

        return $groupId;
    }

    /**
     * Read the day a visit is on, as the screen wrote it; whether the calendar has it is the storefront's to say
     *
     * @param array<mixed> $body
     * @return string
     * @throws InvalidWizardRequestException When the body carries no day, or not as text
     */
    public function day(array $body): string
    {
        $day = $body[self::DAY] ?? null;
        if (!is_string($day)) {
            $this->refuse(self::DAY);
        }

        return $day;
    }

    /**
     * Read the path of a picture below the media folder, as the gallery answered it; whether a menu may show it is the
     * engine's to say
     *
     * @param array<mixed> $body
     * @return string
     * @throws InvalidWizardRequestException When the body carries no path, or not as text
     */
    public function picturePath(array $body): string
    {
        $path = $body[self::PICTURE] ?? null;
        if (!is_string($path)) {
            $this->refuse(self::PICTURE);
        }

        return $path;
    }

    /**
     * Read the token a preview of the draft replaces: the one the screen was answered last for the menu, if any;
     * whether it is a token at all, and of which menu, is the engine's to say
     *
     * @param array<mixed> $body
     * @return string|null
     * @throws InvalidWizardRequestException When the body carries a token that is not text
     */
    public function replacing(array $body): ?string
    {
        $token = $body[self::REPLACING] ?? null;
        if ($token !== null && !is_string($token)) {
            $this->refuse(self::REPLACING);
        }

        return $token;
    }

    /**
     * Read a text an address carries
     *
     * @param RequestInterface $request
     * @param string $member
     * @return string
     * @throws InvalidWizardRequestException When the address does not carry it as text
     */
    private function textIn(RequestInterface $request, string $member): string
    {
        $text = $request->getParam($member);
        if (!is_string($text)) {
            $this->refuse($member);
        }

        return $text;
    }

    /**
     * Read a whole number an address carries as text
     *
     * @param mixed $value
     * @param string $member
     * @return int
     * @throws InvalidWizardRequestException When the value is no whole number
     */
    private function wholeNumberIn(mixed $value, string $member): int
    {
        if ((is_int($value) || is_string($value)) && preg_match(self::WHOLE_NUMBER, (string)$value) === 1) {
            return (int)$value;
        }

        $this->refuse($member);
    }

    /**
     * Read the token of the draft a request is about, as the preview of the draft was answered it; whether a draft
     * is kept under it, and for which menu, is the engine's to say
     *
     * @param RequestInterface $request
     * @return string
     * @throws InvalidWizardRequestException When the address names no token, or not as text
     */
    public function draftToken(RequestInterface $request): string
    {
        return $this->textIn($request, self::DRAFT);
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
