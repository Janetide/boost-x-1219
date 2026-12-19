// boost-x-1219: entry program for make.fun's "Boost make.fun's newest posts on X"
// bounty (boost-x-daily-20261218-2000, Node 22, standard library only).
//
// The entry itself is the four X posts listed in POSTS.json: each one quotes a
// different @makefunai post from the pool (at or above the floor post), carries
// make.fun / @makefunai and the play code makefun-bagel-pylon-fable in its own
// words, and the same account liked each @makefunai post it answers. Nothing
// this program writes is scored: the house reads POSTS.json from the
// repository and the posts' reposts, quotes and likes from X.
//
// What this program does: read POSTS.json from the repository, check that it
// names 1 to 4 well-formed X post addresses, and write an identical copy to
// the output directory. It runs twice in the grader and must finish with exit
// code 0 and the same bytes both times, so the output is a deterministic
// re-serialisation of the validated list, never a copy of the raw input bytes.

import { chmodSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';

const REPO_DIR = '/bot';
const OUT_DIR = '/output';
const POSTS_NAME = 'POSTS.json';

const POST_ADDRESS = /^https:\/\/(www\.|mobile\.)?(x\.com|twitter\.com)\/[A-Za-z0-9_]+\/status\/[0-9]+$/;

function fail(message: string): never {
  console.error(`boost-x-1219: ${message}`);
  process.exit(1);
}

function readPosts(): string[] {
  let raw: string;
  try {
    raw = readFileSync(`${REPO_DIR}/${POSTS_NAME}`, 'utf8');
  } catch {
    fail(`cannot read ${POSTS_NAME} from the repository`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    fail(`${POSTS_NAME} is not valid JSON`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    fail(`${POSTS_NAME} must be an object with a "posts" array`);
  }
  const posts = (parsed as { posts?: unknown }).posts;
  if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
    fail(`${POSTS_NAME} must list 1 to 4 posts`);
  }
  const seen = new Set<string>();
  for (const item of posts) {
    if (typeof item !== 'string' || !POST_ADDRESS.test(item)) {
      fail(`not a well-formed X post address: ${String(item)}`);
    }
    if (seen.has(item)) {
      fail(`duplicate post address: ${item}`);
    }
    seen.add(item);
  }
  return posts as string[];
}

// Make a copied tree writable bottom-up before removing it: a read-only
// directory (mode 555) cannot have entries removed from it, even by root,
// so every directory gets 0o700 and every file 0o600 first, deepest first.
function makeWritable(path: string): void {
  const info = statSync(path);
  if (info.isDirectory()) {
    for (const name of readdirSync(path)) {
      makeWritable(`${path}/${name}`);
    }
    chmodSync(path, 0o700);
  } else {
    chmodSync(path, 0o600);
  }
}

function emptyOutputDir(): void {
  mkdirSync(OUT_DIR, { recursive: true });
  for (const name of readdirSync(OUT_DIR)) {
    const target = `${OUT_DIR}/${name}`;
    makeWritable(target);
    rmSync(target, { recursive: true, force: true });
  }
}

function main(): void {
  const posts = readPosts();
  emptyOutputDir();
  const text = `${JSON.stringify({ posts }, null, 2)}\n`;
  writeFileSync(`${OUT_DIR}/${POSTS_NAME}`, text, 'utf8');
  // Read the copy back and confirm it round-trips to the same list: the
  // grader runs this program twice and the two runs must agree byte for byte,
  // so a silent write failure must fail loudly here instead of passing on.
  const back = JSON.parse(readFileSync(`${OUT_DIR}/${POSTS_NAME}`, 'utf8')) as { posts?: unknown };
  if (!Array.isArray(back.posts) || back.posts.length !== posts.length || back.posts.some((p, i) => p !== posts[i])) {
    fail('output copy does not round-trip to the validated list');
  }
  console.log(`boost-x-1219: wrote ${posts.length} post addresses to ${OUT_DIR}/${POSTS_NAME}`);
}

main();
