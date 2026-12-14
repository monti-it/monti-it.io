# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

## Development

To run the project in development mode:

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Start the development server:**

   ```bash
   npm run dev
   ```

3. **Access the application:**
   Open your browser and navigate to the URL displayed in the terminal (typically `http://localhost:5173`)

The development server includes hot module replacement (HMR), so changes to your code will be reflected immediately in the browser.

### Other useful commands:

- `npm run build` - Build for production
- `npm run preview` - Preview the production build locally
- `npm run lint` - Run ESLint to check code quality

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## GitHub Actions CI/CD

This repo includes `.github/workflows/deploy.yml` to build the Vite + React app and deploy it to the OVH server that serves monti-it.io. Source hosting and CI/CD were migrated from Azure DevOps in September 2026; the old `azure-pipeline.yaml`/`copy-files-to-ovh.yaml` are kept in the repo purely as reference.

### What it does

- **`build` job** (runs on every push and PR against `main`): Node `20`, `npm ci`, `npm audit --audit-level=high`, `npm run lint`, `npm run test`, `npm run build`, uploads `dist/` as a workflow artifact.
- **`deploy` job** (runs only on a push to `main`, never on PRs): downloads the `dist` artifact and uploads its contents, dotfiles such as `.htaccess` included, to the OVH server's `www/monti-it.io` folder with the runner's own `sftp` client (no third-party action). It authenticates with a deploy-only ed25519 key and runs with `StrictHostKeyChecking=yes` against a pinned host key, so a server posing as OVH makes the deploy fail instead of receiving a credential. Nothing is deleted remotely. The OVH hosting account is SFTP-only (no shell/SSH exec access), so this uses the SFTP file-transfer protocol directly rather than rsync-over-SSH.

### Required repository secrets

Set these under **Settings → Secrets and variables → Actions** (or `gh secret set <NAME>`):

- `OVH_SFTP_HOST` — the OVH server's hostname or IP
- `OVH_SFTP_USER` — the SFTP account username
- `OVH_SFTP_KEY` — the deploy key's ed25519 private key, in OpenSSH format; its public half is authorized on the OVH account
- `OVH_KNOWN_HOSTS` — the OVH host's `known_hosts` line (`ssh-keyscan -p <port> <host>`), checked against the fingerprint shown in the OVH control panel before saving it. On a port other than 22 the host is written `[host]:port`
- `OVH_SFTP_PORT` — optional, defaults to `22` if unset

### Triggers

`build` runs on every push and pull request targeting `main`. `deploy` only runs on a direct push to `main` (i.e. after a PR merges), so PR builds never touch the production server.

### Dependency vulnerability scanning

- [`.github/dependabot.yml`](.github/dependabot.yml) opens a weekly PR for outdated `npm` and `docker` dependencies.
- The `build` job also runs `npm audit --audit-level=high` on every push and PR, failing the build if any dependency (direct or transitive) has a known **high** or **critical** severity advisory. Low/moderate findings are reported by `npm audit` but don't fail the build.
- **Fixing a finding**: run `npm audit fix` locally (non-breaking, stays within the `^`/`~` ranges already in `package.json`) and commit the updated `package-lock.json`. If the fix requires a semver-major bump, use `npm audit fix --force` or bump the dependency by hand, then re-run `npm run lint`, `npm run test`, and `npm run build` before committing.
- **Accepted-risk exceptions**: if a high/critical advisory has no fix available yet, or doesn't apply to how this app uses the package (e.g. a dev-only tool never run against untrusted input), pin the resolved version via npm's [`overrides`](https://docs.npmjs.com/cli/v10/configuring-npm/package-json#overrides) field in `package.json` rather than disabling the CI check. Add a comment above the override with the advisory URL and the reason it's accepted, e.g.:

  ```jsonc
  "overrides": {
    // GHSA-xxxx-xxxx-xxxx: dev-only build tool, not exposed to untrusted input; no fix yet.
    "some-transitive-dep": "1.2.3"
  }
  ```

  Re-run `npm audit --audit-level=high` locally to confirm the override clears the finding before pushing.
