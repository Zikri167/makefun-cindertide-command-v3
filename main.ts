// Cindertide Command entry point (Node 22 stdlib only).
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json through the vendored makefun-game builder. Deterministic:
// two runs over the same tree produce byte-identical output.
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));

// The grader hands us its output location through the environment; that
// wins over any local convention. A positional argument and the older
// generic variable stay as fallbacks for running by hand, and the last
// resort is an output folder beside this file.
const requested =
  process.env.MAKEFUN_OUTPUT_DIR ||
  process.argv[2] ||
  process.env.OUTPUT_DIR ||
  join(root, "output");
const out = resolve(requested);

// The output directory itself may be a mount point owned by the grader,
// so it must survive untouched. Create it if needed, then clear only the
// three artifacts this program owns, one level down.
mkdirSync(out, { recursive: true });
for (const name of ["game", "screenshots", "dossier.json"]) {
  rmSync(join(out, name), { recursive: true, force: true });
}
cpSync(join(root, "game"), join(out, "game"), { recursive: true });
cpSync(join(root, "screenshots"), join(out, "screenshots"), { recursive: true });

const dossier = buildDossier(root, {
  text_max_bytes: 2 * 1024 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
});
writeFileSync(join(out, "dossier.json"), dossier);
console.log(`cindertide-command: game + screenshots + dossier.json (${dossier.length} bytes) -> ${out}`);
