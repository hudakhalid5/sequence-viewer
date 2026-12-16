import type { AlignedSequence } from "./alignment";
import { formatFasta, readUnalignedFasta } from "./fasta";
import type { RiboSeqTrack } from "./ribo-seq";

export const geneDatasets = ["SEPHS2", "Tgfb1", "Bag1"] as const;

export type GeneDataset = {
  fasta: string;
  records: AlignedSequence[];
  tracks: RiboSeqTrack[];
};

function speciesForTranscript(name: string): string {
  if (name.startsWith("ENSMUST")) return "Mouse";
  if (name.startsWith("ENSRNOT")) return "Rat";
  if (name.startsWith("ENST")) return "Human";
  throw new Error(`Unrecognized transcript ID: ${name}.`);
}

// Each CSV row covers one transcript base. Position 1 becomes counts[0].
function readCounts(csv: string, record: AlignedSequence): number[] {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (header !== "Position,count" || lines.length !== record.sequence.length) {
    throw new Error(`Invalid Ribo-seq table for ${record.name}.`);
  }
  return lines.map((line, index) => {
    const [position, value, ...extra] = line.split(",");
    const count = Number(value);
    if (Number(position) !== index + 1 || !value?.trim() ||
        extra.length || !Number.isFinite(count) || count < 0) {
      throw new Error(`Invalid Ribo-seq count for ${record.name} at position ${index + 1}.`);
    }
    return count;
  });
}

export async function loadGeneDataset(
  gene: (typeof geneDatasets)[number],
  signal: AbortSignal,
): Promise<GeneDataset> {
  const directory = `${import.meta.env.BASE_URL}datasets/${gene}/`;
  async function loadText(file: string): Promise<string> {
    const response = await fetch(directory + encodeURIComponent(file), { signal });
    if (!response.ok) throw new Error(`Could not load ${gene}/${file}.`);
    return response.text();
  }

  const parsed = readUnalignedFasta(await loadText(`${gene}.fasta`));
  if ("error" in parsed) throw new Error(parsed.error);

  const order = ["Human", "Mouse", "Rat"];
  const rows = parsed.sequences.map((record) => ({
    record,
    species: speciesForTranscript(record.name),
  }));
  if (rows.length !== order.length || new Set(rows.map(({ species }) => species)).size !== order.length) {
    throw new Error(`Expected one Human, Mouse, and Rat transcript for ${gene}.`);
  }
  rows.sort((a, b) => order.indexOf(a.species) - order.indexOf(b.species));

  const records = rows.map(({ record }) => record);
  const tracks = await Promise.all(rows.map(async ({ record, species }) => ({
    referenceName: record.name,
    displayName: species,
    counts: readCounts(await loadText(`${record.name}.ribo.csv`), record),
  })));
  return { fasta: formatFasta(records), records, tracks };
}

export function matchGeneTracks(
  dataset: GeneDataset | undefined,
  sequences: readonly AlignedSequence[],
): readonly RiboSeqTrack[] | undefined {
  if (!dataset || sequences.length !== dataset.records.length) return;
  // Verify transcript IDs and ungapped bases before attaching measured counts.
  const byName = new Map(
    sequences.map(({ name, sequence }) => [name, sequence.replace(/-/g, "")]),
  );
  if (dataset.records.every(({ name, sequence }) => byName.get(name) === sequence)) {
    return dataset.tracks;
  }
}
