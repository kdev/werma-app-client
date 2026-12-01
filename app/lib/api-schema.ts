// The server's OpenAPI document (generated via `pnpm gen:api`). Forms take their limits from it
// instead of copying them, so after a new `pnpm gen:api` they follow the server. A count or length
// the server drops (maxItems, maxLength) becomes a type error; a dropped min or max just lifts the
// limit in the form, as on the server.
import openapi from "./openapi.json";

export const schemas = openapi.components.schemas;

export type Limits = {
  min?: number;
  max?: number;
  step: number | "any";
  // The value has to be greater than `min`, not equal (z.number().positive()).
  exclusiveMin?: boolean;
};

type NumberSchema = {
  type: string;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: boolean;
};

export const numberLimits = (schema: NumberSchema): Limits => ({
  min: schema.minimum,
  // z.int() sets Number.MAX_SAFE_INTEGER, which means "no maximum".
  max:
    schema.maximum !== undefined && schema.maximum < Number.MAX_SAFE_INTEGER
      ? schema.maximum
      : undefined,
  step: schema.type === "integer" ? 1 : "any",
  exclusiveMin: schema.exclusiveMinimum === true,
});
