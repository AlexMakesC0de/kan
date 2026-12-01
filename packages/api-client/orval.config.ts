import { defineConfig } from "orval";

// Fork: its endpoints carry this tag and generate into their own file, so generated.ts stays upstream's.
const EXT_TAGS = ["Extended Reports"];

const output = (target: string) => ({
  target,
  client: "react-query" as const,
  httpClient: "fetch" as const,
  override: {
    mutator: {
      path: "./src/mutator/custom-fetch.ts",
      name: "customFetch",
    },
    requestOptions: {
      credentials: "include",
    },
  },
});

export default defineConfig({
  api: {
    input: {
      target: "../../apps/api/openapi.json",
      parserOptions: {
        validate: false,
      },
      filters: { mode: "exclude", tags: EXT_TAGS },
    },
    output: output("./src/generated.ts"),
  },
  ext: {
    input: {
      target: "../../apps/api/openapi.json",
      parserOptions: {
        validate: false,
      },
      filters: { mode: "include", tags: EXT_TAGS },
    },
    output: output("./src/ext.generated.ts"),
  },
});
