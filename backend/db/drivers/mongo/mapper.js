// backend/db/drivers/mongo/mapper.js
import { duplicateError } from "../../contracts.js";

// Mongo stores our string id in _id; the rest of the app only sees `id`.
export function fromDoc(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { id: _id, ...rest };
}

export function toDoc(object) {
  const { id, ...rest } = object;
  return { _id: id, ...rest };
}

// Turns Mongo's duplicate-key error (11000) into the driver-neutral DUPLICATE error.
export async function guardDuplicate(operation) {
  try {
    return await operation();
  } catch (error) {
    if (error?.code === 11000) throw duplicateError();
    throw error;
  }
}
