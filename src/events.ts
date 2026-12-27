/** What is counted: how often each of these happened in a day, over all players together. */
export const EVENTS = [
  'open', 'first_open', 'back_next_day', 'back_after_week',
  'daily_start', 'daily_end', 'endless_start', 'endless_end', 'level_win', 'world_done',
  'guide_end', 'hints_out', 'video_offer', 'video_done', 'share', 'pro_open', 'shop_buy',
] as const;
export type EventName = (typeof EVENTS)[number];
