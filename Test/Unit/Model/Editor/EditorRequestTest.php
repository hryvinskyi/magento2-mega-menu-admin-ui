<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Magento\Framework\App\RequestInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * A request of the editor that does not name a menu, a printed tree, a Design, a placement and a revision, the words,
 * the store view and the page of a search, or the rule, the page, the customer group and the day a visit is tried or
 * previewed for, is refused with the member that is wrong, so nothing of a save, a search or a visit is guessed
 *
 * The menu travels in the address, where everything is text, so a run of digits is the menu of that number and
 * anything else is no menu at all.
 */
class EditorRequestTest extends TestCase
{
    private const PLACED = ['place' => 'header', 'storeIds' => [1]];

    public function testAMenuNamedByARunOfDigitsIsTheMenuOfThatNumber(): void
    {
        self::assertSame(7, (new EditorRequest())->menuId($this->request('7')));
    }

    public function testAnAddressThatNamesNoWholeNumberNamesNoMenu(): void
    {
        $read = new EditorRequest();
        $request = $this->request('7.5');

        self::assertSame('id', $this->refusalOf(static fn (): int => $read->menuId($request)));
    }

    public function testFilterValuesNeedAPositiveCategoryAndAnAttributeCodeTheBlockCanStore(): void
    {
        $read = new EditorRequest();
        $longest = 'a' . str_repeat('_', 58) . '9';
        $valid = $this->address(['categoryId' => '1', 'attribute' => $longest]);
        self::assertSame(1, $read->filterCategoryIn($valid));
        self::assertSame($longest, $read->attributeIn($valid));
        foreach (['0', '1.5'] as $category) {
            $request = $this->address(['categoryId' => $category]);
            self::assertSame('categoryId', $this->refusalOf(static fn (): int => $read->filterCategoryIn($request)));
        }
        foreach ([[], ['attribute' => '2tone'], ['attribute' => 'a-b'], ['attribute' => $longest . 'a']] as $query) {
            $request = $this->address($query);
            self::assertSame('attribute', $this->refusalOf(static fn (): string => $read->attributeIn($request)));
        }
    }

    /**
     * @return array<string, array{array<string, mixed>, string}>
     */
    public static function badBodies(): array
    {
        return [
            'a body carrying no printed tree' => [['revision' => 3], 'tree'],
            'a body carrying no revision' => [['tree' => '{"v":1,"kids":[]}'], 'revision'],
        ];
    }

    /**
     * @param array<string, mixed> $body
     */
    #[DataProvider('badBodies')]
    public function testABodyThatDoesNotHoldIsRefusedWithTheMemberThatIsWrong(array $body, string $member): void
    {
        $read = new EditorRequest();

        self::assertSame($member, $this->refusalOf(static function () use ($read, $body): int {
            $read->tree($body);

            return $read->revision($body);
        }));
    }

    /**
     * @return array<string, array{array<string, mixed>, string}>
     */
    public static function badSearches(): array
    {
        return [
            'a body carrying no words' => [['storeId' => 1, 'page' => 1], 'words'],
            'a body carrying no store view' => [['words' => 'bags', 'page' => 1], 'storeId'],
            'a body asking for a page before the first one' => [
                ['words' => 'bags', 'storeId' => 1, 'page' => 0],
                'page',
            ],
        ];
    }

    /**
     * @param array<string, mixed> $body
     */
    #[DataProvider('badSearches')]
    public function testASearchThatDoesNotHoldIsRefusedWithTheMemberThatIsWrong(array $body, string $member): void
    {
        $read = new EditorRequest();

        self::assertSame($member, $this->refusalOf(static function () use ($read, $body): int {
            $read->words($body);
            $read->storeId($body);

            return $read->page($body);
        }));
    }

    /**
     * @return array<string, array{array<string, string>, string}>
     */
    public static function badIconAsks(): array
    {
        $whole = ['set' => 'lucide', 'words' => '', 'offset' => '0', 'name' => 'gift'];

        return [
            'an address carrying no set' => [array_diff_key($whole, ['set' => 1]), 'set'],
            'an address carrying no words, not even empty ones' => [array_diff_key($whole, ['words' => 1]), 'words'],
            'an address starting before the first icon' => [['offset' => '-1'] + $whole, 'offset'],
            'an address carrying no name of an icon' => [array_diff_key($whole, ['name' => 1]), 'name'],
        ];
    }

    /**
     * @param array<string, string> $query
     */
    #[DataProvider('badIconAsks')]
    public function testAnAskForIconsThatDoesNotHoldIsRefusedNamingTheMember(array $query, string $member): void
    {
        $read = new EditorRequest();
        $request = $this->address($query);

        self::assertSame($member, $this->refusalOf(static function () use ($read, $request): string {
            $read->iconSetIn($request);
            $read->wordsIn($request);
            $read->offsetIn($request);

            return $read->iconIn($request);
        }));
    }

    /**
     * @return array<string, array{array<string, mixed>, string}>
     */
    public static function badDraftContents(): array
    {
        return [
            'a Design that is no object' => [['design' => 'left', 'placement' => self::PLACED], 'design'],
            'a placement without its store views' => [['design' => [], 'placement' => ['place' => 'header']], 'placement'],
            'a placement whose store views are not whole numbers' => [
                ['design' => [], 'placement' => ['place' => 'header', 'storeIds' => ['1']]],
                'placement',
            ],
            'store views given as an object rather than a list' => [
                ['design' => [], 'placement' => ['place' => 'header', 'storeIds' => ['en' => 1]]],
                'placement',
            ],
        ];
    }

    /**
     * @param array<string, mixed> $body
     */
    #[DataProvider('badDraftContents')]
    public function testADesignOrAPlacementThatIsNotOfItsShapeIsRefusedWithTheMemberThatIsWrong(
        array $body,
        string $member
    ): void {
        $read = new EditorRequest();

        self::assertSame($member, $this->refusalOf(static function () use ($read, $body): int {
            $read->design($body);

            return count($read->placement($body));
        }));
    }

    /**
     * @return array<string, array{array<string, mixed>, string}>
     */
    public static function badVisits(): array
    {
        return [
            'a rule that is no object' => [['rule' => '[]', 'page' => 'home', 'groupId' => 0, 'day' => '2026-12-10'], 'rule'],
            'a page that is no text' => [['rule' => [], 'page' => 3, 'groupId' => 0, 'day' => '2026-12-10'], 'page'],
            'a customer group below zero' => [['rule' => [], 'page' => 'home', 'groupId' => -1, 'day' => '2026-12-10'], 'groupId'],
            'a day that is no text' => [['rule' => [], 'page' => 'home', 'groupId' => 0, 'day' => 20261210], 'day'],
        ];
    }

    /**
     * @param array<string, mixed> $body
     */
    #[DataProvider('badVisits')]
    public function testARuleOrAVisitThatIsNotOfItsShapeIsRefusedWithTheMemberThatIsWrong(
        array $body,
        string $member
    ): void {
        $read = new EditorRequest();

        self::assertSame($member, $this->refusalOf(static function () use ($read, $body): string {
            $read->rule($body);
            $read->viewedPage($body);
            $read->groupId($body);

            return $read->day($body);
        }));
    }

    public function testAPictureIsAskedForByAPathOfTextAndRefusedWithItsMemberOtherwise(): void
    {
        $read = new EditorRequest();

        self::assertSame(
            ['path', 'path', 'wysiwyg/a.jpg'],
            [
                $this->refusalOf(static fn (): string => $read->picturePath([])),
                $this->refusalOf(static fn (): string => $read->picturePath(['path' => 7])),
                $read->picturePath(['path' => 'wysiwyg/a.jpg']),
            ]
        );
    }

    public function testTheTokenAPreviewReplacesIsOptionalTextAndRefusedWithItsMemberOtherwise(): void
    {
        $read = new EditorRequest();

        self::assertSame(
            [null, null, 'replacing', 'a1b2'],
            [
                $read->replacing([]),
                $read->replacing(['replacing' => null]),
                $this->refusalOf(static fn (): string => (string) $read->replacing(['replacing' => 7])),
                $read->replacing(['replacing' => 'a1b2']),
            ]
        );
    }

    public function testTheVersionAnAddressOpensIsOptionalAndOtherwiseAWholeNumber(): void
    {
        $read = new EditorRequest();
        $named = $this->address(['version' => 'draft']);

        self::assertSame(
            [null, 12, 'version'],
            [
                $read->versionId($this->address([])),
                $read->versionId($this->address(['version' => '12'])),
                $this->refusalOf(static fn (): int => (int) $read->versionId($named)),
            ]
        );
    }

    public function testTheStoreViewAnAddressReadsInIsAWholeNumberItNames(): void
    {
        $read = new EditorRequest();
        $unnamed = $this->address([]);

        self::assertSame(
            [2, 'storeId'],
            [
                $read->storeViewIn($this->address(['storeId' => '2'])),
                $this->refusalOf(static fn (): int => $read->storeViewIn($unnamed)),
            ]
        );
    }

    /**
     * @return array<string, array{array<string, mixed>, string}>
     */
    public static function badProductAsks(): array
    {
        return [
            'a source that is empty' => [['source' => '', 'count' => 2], 'source'],
            'a category that is no whole number' => [['source' => 'best', 'categoryId' => '12', 'count' => 2], 'categoryId'],
            'no product at all' => [['source' => 'best', 'count' => 0], 'count'],
            'more products than a screen ever shows' => [['source' => 'best', 'count' => 25], 'count'],
        ];
    }

    /**
     * @param array<string, mixed> $body
     */
    #[DataProvider('badProductAsks')]
    public function testAnAskForTheProductsOfABlockThatIsNotOfItsShapeIsRefusedWithTheMemberThatIsWrong(
        array $body,
        string $member
    ): void {
        $read = new EditorRequest();

        self::assertSame($member, $this->refusalOf(static function () use ($read, $body): int {
            $read->source($body);
            $read->categoryId($body);

            return $read->productCount($body);
        }));
    }

    public function testTheProductsOfABlockAreAskedForFromACategoryOrTheWholeCatalogueOneToTwentyFourAtATime(): void
    {
        $read = new EditorRequest();
        $whole = ['source' => 'best', 'count' => 1];
        $category = ['source' => 'new', 'categoryId' => 12, 'count' => 24];

        self::assertSame(
            [['best', null, 1], ['new', 12, 24]],
            [
                [$read->source($whole), $read->categoryId($whole), $read->productCount($whole)],
                [$read->source($category), $read->categoryId($category), $read->productCount($category)],
            ]
        );
    }

    public function testTheDraftAChecksAddressNamesIsTextAndAnAddressWithoutOneIsRefusedWithItsMember(): void
    {
        $read = new EditorRequest();
        $named = function (mixed $draft): RequestInterface {
            $request = $this->createStub(RequestInterface::class);
            $request->method('getParam')->willReturnCallback(
                static fn (string $key): mixed => $key === 'draft' ? $draft : null
            );

            return $request;
        };

        self::assertSame(
            ['a1b2', 'draft'],
            [
                $read->draftToken($named('a1b2')),
                $this->refusalOf(static fn (): string => $read->draftToken($named(null))),
            ]
        );
    }

    /**
     * The reason a reading was refused with, or null when it was not refused
     *
     * @param \Closure(): int|\Closure(): string $reading
     * @return string|null
     */
    private function refusalOf(\Closure $reading): ?string
    {
        try {
            $reading();
        } catch (InvalidWizardRequestException $refusal) {
            return $refusal->getReason();
        }

        return null;
    }

    /**
     * A request whose address carries an id, as an address carries everything: as text
     *
     * @param string $id
     * @return RequestInterface
     */
    private function request(string $id): RequestInterface
    {
        $request = $this->createStub(RequestInterface::class);
        $request->method('getParam')->willReturnCallback(
            static fn (string $key): ?string => $key === 'id' ? $id : null
        );

        return $request;
    }

    /**
     * A request whose address carries the members given, as text
     *
     * @param array<string, string> $members
     * @return RequestInterface
     */
    private function address(array $members): RequestInterface
    {
        $request = $this->createStub(RequestInterface::class);
        $request->method('getParam')->willReturnCallback(
            static fn (string $key): ?string => $members[$key] ?? null
        );

        return $request;
    }
}
