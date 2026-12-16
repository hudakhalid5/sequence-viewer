import type { AlignedSequence } from "./alignment";

type FastaResult = { sequences: AlignedSequence[] } | { error: string };

// Each FASTA header starts a record whose sequence can span multiple lines.
function parseFasta(text: string): AlignedSequence[] {
  const sequences: AlignedSequence[] = [];

  let currentName = "";
  let currentSequence = "";

  for (const line of text.split(/\r?\n/)) {
    const trimmedLine = line.trim();

    if (trimmedLine === "") {
      continue;
    }

    // A new header ends the previous record and starts the next one.
    if (trimmedLine.startsWith(">")) {
      if (currentName !== "") {
        sequences.push({
          name: currentName,
          sequence: currentSequence,
        });
      }

      currentName = trimmedLine.slice(1).trim();
      currentSequence = "";
    } else {
      currentSequence += trimmedLine.toUpperCase();
    }
  }

  // The final record has no following header to trigger a save.
  if (currentName !== "") {
    sequences.push({
      name: currentName,
      sequence: currentSequence,
    });
  }

  return sequences;
}

function readFasta(text: string, allowedBases: RegExp): FastaResult {
  const sequences = parseFasta(text);

  if (sequences.length === 0) {
    return { error: "Invalid FASTA file: no sequence records were found." };
  }

  const emptyRecord = sequences.find((record) => record.sequence.length === 0);
  if (emptyRecord) {
    return {
      error: `Invalid FASTA file: "${emptyRecord.name}" has an empty sequence.`,
    };
  }

  const invalidRecord = sequences.find(
    (record) => !allowedBases.test(record.sequence),
  );
  if (invalidRecord) {
    return {
      error: `Invalid FASTA file: "${invalidRecord.name}" contains unsupported characters.`,
    };
  }

  return { sequences };
}

export function readAlignedFasta(text: string): FastaResult {
  const result = readFasta(text, /^[ACGTUN-]+$/);
  if ("error" in result) return result;

  const { sequences } = result;
  // Equal lengths let the renderer compare the same column across all records.
  const expectedLength = sequences[0].sequence.length;
  const unequalRecord = sequences.find(
    (record) => record.sequence.length !== expectedLength,
  );
  if (unequalRecord) {
    return {
      error: `Invalid alignment: "${unequalRecord.name}" has ${unequalRecord.sequence.length} positions; expected ${expectedLength}.`,
    };
  }

  return result;
}

// Raw input can have different lengths. The engine will insert the gaps.
export function readUnalignedFasta(text: string): FastaResult {
  const input = text.trim();
  if (!input.startsWith(">") || /^[^\S\r\n]*>[^\S\r\n]*$/m.test(input)) {
    return { error: "Start each FASTA record with a named header, such as >Sequence_1." };
  }

  const result = readFasta(input, /^[ACGTUN]+$/);
  if ("error" in result) return result;
  if (result.sequences.length < 2) {
    return { error: "Enter at least two unaligned nucleotide sequences." };
  }
  return result;
}

export function formatFasta(sequences: readonly AlignedSequence[]): string {
  return sequences.map(({ name, sequence }) => `>${name}\n${sequence}\n`).join("");
}
