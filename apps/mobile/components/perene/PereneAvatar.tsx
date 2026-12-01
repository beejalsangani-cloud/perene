import { View } from "react-native";
import { Image } from "expo-image";
import { useProfile } from "~/hooks/useProfile";

// Perene's face. Matches the customer's quiz answer ("How do you identify?"):
// Woman → female stylist, Man → male stylist, anything else → the "P" mark.
// Drop the finished illustrations into assets/perene/ and list them here;
// until then every customer sees the "P" mark.
const AVATARS: Partial<Record<"woman" | "man", number>> = {
  // woman: require("~/assets/perene/avatar-woman.png"),
  // man: require("~/assets/perene/avatar-man.png"),
};

function avatarFor(gender?: string | null) {
  const g = gender?.toLowerCase();
  if (g === "woman") return AVATARS.woman;
  if (g === "man") return AVATARS.man;
  return undefined;
}

// Until the illustrated avatars exist, Perene wears the approved signature P
// (the app icon artwork) — never a retyped "P": the brand guidelines forbid
// redrawing the logo.
const MONOGRAM = require("~/assets/icon.png");

export function PereneAvatar({ size = 40 }: { size?: number }) {
  const { data: profile } = useProfile();
  const source = avatarFor(profile?.gender) ?? MONOGRAM;

  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className="overflow-hidden border border-cream/30"
    >
      <Image
        source={source}
        style={{ width: size, height: size }}
        contentFit="cover"
        accessibilityLabel="Perene"
      />
    </View>
  );
}
