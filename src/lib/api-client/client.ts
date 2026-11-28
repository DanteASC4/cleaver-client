import { Result, TaggedError, type Result as ResultType } from 'better-result';
import { invoke, type InvokeArgs } from '@tauri-apps/api/core';
import type { AppCommand } from './reqs';

export type RequestOptions = {
  body?: InvokeArgs;
};

type SharedErrorParts = {
  command: string;
  message: string;
  cause: unknown;
};

export class CommandInvokeError extends TaggedError(
  'CommandInvokeError',
)<SharedErrorParts> {}

export class ResponseParseError extends TaggedError(
  'ResponseParseError',
)<SharedErrorParts> {}

export type CommandError = ResponseParseError | CommandInvokeError;

async function invokeCommand<T>(
  command: string,
  body?: InvokeArgs,
): Promise<ResultType<T, CommandInvokeError>> {
  return Result.tryPromise({
    try: () =>
      body === undefined ? invoke<T>(command) : invoke<T>(command, body),

    catch: (cause) =>
      new CommandInvokeError({
        cause,
        command,
        message: `Invocation of ${command} failed!`,
      }),
  });
}

function reportCommandError(error: CommandError): void {
  error.match({
    CommandInvokeError: (e) => {
      console.warn('Unable to invoke command!');
      console.error(e);
    },
    ResponseParseError: (e) => {
      console.warn('Could not read the service response.');
      console.error(e);
    },
  });

  // console.error(message, error);
}

export async function areq<T>(
  command: AppCommand<T>,
  opts: RequestOptions = {},
): Promise<ResultType<T, CommandError>> {
  const invoked = await invokeCommand<unknown>(command.command, opts.body);
  let result: ResultType<T, CommandError>;

  if (invoked.isErr()) {
    result = Result.err<T, CommandError>(invoked.error);
  } else {
    result = command.decode(invoked.value).mapError(
      (message) =>
        new ResponseParseError({
          command: command.command,
          message,
          cause: invoked.value,
        }),
    );
  }

  switch (command.command) {
    case 'playback_status':
      return result;
    case 'playback_manifest':
      return result;
    default:
      return result.tapError(reportCommandError);
  }
}
