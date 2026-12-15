import { build } from 'esbuild';
// Compile the same TypeScript and its real imports, including the ticket
// mapping used on older saved player profiles.
const { outputFiles } = await build({
  stdin: {
    contents:
      "export {drawAll,drawOne} from './src/services/lottery'; export {fighters} from './src/data/lineup';",
    loader: 'ts',
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  target: 'es2022',
  platform: 'node',
  write: false,
});
const { drawAll, drawOne, fighters } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);
export { drawAll, drawOne, fighters };
