import type { AlignedSequence } from "./alignment";
import { align, DNA_MATRIX } from "./muscle/muscle/muscle.js";

export type MuscleResponse = { sequences: AlignedSequence[] } | { error: string };

self.onmessage = ({ data: records }: MessageEvent<AlignedSequence[]>) => {
  let response: MuscleResponse;

  try {
    // IDs preserve the original order and distinguish records with duplicate names.
    const input = records.map(({ sequence }, index) => ({
      id: String(index),
      sequence,
    }));
    const result = align(input, {
      matrix: DNA_MATRIX,
      checkOrientation: false,
      outputFormat: "object",
    });
    const byId = new Map(result.sequences.map(({ id, sequence }) => [id, sequence]));
    const columns = result.sequences[0]?.sequence.length;

    if (result.sequences.length !== records.length || byId.size !== records.length) {
      throw new Error("MUSCLE-JS returned an unexpected set of records.");
    }

    // Removing the inserted gaps must recover the original sequence for each record.
    const sequences = records.map(({ name, sequence }, index) => {
      const aligned = byId.get(String(index));
      if (!aligned || aligned.length !== columns || aligned.replace(/-/g, "") !== sequence) {
        throw new Error(`MUSCLE-JS returned an invalid alignment for "${name}".`);
      }
      return { name, sequence: aligned };
    });
    response = { sequences };
  } catch (error) {
    response = { error: error instanceof Error ? error.message : "Alignment failed." };
  }

  self.postMessage(response);
};
