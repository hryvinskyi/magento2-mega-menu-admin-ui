import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * The command that runs a shell inside the shop's installation, its script read from standard input:
 * `E2E_MAGENTO_SHELL` when the run sets it (`docker compose exec -T php bash -s`), `ddev exec bash -s` for an
 * installation with a DDEV project, `bash -s` otherwise. The shell starts in the installation's root.
 */
function shellCommand(magentoRoot: string): string[] {
    const configured = process.env['E2E_MAGENTO_SHELL']?.trim();

    if (configured !== undefined && configured !== '') {
        return configured.split(/\s+/);
    }

    return fs.existsSync(path.join(magentoRoot, '.ddev')) ? ['ddev', 'exec', 'bash', '-s'] : ['bash', '-s'];
}

/**
 * Runs a shell script in the shop's installation and answers what it printed. The script reaches the shell on its
 * standard input, so no wrapper command reads its quotes; it stops at its first failing command.
 */
export async function runInShop(magentoRoot: string, script: string): Promise<string> {
    const [command, ...prefix] = shellCommand(magentoRoot);

    if (command === undefined) {
        throw new Error('No command runs a shell in this installation.');
    }

    return new Promise<string>((resolve, reject) => {
        const shell = spawn(command, prefix, { cwd: magentoRoot, timeout: 300_000 });
        let output = '';
        let errors = '';

        shell.stdout.on('data', (chunk: Buffer) => {
            output += chunk.toString();
        });
        shell.stderr.on('data', (chunk: Buffer) => {
            errors += chunk.toString();
        });
        shell.on('error', reject);
        shell.on('close', status => {
            if (status === 0) {
                resolve(output);
            } else {
                reject(new Error(`The shop's shell ended with ${String(status)}: ${errors.trim()}\n${output.trim()}`));
            }
        });
        shell.stdin.end(`set -e\n${script}\n`);
    });
}

/** A text as one shell word, whatever it holds. */
export function shellWord(text: string): string {
    return `'${text.replace(/'/g, `'\\''`)}'`;
}

/** A PHP script run by the shop's PHP with the application started in the admin area; `body` sees `$objects`. */
export function php(body: string): string {
    return [
        'script=$(mktemp)',
        "cat > \"$script\" <<'MEGA_MENU_PHP'",
        '<?php',
        "require 'app/bootstrap.php';",
        '$objects = \\Magento\\Framework\\App\\Bootstrap::create(BP, $_SERVER)->getObjectManager();',
        '$objects->get(\\Magento\\Framework\\App\\State::class)->setAreaCode(\'adminhtml\');',
        body,
        'MEGA_MENU_PHP',
        'php "$script" < /dev/null',
        'rm -f "$script"',
    ].join('\n');
}

/** Cleans the caches of what the shop prints, which a change of a menu or a setting leaves stale. */
export const CLEAN_CACHES = 'bin/magento cache:clean block_html full_page < /dev/null > /dev/null';

/**
 * The line of a PHP script that makes the shop read its settings again. It takes the settings out of the configuration
 * cache and leaves the rest of it, which every following call would otherwise build anew.
 */
export const READ_SETTINGS_AGAIN = '$objects->get(\\Magento\\Framework\\App\\Config\\ReinitableConfigInterface::class)->reinit();';
