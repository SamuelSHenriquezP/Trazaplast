import type { MapMarkerItem } from '@/types/domain';

export function collectionRoute(markers: MapMarkerItem[], id: string | null) {
  const pickup = markers.find((item) => item.id === id && item.entityKind === 'report');
  const center = markers.find((item) => item.entityKind === 'collection' && /chambac/i.test(item.title + ' ' + item.shortLabel));
  if (!pickup || !center) return null;
  const query = new URLSearchParams({
    api: '1',
    origin: pickup.coords.lat + ',' + pickup.coords.lon,
    destination: center.coords.lat + ',' + center.coords.lon,
  });
  return { pickup, center, directions: 'https://www.google.com/maps/dir/?' + query.toString() };
}
