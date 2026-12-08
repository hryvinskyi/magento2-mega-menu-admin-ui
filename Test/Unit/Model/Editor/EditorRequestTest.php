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
 * A request of the editor that does not name a menu, a printed tree and a revision, or the words, the store view and
 * the page of a search, is refused with the member that is wrong, so nothing of a save or of a search is guessed
 *
 * The menu travels in the address, where everything is text, so a run of digits is the menu of that number and
 * anything else is no menu at all.
 */
class EditorRequestTest extends TestCase
{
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
}
