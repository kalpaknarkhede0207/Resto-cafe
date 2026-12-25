const fs = require("fs");
const path = require("path");
const { compile } = require("tailwindcss");
const { Scanner } = require("@tailwindcss/oxide");
const postcss = require("postcss");

function walkSourceFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      walkSourceFiles(full, out);
    } else if (/\.(tsx|ts|jsx|js|mdx|html)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

module.exports = function tailwindV4SafePlugin() {
  return {
    postcssPlugin: "tailwindcss-v4-safe",
    async Once(root, { result }) {
      const from = result.opts.from || path.join(process.cwd(), "src/app/globals.css");
      const cssInput = root.toString();
      if (!cssInput.includes("tailwindcss")) return;

      const projectRoot = process.cwd();
      const srcDir = path.join(projectRoot, "src");
      const files = walkSourceFiles(srcDir);

      // Register directory dependency so Next.js dev mode rebuilds when files change
      result.messages.push({
        type: "dir-dependency",
        plugin: "tailwindcss-v4-safe",
        dir: srcDir,
        glob: "**/*.{ts,tsx,js,jsx}",
      });

      const scanner = new Scanner({});
      const candidates = scanner.scanFiles(
        files.map((filePath) => ({
          content: fs.readFileSync(filePath, "utf8"),
          extension: path.extname(filePath).slice(1),
        }))
      );

      const compiler = await compile(cssInput, {
        base: path.dirname(from),
        onDependency() {},
        async loadStylesheet(id, base) {
          let resolved;
          if (id === "tailwindcss") {
            resolved = require.resolve("tailwindcss/index.css");
          } else if (id.startsWith(".")) {
            resolved = path.resolve(base, id);
          } else {
            resolved = require.resolve(id, { paths: [base, projectRoot] });
          }
          return {
            path: resolved,
            base: path.dirname(resolved),
            content: fs.readFileSync(resolved, "utf8"),
          };
        },
      });

      const compiledCss = compiler.build(candidates);
      const parsed = postcss.parse(compiledCss, { from });
      root.removeAll();
      root.append(parsed.nodes);
    },
  };
};

module.exports.postcss = true;
