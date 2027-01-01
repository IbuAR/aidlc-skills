// Shared by the checks: find the project root.
import fs from 'node:fs';
import path from 'node:path';

/** The nearest directory at or above `start` that holds `rel`, or null. */
export function findUp(start, rel) {
  for (let dir = path.resolve(start); ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, rel))) return dir;
    if (dir === path.dirname(dir)) return null;
  }
}
