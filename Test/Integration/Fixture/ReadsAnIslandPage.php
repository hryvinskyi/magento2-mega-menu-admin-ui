<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture;

/**
 * Reads an island page as a browser would: the root element the island renders into, and the document printed beside
 * it as a JSON script block
 *
 * For a class extending the platform's backend controller test case. The island's built file is not run.
 */
trait ReadsAnIslandPage
{
    /**
     * The page's part of an island's document, the root element checked as the kit prints it
     *
     * @param string $html The page as it was answered
     * @param string $island The island's name
     * @return array<mixed>
     */
    private function islandPage(string $html, string $island): array
    {
        $xpath = $this->parse($html);
        $root = $this->element($xpath, '//div[@data-role="' . $island . '"]');
        self::assertStringContainsString('mega-menu-page', $root->getAttribute('class'));
        self::assertNotSame('', $root->getAttribute('data-failed-text'));
        $document = json_decode(
            $this->element($xpath, '//script[@data-role="' . $island . '-config"]')->textContent,
            true
        );
        $page = is_array($document) ? $document['page'] ?? null : null;
        self::assertIsArray($page, $html);

        return $page;
    }

    /**
     * Whether an island's document was printed at all
     *
     * @param string $html
     * @param string $island
     * @return bool
     */
    private function islandIsPrinted(string $html, string $island): bool
    {
        $nodes = $this->parse($html)->query('//script[@data-role="' . $island . '-config"]');

        return $nodes instanceof \DOMNodeList && $nodes->length > 0;
    }

    /**
     * @param string $html
     * @return \DOMXPath
     */
    private function parse(string $html): \DOMXPath
    {
        $document = new \DOMDocument();
        $errors = libxml_use_internal_errors(true);
        $document->loadHTML($html === '' ? '<html lang="en"><body></body></html>' : $html);
        libxml_clear_errors();
        libxml_use_internal_errors($errors);

        return new \DOMXPath($document);
    }

    /**
     * @param \DOMXPath $xpath
     * @param string $query
     * @return \DOMElement
     */
    private function element(\DOMXPath $xpath, string $query): \DOMElement
    {
        $nodes = $xpath->query($query);
        self::assertInstanceOf(\DOMNodeList::class, $nodes);
        $node = $nodes->item(0);
        self::assertInstanceOf(\DOMElement::class, $node, $query);

        return $node;
    }
}
