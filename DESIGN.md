---
name: Bundleen — HOA homepage
description: An example street where each service runs its own route. Uses the existing landing palette; scoped to the HOA homepage (`/`).
colors:
  paper: "#f8f6ef"
  card: "#fffdf8"
  ink: "#193e34"
  teal: "#087666"
  teal-deep: "#085e53"
  muted: "#596c61"
  line: "#cfd8ca"
  tint: "#e6ecdc"
  sage: "#c7d8bd"
  road: "#52725c"
  roof: "#65816c"
  tree: "#5b7c5d"
  water: "#a9d3cf"
  copper: "#b36c28"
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
  title:
    fontFamily: "Overpass, Arial, Helvetica, sans-serif"
    fontSize: "18px"
    fontWeight: 800
  body:
    fontFamily: "Overpass, Arial, Helvetica, sans-serif"
    fontSize: "17px"
    fontWeight: 400
  small:
    fontFamily: "Overpass, Arial, Helvetica, sans-serif"
    fontSize: "14px"
    fontWeight: 400
  label:
    fontFamily: "Overpass, Arial, Helvetica, sans-serif"
    fontSize: "12px"
    fontWeight: 800
  curb-number:
    fontFamily: "Big Shoulders Stencil, Impact, sans-serif"
    fontWeight: 800
rounded:
  plate: "2px"
  button: "4px"
  panel: "8px"
  bubble: "14px"
  pill: "999px"
components:
  button-primary:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.card}"
    rounded: "{rounded.button}"
  button-primary-hover:
    backgroundColor: "{colors.teal-deep}"
  service-tab:
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
  service-tab-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  curb-plate:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.curb-number}"
    rounded: "{rounded.plate}"
---

# Design System: Bundleen HOA homepage

## Overview
**Creative North Star: "One Route Per Service"**

The homepage is built around a small example street. A visitor picks a service and taps homes to add them to its route. Each route serves one service with one provider: the pool route only visits homes with a pool, and the gardener route is a separate route. Routes are never mixed. The colors are the landing page's existing paper, ink green and teal, so the homepage stays recognisably Bundleen.

Every illustration is an example and is labelled as one. Nothing on the page is a live count, quote or schedule.

**Key Characteristics:**
- Paper field, with ink-green bands for the steps and the closing call.
- An interactive example street: service tabs, tappable homes, and a route line that only joins homes on that service.
- Curb-number plates in a stencil face mark homes and steps.
- Teal is the action color. Copper draws the example route.

## Colors
These are the existing landing colors plus a few illustration tints.

### Primary
- **Teal** (#087666): primary buttons, emphasis lines in headings, the selected price band and launch status.

### Secondary
- **Copper** (#b36c28): the route line and its stops on the example street. This is also the landing page's focus-ring color.

### Neutral
- **Paper** (#f8f6ef): the page field.
- **Card** (#fffdf8): raised panels, such as the street panel, the price card, the conversation and the board section.
- **Ink** (#193e34): text, the dark bands and the curb plates.
- **Muted** (#596c61): secondary text.
- **Line** (#cfd8ca): hairlines.
- **Tint** (#e6ecdc) and **Sage** (#c7d8bd): agent bubbles, lots, and the highlight behind the selected price band.

### Named Rules
**The One Route Rule.** A route line only ever connects homes on a single service. Never draw two services on one route.

## Typography
**Body and display:** Overpass, self-hosted.
**Curb numbers:** Big Shoulders Stencil 800, self-hosted. Used only on curb plates and step numbers.

### Hierarchy
- **Display** (800, clamp(42px, 5.2vw, 76px), 0.98): the h1 only.
- **Headline** (800, clamp(34px, 3.6vw, 52px), 1.02): section h2s.
- **Title** (800, 18px): the route name, and the bold lead of each card.
- **Body** (400, 17px) and **Small** (400, 14px): paragraphs and captions.
- **Label** (800, 12px, uppercase): status and planned tags.

## Layout
Content sits in the shared `.shell` container. The hero is a 5fr/6fr grid (copy, street panel), and the example price card and planned-agent note sit below it. The street is a 6-column grid with three rows (lots, road, lots) at a fixed 2:1 ratio, so the route overlay lines up at every width. The layout stacks at 1100px and below.

## Elevation & Depth
Flat. Depth comes from paper and card tones and hairline borders, not shadows.

## Shapes
Plates 2px, buttons 4px, panels 8px, message bubbles 14px, service tabs fully round.

## Components
- **Primary button:** teal background, paper-light text, 4px radius, arrow icon; hover goes to teal-deep.
- **Service tabs:** outlined pills that fill with ink when selected (`aria-pressed`). A coming-soon service carries a small "Coming soon" label and shows no route.
- **Street lot:** a button when the home can join the selected route, and a dimmed plain block otherwise. A home on the route turns card-colored with a teal inset outline.
- **Route readout:** a live sentence under the street, giving the number of homes on this route and which example price band applies.
- **Price card:** the example tiers. The band the example pool route has reached is tinted and outlined in teal.
- **Planned tag:** an ink chip reading "Planned for the pilot" or "Planned pilot experience".

## Do's and Don'ts
### Do:
- **Do** label every illustration as an example, and every capability that isn't live yet as planned.
- **Do** keep each route to one service and one provider.
- **Do** gate motion behind `prefers-reduced-motion: no-preference`.

### Don't:
- **Don't** introduce colors outside the landing palette for page chrome.
- **Don't** put a kicker or eyebrow above a heading.
- **Don't** show customer counts, ratings or quotes; there are none yet.
