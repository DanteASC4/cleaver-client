function localPath(url: URL): string {
  const pathname = decodeURIComponent(url.pathname);
  if (Deno.build.os === 'windows') {
    return pathname.replace(/^\/([A-Za-z]:)/, '$1').replaceAll('/', '\\');
  }
  return pathname;
}

async function commandOutput(
  command: string,
  args: string[],
  cwd?: string,
): Promise<string> {
  const result = await new Deno.Command(command, {
    args,
    cwd,
    stdout: 'piped',
    stderr: 'inherit',
  }).output();

  if (!result.success) {
    throw new Error(`${command} exited with status ${result.code}`);
  }

  return new TextDecoder().decode(result.stdout).trim();
}

const separator = Deno.build.os === 'windows' ? '\\' : '/';
const clientRoot = localPath(new URL('../', import.meta.url));
const coreRoot = localPath(new URL('../../cleaver-core/', import.meta.url));
const target =
  Deno.env.get('CLEAVER_TARGET_TRIPLE') ??
  Deno.env.get('TAURI_ENV_TARGET_TRIPLE') ??
  (await commandOutput('rustc', ['--print', 'host-tuple']));
const release = Deno.args.includes('--release');
const profile = release ? 'release' : 'debug';
const extension = target.includes('windows') ? '.exe' : '';

const buildArgs = ['build', '--bin', 'cleaver-core', '--target', target];
if (release) buildArgs.push('--release');

const build = new Deno.Command('cargo', {
  args: buildArgs,
  cwd: coreRoot,
  stdout: 'inherit',
  stderr: 'inherit',
}).spawn();
const buildStatus = await build.status;

if (!buildStatus.success) {
  Deno.exit(buildStatus.code);
}

const sidecarName = `cleaver-core-${target}${extension}`;
const builtBinary = [
  coreRoot,
  'target',
  target,
  profile,
  `cleaver-core${extension}`,
].join(separator);
const sidecarDirectory = [clientRoot, 'src-tauri', 'binaries'].join(separator);
const sidecarPath = [sidecarDirectory, sidecarName].join(separator);

Deno.mkdirSync(sidecarDirectory, { recursive: true });
Deno.copyFileSync(builtBinary, sidecarPath);
if (!extension) Deno.chmodSync(sidecarPath, 0o755);
console.log(`Staged ${sidecarName}`);
