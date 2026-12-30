/**
 * LiteRT.js only runs a model whose tensors have a size that is known. Some leave
 * open how many pictures they are given at once, though their usual size, which
 * is for one, is in the file as well. This makes that the only one.
 *
 * A model is a FlatBuffer: tables, which begin with how far back a list of the
 * places of their fields is, and vectors, which begin with their length. See
 * `schema.fbs` of TensorFlow Lite for which field is which.
 */

const ModelGraphs = 2;
const GraphTensors = 0;
const TensorShape = 0;
const TensorSignature = 7;

/** What stands for a size that is open. */
const Open = -1;

/** The model with every open size as it usually is. The bytes given are kept. */
export function withFixedShapes(model: Uint8Array): Uint8Array<ArrayBuffer> {
  const bytes = Uint8Array.from(model);
  const view = new DataView(bytes.buffer);
  const follow = (at: number) => at + view.getUint32(at, true);

  /** Where each item of a vector is, which a table may be without. */
  const itemsOf = (table: number, field: number): readonly number[] => {
    const fields = table - view.getInt32(table, true);
    const entry = 4 + 2 * field;
    if (entry >= view.getUint16(fields, true)) return [];
    const offset = view.getUint16(fields + entry, true);
    if (offset === 0) return [];
    const vector = follow(table + offset);
    const length = view.getUint32(vector, true);
    return Array.from({ length }, (_, i) => vector + 4 * (i + 1));
  };

  for (const graph of itemsOf(follow(0), ModelGraphs)) {
    for (const item of itemsOf(follow(graph), GraphTensors)) {
      const tensor = follow(item);
      const usual = itemsOf(tensor, TensorShape);
      itemsOf(tensor, TensorSignature).forEach((size, i) => {
        const shape = usual[i];
        if (shape === undefined || view.getInt32(size, true) !== Open) return;
        view.setInt32(size, view.getInt32(shape, true), true);
      });
    }
  }
  return bytes;
}
