import type { AlignedSequence } from "./alignment";
import type { MuscleResponse } from "./muscle.worker";

export async function alignSequences(
  records: readonly AlignedSequence[],
  signal: AbortSignal,
): Promise<AlignedSequence[]> {
  signal.throwIfAborted();
  const worker = new Worker(new URL("./muscle.worker.ts", import.meta.url), {
    type: "module",
  });

  // Terminate the worker on cancellation, including during synchronous alignment.
  let abort = () => {};
  try {
    const result = await new Promise<MuscleResponse>((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
      worker.onmessage = ({ data }: MessageEvent<MuscleResponse>) => resolve(data);
      worker.onerror = (event) => reject(new Error(event.message || "Could not run MUSCLE-JS."));
      worker.onmessageerror = () => reject(new Error("Could not read the MUSCLE-JS result."));
      worker.postMessage(records);
    });
    if ("error" in result) throw new Error(result.error);
    return result.sequences;
  } finally {
    signal.removeEventListener("abort", abort);
    worker.terminate();
  }
}
