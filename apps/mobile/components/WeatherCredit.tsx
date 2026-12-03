import { Linking, Pressable, Text } from "react-native";

// Apple requires this credit wherever WeatherKit data is shown.
const LEGAL_URL = "https://weatherkit.apple.com/legal-attribution.html";

export function WeatherCredit({ light = false }: { light?: boolean }) {
  return (
    <Pressable
      onPress={() => Linking.openURL(LEGAL_URL)}
      accessibilityRole="link"
      accessibilityLabel="Weather data from Apple Weather. Opens data sources."
      hitSlop={8}
    >
      <Text
        className={`mt-2 text-[10px] font-sans ${light ? "text-cream/50" : "text-forest/40"}`}
      >
        {""} Weather · <Text className="underline">Data sources</Text>
      </Text>
    </Pressable>
  );
}
