export type CampusTabKey =
  | 'all'
  | 'phonebook'
  | 'directory'
  | 'events'
  | 'transport'
  | 'forms'
  | 'library'
  | 'sports'
  | 'hotel'
  | 'map';

export interface SportsSchedulePreview {
  title: string;
  subtitle?: string;
  facilityName: string;
  imageUrl: string;
}
