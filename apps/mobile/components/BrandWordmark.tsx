import { Image } from "expo-image";

// The approved "Perene" wordmark (cut from the master logo file), tinted to a
// single brand color. Never retype the name in a font where the logo belongs.
const WORDMARK = require("~/assets/brand/wordmark-white.png");
const ASPECT = 779 / 181; // wordmark-white.png width / height

export function BrandWordmark({ height = 44, color = "#073B25" }: { height?: number; color?: string }) {
  return (
    <Image
      source={WORDMARK}
      style={{ height, width: height * ASPECT }}
      contentFit="contain"
      tintColor={color}
      accessibilityLabel="Perene"
    />
  );
}
