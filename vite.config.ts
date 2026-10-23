import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { validateExperiment } from './src/config/validate-experiment';

const VIRTUAL_ID = 'virtual:experiment';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

/**
 * Serves `virtual:experiment`: the experiment file named by the `EXPERIMENT`
 * environment variable, validated (an invalid file fails the build with every
 * problem listed), or null for the playground.
 */
function experiment(): Plugin {
  const path = process.env.EXPERIMENT;
  const value = path ? validateExperiment(JSON.parse(readFileSync(path, 'utf8')), path) : null;

  return {
    name: 'experiment',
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

export default defineConfig({
  plugins: [experiment()],
  define: {
    __BUILD_COMMIT__: JSON.stringify(buildCommit()),
  },
});
