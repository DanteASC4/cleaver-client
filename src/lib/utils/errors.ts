import { TaggedError } from 'better-result';

type SharedVideoErrorParts = {
  cause: unknown;
  message: string;
};

export class VideoPlayError extends TaggedError(
  'VideoPlayError',
)<SharedVideoErrorParts> {}

/* export class VideoLoadError extends TaggedError(
  'ClientVideoError',
)<SharedVideoErrorParts> {}; */

export class VideoLoadError extends TaggedError(
  'VideoLoadError',
)<SharedVideoErrorParts> {}

export type VideoError = VideoLoadError | VideoPlayError;

export async function reportVideoError(error: VideoError) {
  console.error({
    tag: error._tag,
    message: error.message,
    error: error.toJSON(),
  });

  // Append to a log file here later
}
