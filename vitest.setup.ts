import "@testing-library/jest-dom";
import { config } from "dotenv";
import { resolve } from "node:path";

// Load .env file for test environment
config({ path: resolve(process.cwd(), ".env") });
