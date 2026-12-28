import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

const VIRTUAL_CATALOG_ID = 'virtual:game-catalog';
const RESOLVED_VIRTUAL_CATALOG_ID = '\0' + VIRTUAL_CATALOG_ID;

export function catalogStripPlugin(): Plugin {
  const catalogPath = path.resolve(__dirname, '../docs/GAME_CATALOG.json');

  return {
    name: 'mightboard-catalog-strip',
    resolveId(id) {
      if (id === VIRTUAL_CATALOG_ID) {
        return RESOLVED_VIRTUAL_CATALOG_ID;
      }
      return null;
    },
    load(id) {
      if (id !== RESOLVED_VIRTUAL_CATALOG_ID) {
        return null;
      }
      this.addWatchFile(catalogPath);
      const raw = fs.readFileSync(catalogPath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) {
        throw new Error(`Expected array in ${catalogPath}`);
      }
      const stripped = parsed.map((entry) => {
        if (!entry || typeof entry !== 'object') return entry;
        const rest = { ...(entry as Record<string, unknown>) };
        delete rest.appModuleSpec;
        delete rest.artDirection;
        if (rest.rules && typeof rest.rules === 'object') {
          delete rest.fullRulesMarkdown;
        }
        return rest;
      });
      return `export default ${JSON.stringify(stripped)};`;
    },
  };
}
