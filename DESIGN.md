---
name: Bundleen — HOA homepage (route day)
description: A California street on route day, seen from above. Scoped to the HOA homepage (`/`); residents and providers pages still use landing.css.
colors:
  asphalt: "#23272b"
  asphalt-raised: "#2e3338"
  concrete: "#e3e4e1"
  slab: "#f1f2ef"
  ink: "#16191c"
  muted: "#4b5257"
  on-asphalt: "#f4f4f1"
  on-asphalt-muted: "#c4c9cd"
  center-line-paint: "#f2c230"
  center-line-paint-deep: "#d9a915"
  pool-blue: "#1f74c4"
  lawn-green: "#3b7d3f"
  curb-plate: "#0f1113"
  joint-rule: "#c3c6c2"
typography:
  display:
    fontFamily: "Overpass, Arial, Helvetica, sans-serif"
    fontSize: "clamp(42px, 5.2vw, 76px)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Overpass, Arial, Helvetica, sans-serif"
    fontSize: "clamp(34px, 3.6vw, 52px)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Overpass, Arial, Helvetica, sans-serif"
    fontSize: "17px"
    fontWeight: 400
  label:
    fontFamily: "Overpass, Arial, Helvetica, sans-serif"
    fontSize: "13px"
    fontWeight: 700
  curb-number:
    fontFamily: "Big Shoulders Stencil, Impact, sans-serif"
    fontWeight: 800
rounded:
  plate: "2px"
  button: "4px"
  bubble: "12px"
components:
  button-primary:
    backgroundColor: "{colors.center-line-paint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
  button-primary-hover:
    backgroundColor: "#ffd448"
  curb-plate:
    backgroundColor: "{colors.curb-plate}"
    textColor: "{colors.on-asphalt}"
    typography: "{typography.curb-number}"
    rounded: "{rounded.plate}"
---

# Design System: Bundleen HOA homepage

## Overview
**Creative North Star: "Route Day"**

The page is one California street seen from above on the day the providers come. Asphalt carries the hero, the process steps and the closing call. Concrete and slab carry reading sections. A single yellow center-line paint marks the route, the primary action and anything that says "planned". Pool blue and lawn green appear only where they mean water and plants.

Every illustration is an example and is labelled as one. Nothing on the page is a live count, quote or schedule.

**Key Characteristics:**
- An asphalt band at the top and bottom, with concrete between.
- Curb-number plates in a stencil face mark homes and steps.
- One accent (center-line yellow), used for action and for the planned label.
- Motion only draws the route and drops the stops, and only when reduced motion is not requested.

## Colors
A road palette: dark asphalt, pale concrete, one paint color, two meaning colors.

### Primary
- **Center-line paint** (#f2c230): primary buttons, the route line, the "Planned" tag, emphasis lines in headings on asphalt.

### Secondary
- **Pool blue** (#1f74c4): water in the map and in pool-care states only.
- **Lawn green** (#3b7d3f): lawns in the map, gardener states and the density heading's emphasis line.

### Neutral
- **Asphalt** (#23272b): header, hero band, steps band and start band.
- **Concrete** (#e3e4e1): page field.
- **Slab** (#f1f2ef): raised reading sections and catalog lots.
- **Ink** (#16191c) and **Muted** (#4b5257): text on concrete.

### Named Rules
**The One Paint Rule.** Yellow is the only accent. If an element is yellow, it is either the action or a "planned" marker.

## Typography
**Body and display:** Overpass, self-hosted. It has highway-signage proportions and stays legible at small sizes.
**Curb numbers:** Big Shoulders Stencil 800, self-hosted. Used only on curb plates and step numbers, never for running text.

### Hierarchy
- **Display** (800, clamp(42px, 5.2vw, 76px), 0.98): the h1 only.
- **Headline** (800, clamp(34px, 3.6vw, 52px), 1.02): section h2s. The start band runs larger (clamp(38px, 4.4vw, 64px)).
- **Body** (400, 17px): paragraphs.
- **Label** (700, 13px): price tiers, catalog status, message senders.

## Layout
Content sits in the shared `.shell` container. The hero is a 5fr/6fr grid (copy, map). Reading sections are two-column at desktop. The catalog is a 4-column grid of lots, dropping to 3 columns at 1100px, 2 at 760px and 1 at 420px. At 760px and below the hero stacks and the map's stop tags become a list.

## Elevation & Depth
Mostly flat, with tonal layering (asphalt, concrete, slab). The only shadows are soft ambient ones: the primary button (`0 8px 18px -10px rgba(0,0,0,.6)`) and the map's stop tags (`0 10px 24px -12px rgba(0,0,0,.65)`).

## Shapes
Corners stay square to slightly eased: plates 2px, buttons 4px, message bubbles 12px. Catalog lots share hairline joint borders (1px, joint-rule) and sit under a heavy asphalt curb line.

## Components
- **Primary button:** yellow paint and ink text, 4px radius, arrow icon. Hover lightens to #ffd448; active presses down 1px. The focus ring is a 3px outline (yellow on asphalt, ink on concrete).
- **Curb plate:** a black plate with a white stencil number, used on map lots, stop tags and process steps.
- **Planned tag:** a yellow or black inline tag reading "Planned for the pilot" or "Planned pilot experience". It goes on anything not yet live.
- **Message thread:** an asphalt panel. Bundleen messages are slab bubbles on the left; resident messages are yellow bubbles on the right. It is always labelled as an example conversation.
- **Catalog lot:** the service name first, then status, then either scope or an "I'm interested" outline button.

## Do's and Don'ts
### Do:
- **Do** label every illustration of the product as an example, and every not-yet-live capability as planned.
- **Do** keep yellow for action and planned markers only.
- **Do** gate motion behind `prefers-reduced-motion: no-preference`.

### Don't:
- **Don't** put a kicker or eyebrow above a heading; status and audience lines follow the heading or the actions.
- **Don't** add hard offset "lip" shadows to buttons, or one-sided bars on boxes.
- **Don't** show customer counts, ratings or quotes; there are none yet.
