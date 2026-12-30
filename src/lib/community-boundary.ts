import { z } from "zod";

/**
 * Community boundaries (#143). Admins import GeoJSON; it is stored as one
 * MultiPolygon of [longitude, latitude] rings so a point test never has to
 * care which shape was uploaded.
 */

export type Position = [number, number];
export type Ring = Position[];
export type BoundaryPolygon = Ring[];
export type Boundary = { type: "MultiPolygon"; coordinates: BoundaryPolygon[] };

export const MAX_BOUNDARY_POINTS = 5_000;
/** Raw GeoJSON text accepted from the admin form, before parsing. */
export const MAX_BOUNDARY_BYTES = 512 * 1024;

type Geometry = { type?: unknown; coordinates?: unknown; geometry?: unknown; features?: unknown };

function geometries(input: unknown): Geometry[] | string {
  if (!input || typeof input !== "object") return "Upload GeoJSON: a Polygon, MultiPolygon, Feature or FeatureCollection.";
  const value = input as Geometry;
  if (value.type === "FeatureCollection") {
    if (!Array.isArray(value.features) || value.features.length === 0) return "The FeatureCollection has no features.";
    const all: Geometry[] = [];
    for (const feature of value.features) {
      const inner = geometries(feature);
      if (typeof inner === "string") return inner;
      all.push(...inner);
    }
    return all;
  }
  if (value.type === "Feature") return geometries(value.geometry);
  if (value.type === "Polygon" || value.type === "MultiPolygon") return [value];
  return "Only Polygon and MultiPolygon shapes can be a boundary.";
}

function position(value: unknown): Position | null {
  if (!Array.isArray(value) || value.length < 2) return null;
  const [longitude, latitude] = value;
  if (typeof longitude !== "number" || typeof latitude !== "number") return null;
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
  if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) return null;
  return [longitude, latitude];
}

function ring(value: unknown): Ring | string {
  if (!Array.isArray(value)) return "Each polygon ring must be a list of [longitude, latitude] points.";
  const points: Ring = [];
  for (const raw of value) {
    const point = position(raw);
    if (!point) return "Every point must be [longitude, latitude] within valid ranges.";
    points.push(point);
  }
  const [first] = points;
  const last = points[points.length - 1];
  if (first && last && (first[0] !== last[0] || first[1] !== last[1])) points.push([first[0], first[1]]);
  if (points.length < 4) return "Each polygon ring needs at least three distinct points.";
  return points;
}

function polygon(value: unknown): BoundaryPolygon | string {
  if (!Array.isArray(value) || value.length === 0) return "Each polygon needs an outer ring.";
  const rings: BoundaryPolygon = [];
  for (const raw of value) {
    const parsed = ring(raw);
    if (typeof parsed === "string") return parsed;
    rings.push(parsed);
  }
  return rings;
}

export function parseBoundary(input: unknown): { ok: true; boundary: Boundary } | { ok: false; error: string } {
  const shapes = geometries(input);
  if (typeof shapes === "string") return { ok: false, error: shapes };
  const coordinates: BoundaryPolygon[] = [];
  for (const shape of shapes) {
    const polygons = shape.type === "Polygon" ? [shape.coordinates] : shape.coordinates;
    if (!Array.isArray(polygons) || polygons.length === 0) return { ok: false, error: "A shape has no coordinates." };
    for (const raw of polygons) {
      const parsed = polygon(raw);
      if (typeof parsed === "string") return { ok: false, error: parsed };
      coordinates.push(parsed);
    }
  }
  const points = coordinates.flat(2).length;
  if (points > MAX_BOUNDARY_POINTS) {
    return { ok: false, error: `The boundary has ${points} points; simplify it to ${MAX_BOUNDARY_POINTS} or fewer.` };
  }
  return { ok: true, boundary: { type: "MultiPolygon", coordinates } };
}

/** A stored boundary, or null when the column holds nothing usable. */
export function storedBoundary(value: unknown): Boundary | null {
  const parsed = parseBoundary(value);
  return parsed.ok ? parsed.boundary : null;
}

/** Ray casting; a point exactly on an edge may land either side. */
function inRing([x, y]: Position, points: Ring): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i]!;
    const [xj, yj] = points[j]!;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function pointInBoundary(boundary: Boundary, longitude: number, latitude: number): boolean {
  const point: Position = [longitude, latitude];
  return boundary.coordinates.some(([outer, ...holes]) =>
    outer !== undefined && inRing(point, outer) && !holes.some((hole) => inRing(point, hole)));
}

export type BoundarySummary = { polygonCount: number; pointCount: number };

export function boundarySummary(boundary: Boundary): BoundarySummary {
  return { polygonCount: boundary.coordinates.length, pointCount: boundary.coordinates.flat(2).length };
}

const text = (maximum: number, message: string) => z.string()
  .transform((value) => value.normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1, message).max(maximum, `Keep this under ${maximum} characters.`));

export const MAX_ADDRESS_REQUEST_BODY_BYTES = 4 * 1024;

export const addressRequestSchema = z.object({
  addressLine1: text(160, "Enter your street address."),
  unit: z.union([z.literal(""), text(40, "Enter a unit.")]).nullable().optional()
    .transform((value) => value || null),
  locality: text(80, "Enter your city."),
  region: text(40, "Enter your state."),
  postalCode: text(10, "Enter your ZIP code.").pipe(z.string().regex(/^\d{5}(-\d{4})?$/, "Enter a 5-digit ZIP code.")),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().pipe(z.string().max(254).email("Enter a valid email address."))])
    .nullable().optional().transform((value) => value || null),
}).strict();

export type AddressRequestInput = z.infer<typeof addressRequestSchema>;

/** The same form on a community's own sign-up page: the invitation goes to this email, so it is required (#146). */
export const joinRequestSchema = addressRequestSchema.extend({
  email: z.string().trim().toLowerCase().pipe(z.string().min(1, "Enter your email.").max(254).email("Enter a valid email address.")),
  communityToken: z.string().regex(/^[A-Za-z0-9_-]{32}$/),
}).strict();

export type JoinRequestInput = z.infer<typeof joinRequestSchema>;

/** `on_file`: already on the list. `outside`: in no community's boundary. */
export type AddressRequestOutcome = { status: "requested" | "on_file" | "outside" };

export const addressRequestDecisionSchema = z.object({ decision: z.enum(["approve", "decline"]) }).strict();

export type AddressRequestSummary = {
  id: string;
  formattedAddress: string;
  unit: string | null;
  email: string | null;
  status: "pending" | "approved" | "declined";
  createdAt: string;
  reviewedAt: string | null;
};

export type CommunityAddressOverview = {
  boundary: BoundarySummary | null;
  requests: AddressRequestSummary[];
};
