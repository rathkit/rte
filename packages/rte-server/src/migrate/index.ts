// @rathkit/rte-server/migrate: reports what the editor would do to stored HTML, without writing anything (docs/MIGRATE.md). The
// `rte-migrate` command is the same thing over files and folders.
export { addressKind, compareProfiles, inspectHtml, inventory, type HtmlReport, type InspectOptions, type Inventory } from "./report.ts";
export { runMigrate, type MigrateIo } from "./cli.ts";
