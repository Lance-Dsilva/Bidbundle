import { describe, expect, it } from "vitest";

import { addressRequestSchema, boundarySummary, MAX_BOUNDARY_POINTS, parseBoundary, pointInBoundary } from "@/lib/community-boundary";

/** #143: community boundaries. */

const square = [[-117.75, 33.68], [-117.74, 33.68], [-117.74, 33.69], [-117.75, 33.69], [-117.75, 33.68]];
const hole = [[-117.746, 33.684], [-117.744, 33.684], [-117.744, 33.686], [-117.746, 33.686], [-117.746, 33.684]];

describe("parseBoundary", () => {
  it.each([
    ["Polygon", { type: "Polygon", coordinates: [square] }],
    ["Feature", { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [square] } }],
    ["FeatureCollection", { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "MultiPolygon", coordinates: [[square]] } }] }],
  ])("normalizes a %s to one MultiPolygon", (_name, input) => {
    const parsed = parseBoundary(input);
    expect(parsed).toEqual({ ok: true, boundary: { type: "MultiPolygon", coordinates: [[square]] } });
  });

  it("closes an open ring", () => {
    const parsed = parseBoundary({ type: "Polygon", coordinates: [square.slice(0, 4)] });
    expect(parsed.ok && parsed.boundary.coordinates[0]![0]).toEqual(square);
  });

  it.each([
    [{ type: "Point", coordinates: [-117, 33] }, "Only Polygon and MultiPolygon"],
    [{ type: "Polygon", coordinates: [[[-117, 33], [-116, 33], [-117, 33]]] }, "at least three"],
    [{ type: "Polygon", coordinates: [[[-200, 33], [-116, 33], [-116, 34], [-200, 33]]] }, "valid ranges"],
    [{ type: "FeatureCollection", features: [] }, "no features"],
    ["not geojson", "Upload GeoJSON"],
  ])("rejects %j", (input, message) => {
    const parsed = parseBoundary(input);
    expect(parsed.ok).toBe(false);
    expect(!parsed.ok && parsed.error).toContain(message);
  });

  it("caps the number of points", () => {
    const ring = Array.from({ length: MAX_BOUNDARY_POINTS + 1 }, (_, i) => [-117 + Math.cos(i) / 100, 33 + Math.sin(i) / 100]);
    const parsed = parseBoundary({ type: "Polygon", coordinates: [ring] });
    expect(!parsed.ok && parsed.error).toContain("simplify");
  });
});

describe("pointInBoundary", () => {
  const parsed = parseBoundary({ type: "MultiPolygon", coordinates: [[square, hole]] });
  const boundary = parsed.ok ? parsed.boundary : null!;

  it("finds points inside, outside and in a hole", () => {
    expect(pointInBoundary(boundary, -117.748, 33.682)).toBe(true);
    expect(pointInBoundary(boundary, -117.73, 33.682)).toBe(false);
    expect(pointInBoundary(boundary, -117.745, 33.685)).toBe(false);
  });

  it("summarizes the shape", () => {
    expect(boundarySummary(boundary)).toEqual({ polygonCount: 1, pointCount: 10 });
  });
});

describe("addressRequestSchema", () => {
  it("never asks for a name and keeps unit and email optional", () => {
    const parsed = addressRequestSchema.safeParse({ addressLine1: "12 Oak St", unit: "", locality: "Irvine", region: "CA", postalCode: "92618", email: "" });
    expect(parsed.success && parsed.data).toEqual({ addressLine1: "12 Oak St", unit: null, locality: "Irvine", region: "CA", postalCode: "92618", email: null });
    expect(addressRequestSchema.safeParse({ addressLine1: "12 Oak St", locality: "Irvine", region: "CA", postalCode: "92618", fullName: "Jo" }).success).toBe(false);
  });
});
