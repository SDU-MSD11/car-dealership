import { Linking } from 'react-native';

export const directionsUrl = (latitude: number, longitude: number): string =>
  `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking`;

/** Opens the maps app (or the maps website) with walking directions to the point. Resolves false when nothing could open it. */
export const openDirections = async (latitude: number, longitude: number): Promise<boolean> => {
  try {
    await Linking.openURL(directionsUrl(latitude, longitude));
    return true;
  } catch {
    return false;
  }
};
