import { requireOptionalNativeModule } from "expo-modules-core";

// On-device background removal (Apple Vision subject lifting, iOS 17+).
// Never throws: returns null when the device can't do it, no subject is found,
// or the native module isn't in this build (e.g. Expo Go, Android, web).

type Lifted = { base64: string; width: number; height: number };

interface SubjectLiftNative {
  isAvailable(): boolean;
  liftSubject(uri: string, maxDimension: number): Promise<Lifted | null>;
}

const Native = requireOptionalNativeModule<SubjectLiftNative>("SubjectLift");

export function isSubjectLiftAvailable(): boolean {
  try {
    return !!Native?.isAvailable();
  } catch {
    return false;
  }
}

export async function liftSubject(uri: string, maxDimension = 1400): Promise<Lifted | null> {
  if (!Native) return null;
  try {
    const out = await Native.liftSubject(uri, maxDimension);
    return out?.base64 ? out : null;
  } catch {
    return null;
  }
}
