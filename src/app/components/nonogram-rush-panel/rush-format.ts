import { RushFormat } from '../../models/nonogram-rush.model';

/** 95 → "1:35". */
export function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

/** A time for Three boards, a number of boards for the others. */
export function formatRecord(format: RushFormat, record: number | undefined): string {
  if (record === undefined) return '–';
  return format === 'three' ? formatTime(record) : String(record);
}
