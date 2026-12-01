import { contextToCompact } from "@/jsonld/context";

// Connector responses are compacted (`dct:title`, plain values), while the
// expanded form stores each property as an array of nodes. These read either.
type JsonLdNode = { "@value"?: unknown; "@id"?: unknown };

export const first = <T = unknown>(property: T | T[]): T | undefined =>
  Array.isArray(property) ? property[0] : property;

const firstNode = (property: unknown): JsonLdNode | undefined => {
  const node = first(property);
  return node && typeof node === "object" ? (node as JsonLdNode) : undefined;
};

export const getLiteral = (property: unknown): string | undefined => {
  const node = first(property);
  const value =
    node && typeof node === "object" ? (node as JsonLdNode)["@value"] : node;
  return typeof value === "string" ? value : undefined;
};

export const getId = (property: unknown): string | undefined => {
  const node = first(property);
  const id = typeof node === "string" ? node : firstNode(property)?.["@id"];
  return typeof id === "string" ? id : undefined;
};

export const literal = (node: unknown): string => {
  if (node && typeof node === "object") {
    const value = (node as JsonLdNode)["@value"] ?? (node as JsonLdNode)["@id"];
    return value === undefined || value === null ? "" : String(value);
  }
  return node === undefined || node === null ? "" : String(node);
};

export const literals = (property: unknown): string[] => {
  if (property === undefined || property === null) {
    return [];
  }
  return (Array.isArray(property) ? property : [property]).map(literal);
};

const fullIri = (key: string) => {
  const separator = key.indexOf(":");
  if (separator <= 0 || key.startsWith("@")) {
    return key;
  }
  const namespace = contextToCompact[key.slice(0, separator)];
  return namespace ? namespace + key.slice(separator + 1) : key;
};

// Renames prefixed keys (`dct:title`) to the full IRIs the UI reads by. The
// management API and the catalog compact with different contexts, so the same
// property can come back prefixed or as a full IRI.
export const withFullIris = <T>(node: T): T => {
  if (Array.isArray(node)) {
    return node.map(withFullIris) as T;
  }
  if (node && typeof node === "object") {
    return Object.fromEntries(
      Object.entries(node).map(([key, value]) => [
        fullIri(key),
        withFullIris(value),
      ]),
    ) as T;
  }
  return node;
};
