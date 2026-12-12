import type { BriefItem } from "@briefready/schema";

type Offset = {
  start: number;
  end: number;
};

type NormalizedText = {
  text: string;
  offsets: Offset[];
};

const ZERO_WIDTH = /[\u200B-\u200D\uFEFF]/u;
const WHITESPACE = /\s/u;

function normalizeCharacter(character: string): string {
  const replacements: Record<string, string> = {
    "\u2018": "'",
    "\u2019": "'",
    "\u201B": "'",
    "\u201C": '"',
    "\u201D": '"',
    "\u201E": '"',
    "\u2013": "-",
    "\u2014": "-",
    "\u2212": "-",
  };

  return (replacements[character] ?? character).normalize("NFC").toLowerCase();
}

export function normalizeWithOffsets(input: string): NormalizedText {
  let text = "";
  const offsets: Offset[] = [];

  for (let index = 0; index < input.length;) {
    const codePoint = input.codePointAt(index);

    if (codePoint === undefined) {
      break;
    }

    const character = String.fromCodePoint(codePoint);
    const start = index;
    index += character.length;

    if (ZERO_WIDTH.test(character)) {
      continue;
    }

    if (WHITESPACE.test(character)) {
      let end = index;

      while (index < input.length) {
        const nextCodePoint = input.codePointAt(index);

        if (nextCodePoint === undefined) {
          break;
        }

        const nextCharacter = String.fromCodePoint(nextCodePoint);

        if (ZERO_WIDTH.test(nextCharacter)) {
          index += nextCharacter.length;
          end = index;
          continue;
        }

        if (!WHITESPACE.test(nextCharacter)) {
          break;
        }

        index += nextCharacter.length;
        end = index;
      }

      text += " ";
      offsets.push({ start, end });
      continue;
    }

    const normalizedCharacter = normalizeCharacter(character);

    for (const normalizedPart of normalizedCharacter) {
      text += normalizedPart;
      offsets.push({ start, end: index });
    }
  }

  return { text, offsets };
}

function createMissingDegradedItem(item: BriefItem): BriefItem {
  return {
    ...item,
    bucket: "missing",
    value: null,
    quote: null,
    quoteStart: null,
    quoteEnd: null,
    degraded: true,
  };
}

export type QuoteVerificationResult = {
  item: BriefItem;
  quoteRejected: boolean;
};

export function verifySourceQuote(
  rawText: string,
  item: BriefItem,
): QuoteVerificationResult {
  if (item.provenance !== "source_text") {
    return { item, quoteRejected: false };
  }

  if (item.bucket === "missing") {
    return { item, quoteRejected: false };
  }

  if (!item.quote) {
    return {
      item: createMissingDegradedItem(item),
      quoteRejected: true,
    };
  }

  const normalizedRawText = normalizeWithOffsets(rawText);
  const normalizedQuote = normalizeWithOffsets(item.quote).text.trim();

  if (!normalizedQuote) {
    return {
      item: createMissingDegradedItem(item),
      quoteRejected: true,
    };
  }

  const normalizedStart = normalizedRawText.text.indexOf(normalizedQuote);

  if (normalizedStart === -1) {
    return {
      item: createMissingDegradedItem(item),
      quoteRejected: true,
    };
  }

  const normalizedEnd = normalizedStart + normalizedQuote.length;
  const sourceStart = normalizedRawText.offsets[normalizedStart]?.start;
  const sourceEnd = normalizedRawText.offsets[normalizedEnd - 1]?.end;

  if (sourceStart === undefined || sourceEnd === undefined) {
    return {
      item: createMissingDegradedItem(item),
      quoteRejected: true,
    };
  }

  return {
    quoteRejected: false,
    item: {
      ...item,
      quote: rawText.slice(sourceStart, sourceEnd),
      quoteStart: sourceStart,
      quoteEnd: sourceEnd,
    },
  };
}