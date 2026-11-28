# Releasing Cleaver Client

## One-time GitHub setup

Both repos are public: `danteasc4/cleaver-client` and `danteasc4/cleaver-core`. The release workflow checks both out as siblings, the same layout the local build script expects.

In `cleaver-client`, go to Settings → Secrets and variables → Actions:

- `TAURI_SIGNING_PRIVATE_KEY`: the contents of the updater private key file, not its path. Never commit it.
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: only if the key has a password.

Optional variable `CLEAVER_CORE_REF` pins the core build to a tag or commit. It defaults to `main`.

If `cleaver-core` goes private again, also add `CLEAVER_CORE_READ_TOKEN`: a fine-grained token with read-only Contents access to `cleaver-core`. CI breaks when it expires, so note the date.

Keep the private key and its password in a password manager, plus one offline copy. If the key is lost, installed copies can't receive future updates.

## Versions

- Keep the version identical in `package.json`, `src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json`.
- Use plain versions for anything testers should auto-receive, such as `0.1.1`. Tags containing `-` become GitHub prereleases, and the updater ignores prereleases. Put "alpha" in the release title or notes instead.
- Updates must carry their version in the signature (`requireSignedVersion` is on). Build releases with the pinned `@tauri-apps/cli`, since older CLIs don't record the version.

## Making a release

1. Bump the version in the three files, commit as `chore: bump version to X.Y.Z`, and push `main`.
2. Tag and push:

   ```sh
   git tag -a v0.1.1 -m "Cleaver 0.1.1"
   git push origin v0.1.1
   ```

3. The workflow checks that the tag matches the app version, builds the NSIS installer and its updater signature, and creates a draft release.
4. Test the installer from the draft, then publish it. Drafts aren't visible to the updater.

## Dry runs

Actions → Build and release → Run workflow builds the installer without tagging or releasing it. Download it from the run's artifacts.

## Testing updates offline

To test updates without publishing anything, point the app at a local feed.

1. Save this outside the repo, for example as `%TEMP%\test-updater.json`:

   ```json
   {
     "plugins": {
       "updater": {
         "endpoints": ["http://localhost:8000/latest.json"],
         "dangerousInsecureTransportProtocol": true
       }
     }
   }
   ```

2. With the signing key set, build twice with `deno task tauri build --bundles nsis --config <absolute path>`. Add `"version": "0.1.0"` to that file for the baseline build, then change it to `"0.1.1"` for the update.
3. Install the 0.1.0 build. In a separate folder, put the 0.1.1 installer, its `.sig` file, and a `latest.json`:

   ```json
   {
     "version": "0.1.1",
     "pub_date": "2026-11-28T12:00:00Z",
     "platforms": {
       "windows-x86_64": {
         "signature": "<contents of the .sig file>",
         "url": "http://localhost:8000/cleaver-client_0.1.1_x64-setup.exe"
       }
     }
   }
   ```

4. In that folder, run `deno run -A jsr:@std/http/file-server --port 8000`.
5. In the 0.1.0 app, go to Settings → App Settings → Software Updates, click Check for updates, then Install.

Expected: the app closes, the installer shows a progress window, and the app reopens as 0.1.1 with a new `cleaver-core` process. Never share a build made with this config.
