export const PART_SIZE = 15;

export function splitParts(words) {
  const parts = [];
  for (let start = 0; start < words.length; start += PART_SIZE) {
    parts.push(words.slice(start, start + PART_SIZE));
  }
  return parts;
}

export function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function buildQuiz(part, pool, previousFirst) {
  const words = shuffle(part.slice(0, PART_SIZE));
  // Keep the whole part, but avoid opening consecutive runs with the same word.
  if (words.length > 1 && words[0].word === previousFirst) {
    const swap = 1 + Math.floor(Math.random() * (words.length - 1));
    [words[0], words[swap]] = [words[swap], words[0]];
  }

  return words.map((entry, index) => {
    const toEnglish = index % 2 === 1 || pool.length === 1;
    const field = toEnglish ? 'word' : 'translation';
    const answer = entry[field];
    const candidates = pool.filter(other => other.word !== entry.word && other[field] !== answer);
    const sameKind = shuffle(candidates.filter(other => other.kind === entry.kind));
    const otherKinds = shuffle(candidates.filter(other => other.kind !== entry.kind));
    const distractors = [...new Set([...sameKind, ...otherKinds].map(other => other[field]))];
    return {
      entry,
      toEnglish,
      prompt: toEnglish ? entry.translation : entry.word,
      answer,
      options: shuffle([answer, ...distractors.slice(0, 3)]),
    };
  });
}
