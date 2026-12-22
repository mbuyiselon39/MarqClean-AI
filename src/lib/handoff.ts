/** Pass a loaded table from one screen to the next without re-reading the file. */
import type { Table } from "./files";

let pending: Table | null = null;

export const handOff = (table: Table) => {
  pending = table;
};

export const takeHandoff = () => {
  const table = pending;
  pending = null;
  return table;
};

/** A raw file plus optional actions, used by the smart file check on the tools page. */
let pendingFile: { file: File; actions: string[] } | null = null;

export const handOffFile = (file: File, actions: string[] = []) => {
  pendingFile = { file, actions };
};

export const takeHandoffFile = () => {
  const next = pendingFile;
  pendingFile = null;
  return next;
};
