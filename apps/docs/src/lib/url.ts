import { joinBase } from './paths'

/** A site path with the configured base in front: `url('docs/')` → `/lovely-alert/docs/`. */
export const url = (path = ''): string => joinBase(import.meta.env.BASE_URL, path)
