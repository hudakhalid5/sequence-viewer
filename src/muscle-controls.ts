import type { AlignedSequence } from "./alignment";
import { geneDatasets, loadGeneDataset, matchGeneTracks, type GeneDataset } from "./datasets";
import type { RiboSeqTrack } from "./ribo-seq";
import { exampleUnalignedFasta } from "./examples";
import { formatFasta, readAlignedFasta, readUnalignedFasta } from "./fasta";
import { alignSequences } from "./muscle";

export function setupMuscleControls(
  app: HTMLDivElement,
  render: (sequences: AlignedSequence[], tracks?: readonly RiboSeqTrack[]) => void,
): void {
  const input = app.querySelector<HTMLTextAreaElement>("#sequence-input")!;
  const fileInput = app.querySelector<HTMLInputElement>("#sequence-file")!;
  const clearButton = app.querySelector<HTMLButtonElement>("#clear-button")!;
  const plot = app.querySelector<HTMLDivElement>("#sequence-plot")!;
  const alignButton = app.querySelector<HTMLButtonElement>("#muscle-align")!;
  const demoButton = app.querySelector<HTMLButtonElement>("#muscle-demo")!;
  const download = app.querySelector<HTMLButtonElement>("#muscle-download")!;
  const status = app.querySelector<HTMLParagraphElement>("#muscle-status")!;

  const geneSelect = app.querySelector<HTMLSelectElement>("#gene-dataset")!;
  let dataset: GeneDataset | undefined;
  // Cancel the current load or alignment when inputs change so stale results cannot update the viewer.
  let pending: AbortController | undefined;
  let aligned: AlignedSequence[] = [];

  function cancel(): void {
    if (!pending) return;
    pending.abort();
    pending = undefined;
    alignButton.disabled = false;
    status.textContent = "";
  }

  function clearResult(): void {
    cancel();
    aligned = [];
    download.disabled = true;
    status.textContent = "";
  }

  function start(message: string): AbortController {
    clearResult();
    const operation = new AbortController();
    pending = operation;
    alignButton.disabled = true;
    status.textContent = message;
    return operation;
  }

  function finish(operation: AbortController): void {
    if (pending === operation) {
      pending = undefined;
      alignButton.disabled = false;
    }
  }

  function showResult(sequences: AlignedSequence[], action: string): void {
    render(sequences, matchGeneTracks(dataset, sequences));
    aligned = sequences;
    download.disabled = false;
    status.textContent = `${action} ${sequences.length} sequences across ${sequences[0].sequence.length} columns.`;
  }

  input.addEventListener("input", () => {
    if (!dataset) resetDataset();
    fileInput.value = "";
    clearResult();
  });

  function resetDataset(): void {
    dataset = undefined;
    geneSelect.value = "";
  }

  geneSelect.addEventListener("change", async () => {
    const gene = geneDatasets.find((name) => name === geneSelect.value);
    dataset = undefined;
    clearResult();
    input.value = "";
    fileInput.value = "";
    plot.replaceChildren();
    if (!gene) return;

    const operation = start(`Loading ${gene}…`);
    try {
      const loaded = await loadGeneDataset(gene, operation.signal);
      if (operation.signal.aborted) return;
      dataset = loaded;
      input.value = loaded.fasta;
      status.textContent = `${gene} loaded. Click Align Sequences.`;
    } catch (error) {
      if (!operation.signal.aborted) {
        status.textContent = error instanceof Error ? error.message : `Could not load ${gene}.`;
      }
    } finally {
      finish(operation);
    }
  });

  demoButton.addEventListener("click", () => {
    resetDataset();
    fileInput.value = "";
    clearResult();
    input.value = exampleUnalignedFasta;
  });

  clearButton.addEventListener("click", () => {
    resetDataset();
    clearResult();
    input.value = "";
    fileInput.value = "";
    plot.replaceChildren();
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;

    resetDataset();
    const operation = start("Reading FASTA…");
    input.value = "";
    try {
      const content = await file.text();
      if (operation.signal.aborted) return;
      input.value = content;
      status.textContent = "FASTA loaded. Click Align Sequences.";
    } catch {
      if (!operation.signal.aborted) status.textContent = "Could not read the selected FASTA file.";
    } finally {
      finish(operation);
    }
  });

  alignButton.addEventListener("click", async () => {
    const result = readUnalignedFasta(input.value);
    if ("error" in result) {
      clearResult();
      // Keep exported alignments viewable through the same action.
      const existing = readAlignedFasta(input.value);
      if ("sequences" in existing && existing.sequences.length >= 2 &&
          existing.sequences.some(({ sequence }) => sequence.includes("-"))) {
        showResult(existing.sequences, "Displayed");
      } else {
        status.textContent = result.error;
      }
      return;
    }

    const operation = start("Aligning with MUSCLE-JS…");
    try {
      const sequences = await alignSequences(result.sequences, operation.signal);
      if (operation.signal.aborted) return;
      showResult(sequences, "Aligned");
    } catch (error) {
      if (!operation.signal.aborted) {
        status.textContent = error instanceof Error ? error.message : "Alignment failed.";
      }
    } finally {
      finish(operation);
    }
  });

  download.addEventListener("click", () => {
    if (aligned.length === 0) return;
    const url = URL.createObjectURL(new Blob([formatFasta(aligned)], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "aligned.fasta";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}
