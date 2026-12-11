// GPS coordinates for a road and SLK, from the app's roads API (used when adding or editing signs)
export async function fetchGpsFromSlk(
  roadId: string,
  slk: number
): Promise<{ lat: number; lon: number } | null> {
  try {
    const response = await fetch(
      `/api/roads?action=locate&road_id=${encodeURIComponent(roadId)}&slk=${slk}`
    );
    if (response.ok) {
      const data = await response.json();
      if (data.latitude && data.longitude) {
        return { lat: data.latitude, lon: data.longitude };
      }
    }
  } catch (e) {
    console.error('Failed to fetch GPS coordinates:', e);
  }
  return null;
}
