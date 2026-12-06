export const drafts = [
  {
    slug: "draft-1",
    style: "altitude",
    name: "Altitude",
    description: "A pared-back opening over a full-bleed alpine panorama, with the product story revealed in a quiet sequence below.",
  },
  {
    slug: "draft-2",
    style: "briefing",
    name: "Operations Brief",
    description: "A product-first split layout that pairs the alpine image with a sample dispatch brief and a clear overview of the workflow.",
  },
  {
    slug: "draft-3",
    style: "editorial",
    name: "Above the Schedule",
    description: "An editorial masthead, oversized photography, and a measured narrative about the time between flights.",
  },
  {
    slug: "draft-4",
    style: "flight-deck",
    name: "Flight Deck",
    description: "An instrument-inspired landing page with a runway grid, a route strip, and an annotated schedule readout.",
  },
  {
    slug: "draft-5",
    style: "ripple",
    name: "The Ripple Effect",
    description: "A disruption-led story that places a connected recovery timeline directly under the alpine hero.",
  },
] as const;

export type Draft = (typeof drafts)[number];
