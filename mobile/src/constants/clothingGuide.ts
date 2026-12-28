// All Clothing Guide copy lives in this file so you can update items without editing screen code.

export type ClothingGuideTone = "accepted" | "not_accepted" | "prepare";

export interface ClothingGuideItem {
  title: string;
  detail: string;
}

export interface ClothingGuideSection {
  id: string;
  title: string;
  subtitle: string;
  tone: ClothingGuideTone;
  items: readonly ClothingGuideItem[];
}

export const CLOTHING_GUIDE_INTRO = {
  title: "What to Donate",
  subtitle: "Clean, wearable clothes help families right away.",
};

export const CLOTHING_GUIDE_SECTIONS: readonly ClothingGuideSection[] = [
  {
    id: "accepted",
    title: "Accepted Items",
    subtitle: "Clean, gently used or new everyday clothing.",
    tone: "accepted",
    items: [
      {
        title: "Everyday wear",
        detail: "Shirts, t-shirts, kurtas, trousers, jeans, dresses, skirts, and sarees.",
      },
      {
        title: "Kids & baby clothes",
        detail: "Clean outfits, rompers, school uniforms, and children's jackets.",
      },
      {
        title: "Warm clothing",
        detail: "Sweaters, hoodies, shawls, jackets, coats, and light blankets.",
      },
      {
        title: "Linens & paired footwear",
        detail: "Clean bedsheets, towels, and wearable shoes tied together in pairs.",
      },
    ],
  },
  {
    id: "not-accepted",
    title: "Not Accepted",
    subtitle: "Please keep these out of Vastra bins for hygiene and safety.",
    tone: "not_accepted",
    items: [
      {
        title: "Wet, moldy, or soiled items",
        detail: "Damp clothes, mildew, paint/oil stains, or heavily torn garments.",
      },
      {
        title: "Used undergarments & socks",
        detail: "Only accept new, unworn, sealed packs if donated separately.",
      },
      {
        title: "Non-clothing items",
        detail: "Mattresses, pillows, electronics, toys, food, or household waste.",
      },
      {
        title: "Unpaired or broken footwear",
        detail: "Single shoes, broken soles, or badly damaged slippers.",
      },
    ],
  },
  {
    id: "prepare",
    title: "How to Prepare",
    subtitle: "A few quick steps make sorting faster and respectful.",
    tone: "prepare",
    items: [
      {
        title: "Wash and dry completely",
        detail: "Make sure all clothes are clean, fresh, and 100% dry before packing.",
      },
      {
        title: "Check pockets and closures",
        detail: "Empty pockets, zip zippers, and button shirts so items stay in good shape.",
      },
      {
        title: "Tie pairs together",
        detail: "Keep shoes, gloves, or matching sets tied or bagged together.",
      },
      {
        title: "Pack neatly in a bag",
        detail: "Place items inside a tied reusable or sturdy bag before dropping into a bin.",
      },
    ],
  },
];

export const CLOTHING_GUIDE_FOOTER_NOTE =
  "Have a large donation (10 kg or more)? Use Request Pickup from Home or Profile instead of filling a bin.";
