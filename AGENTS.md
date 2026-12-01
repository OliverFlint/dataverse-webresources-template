# Dataverse Web Resources Template

- Use Node.js 22 LTS and npm. Commit lockfile changes whenever dependencies change.
- Keep form and command entry points under `src/`. Export each Dataverse handler by name and register the entry in `config/webresources.json`. Get the form from the execution context for form events. Use the passed form context for a classic `PrimaryControl` command.
- Use generated form interfaces with `@types/xrm`. Keep casts at the handler boundary and handle optional fields at runtime where appropriate.
- Treat `types/generated/` as generator-owned. Update the reviewed snapshot and run `npm run generate:types` to update its declarations and manifest. Write custom declarations in `types/custom/`.
- Keep tests and CI independent of Dataverse. Use Vitest and `xrm-mock` for Client API interactions. Keep developer credentials in the local sign-in session or environment.
- Run `npm run validate` before submitting changes. Build output is disposable and lives under `dist/`.
- Keep deployment automation and Dataverse Dev Proxy integration outside the V1 build.
