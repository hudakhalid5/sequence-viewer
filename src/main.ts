import { geneDatasets } from "./datasets";
import { getHbbDemoRiboSeq } from "./examples";
import { setupMuscleControls } from "./muscle-controls";
import { drawAlignment } from "./plot";

import "bootstrap/dist/css/bootstrap.min.css";
import "./style.css";

const app = document.querySelector<HTMLDivElement>("#app");

if (app) {
  setupViewer(app);
}

// Mount the viewer and connect alignment results to the renderer.
function setupViewer(app: HTMLDivElement): void {
  app.innerHTML = `
    <main class="container py-5">

      <h1 class="text-primary">Interactive Sequence Viewer</h1>

      <p class="text-muted">
        Interactive visualization of nucleotide sequences
      </p>

      <div class="mb-3">
        <label for="sequence-file" class="form-label">
          Upload a FASTA file
        </label>

        <input
          type="file"
          id="sequence-file"
          class="form-control"
          accept=".fasta,.fa,.fna,.txt"
        />
      </div>

      <div class="mb-3">
        <label for="sequence-input" class="form-label">
          Multi-FASTA
        </label>

        <textarea
          id="sequence-input"
          class="form-control"
          rows="4"
          aria-describedby="fasta-help"
        ></textarea>
      </div>

      <p id="fasta-help" class="small text-body-secondary">
        Paste or upload at least two sequences with named FASTA headers.
      </p>
      <div class="d-flex flex-wrap align-items-center gap-2">
        <label for="gene-dataset">Load dataset</label>
        <select id="gene-dataset" class="form-select w-auto">
          <option value="">Choose a gene</option>
          ${geneDatasets.map((gene) => `<option value="${gene}">${gene}</option>`).join("")}
        </select>
        <button id="muscle-align" class="btn btn-primary" type="button">Align Sequences</button>
        <button id="muscle-demo" class="btn btn-outline-secondary" type="button">Load HBB FASTA</button>
        <button id="muscle-download" class="btn btn-outline-secondary" type="button" disabled>
          Download aligned FASTA
        </button>
        <button id="clear-button" class="btn btn-outline-secondary" type="button">Clear</button>
      </div>
      <p id="muscle-status" class="mt-2 text-secondary" role="status"></p>

      <div
        id="sequence-plot"
        class="mt-4"
        role="region"
        aria-label="Sequence visualization"
        tabindex="0"
      ></div>

    </main>
  `;

  setupMuscleControls(app, (sequences, measuredTracks) => {
    drawAlignment(sequences, measuredTracks ?? getHbbDemoRiboSeq(sequences), { measured: Boolean(measuredTracks) });
  });
}
