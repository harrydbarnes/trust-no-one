export const OFFICIAL_CAST_NAMES: readonly string[] = [
  "Amiel",
  "Amiyna",
  "Andrew",
  "Caroline",
  "Chloe",
  "Clare",
  "Courtney",
  "Curtis",
  "Foyzer",
  "Henry",
  "Jack",
  "JJ",
  "Josh",
  "Kamala",
  "Maddy",
  "Neil",
  "Pippa",
  "Rebecca",
  "Sharon",
  "Shay",
  "Sue",
  "Taylor",
  "Trisha",
];

export const OFFICIAL_CAST_PHOTOS: Readonly<Record<string, string>> =
  Object.fromEntries(
    OFFICIAL_CAST_NAMES.map((name) => [name, `./cast/${name.toLowerCase()}.webp`]),
  );

export function mergeCastPhotos(
  names: readonly string[],
  stored?: Record<string, string> | null,
): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const name of names) {
    const photo = stored?.[name] || OFFICIAL_CAST_PHOTOS[name];
    if (photo) merged[name] = photo;
  }
  return merged;
}
