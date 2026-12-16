type MuscleRecord = {
  id: string;
  sequence: string;
};

export const DNA_MATRIX: Record<string, Record<string, number>>;

export function align(
  records: MuscleRecord[],
  options: {
    matrix: typeof DNA_MATRIX;
    checkOrientation: boolean;
    outputFormat: "object";
  },
): { sequences: MuscleRecord[] };
