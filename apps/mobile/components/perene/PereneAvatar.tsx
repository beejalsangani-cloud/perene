import { Text, View } from "react-native";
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

export function PereneAvatar({ size = 40 }: { size?: number }) {
  const { data: profile } = useProfile();
  const source = avatarFor(profile?.gender);

  if (source) {
    return (
      <Image
        source={source}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        contentFit="cover"
        accessibilityLabel="Perene"
      />
    );
  }
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className="items-center justify-center border border-lime/40 bg-cream"
      accessibilityLabel="Perene"
    >
      <Text
        className="font-display-italic text-forest"
        style={{ fontSize: size * 0.55, lineHeight: size * 0.75 }}
      >
        P
      </Text>
    </View>
  );
}
