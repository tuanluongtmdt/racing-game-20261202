// Seeded random numbers, so a screenshot seed always builds the same world.
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [min, max] from a seeded generator.
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

// Pick one entry from a list, deterministically for a given generator.
export function randomPick(random, list) {
  return list[Math.floor(random() * list.length)];
}
