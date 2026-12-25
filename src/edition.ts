/**
 * One game, two editions. The site has the daily challenge and Endless; the app has everything.
 * A build picks with VITE_EDITION (site unless it says app).
 */
export type Edition = 'site' | 'app';

/** The site also opens the app's edition at ?edition=app, for trying it before there is an app. */
export const pickEdition = (built: string | undefined, search: string): Edition =>
  built === 'app' || new URLSearchParams(search).get('edition') === 'app' ? 'app' : 'site';
