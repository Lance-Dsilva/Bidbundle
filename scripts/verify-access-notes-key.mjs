// Validate configuration without printing or fetching secret material.
const value = process.env.ACCESS_NOTES_ENCRYPTION_KEY?.trim() ?? "";
const decoded = Buffer.from(value, "base64");
if (decoded.length !== 32 || decoded.toString("base64") !== value) {
  console.error("Release blocked: ACCESS_NOTES_ENCRYPTION_KEY must be 32 random bytes encoded as base64. Configure the same key for environments sharing this database before release.");
  process.exitCode = 1;
} else {
  console.log("Access-note encryption configuration verified.");
}
