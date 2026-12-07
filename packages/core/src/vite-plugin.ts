import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { validateExperiment } from './config/validate-experiment';
import { MitigationRegistry, type MitigationSpec } from './mitigation';

const VIRTUAL_ID = 'virtual:experiment';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

/** Commit the build comes from, logged with every session; `-dirty` with uncommitted changes. */
function buildCommit(): string {
  try {
    const commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
    const dirty = execSync('git status --porcelain', { encoding: 'utf8' }).trim() !== '';
    return dirty ? `${commit}-dirty` : commit;
  } catch {
    // Built from a source archive without git history.
    return 'unknown';
  }
}

/**
 * The Vite plugin of an app built on core (see the suite and lab apps):
 * serves `virtual:experiment`, the experiment file named by the `EXPERIMENT`
 * environment variable validated against the app's `mitigations` (an invalid
 * file fails the build with every problem listed), or null for the playground;
 * defines `__BUILD_COMMIT__`; serves core's assets (`public/`).
 */
export function cybersicknessApp(options: { mitigations: readonly MitigationSpec[] }): Plugin {
  const path = process.env.EXPERIMENT;
  const registry = new MitigationRegistry(options.mitigations);
  const value = path ? validateExperiment(registry, JSON.parse(readFileSync(path, 'utf8')), path) : null;

  return {
    name: 'cybersickness-app',
    config: () => ({
      publicDir: fileURLToPath(new URL('../public', import.meta.url)),
      define: { __BUILD_COMMIT__: JSON.stringify(buildCommit()) },
    }),
    resolveId: (id) => (id === VIRTUAL_ID ? RESOLVED_ID : null),
    load(id) {
      if (id !== RESOLVED_ID) {
        return null;
      }

      if (path) {
        this.addWatchFile(path);
      }

      return `export default ${JSON.stringify(value)};`;
    },
  };
}
