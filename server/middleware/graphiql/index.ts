import type { Express } from 'express'
import * as esbuild from 'esbuild'

export async function mountGraphiQL(
  app: Express,
  uiPath = '/graphiql',
  graphqlEndpoint = '/api',
) {
  const bundlePath = '/_graphiql-bundle.js'
  const cssPath = '/_graphiql-bundle.css'

  // 1. Собираем 3 воркера Monaco напрямую по путям в node_modules
  const workers: Record<string, string> = {
    '/_graphiql-editor.worker.js':
      'node_modules/monaco-editor/esm/vs/editor/editor.worker.js',
    '/_graphiql-json.worker.js':
      'node_modules/monaco-editor/esm/vs/language/json/json.worker.js',
    '/_graphiql-graphql.worker.js':
      'node_modules/monaco-graphql/esm/graphql.worker.js',
  }

  for (const [route, entry] of Object.entries(workers)) {
    const workerBuild = await esbuild.build({
      entryPoints: [entry],
      bundle: true,
      write: false,
      format: 'iife',
      minify: true,
    })

    const workerCode = workerBuild.outputFiles[0]?.text ?? ''

    app.get(route, (_req, res) =>
      res.type('application/javascript').send(workerCode),
    )
  }

  // 2. Собираем основной бандл GraphiQL и настраиваем MonacoEnvironment
  const result = await esbuild.build({
    stdin: {
      contents: `
        window.MonacoEnvironment = {
          getWorker(_workerId, label) {
            if (label === 'graphql') return new Worker('/_graphiql-graphql.worker.js');
            if (label === 'json') return new Worker('/_graphiql-json.worker.js');
            return new Worker('/_graphiql-editor.worker.js');
          },
        };

        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { GraphiQL } from 'graphiql';
        import { createGraphiQLFetcher } from '@graphiql/toolkit';
        import 'graphiql/style.css';

        const fetcher = createGraphiQLFetcher({ url: '${graphqlEndpoint}' });
        createRoot(document.getElementById('graphiql')).render(
          React.createElement(GraphiQL, { fetcher })
        );
      `,
      resolveDir: process.cwd(),
      loader: 'js',
    },
    bundle: true,
    write: false,
    format: 'iife',
    minify: true,
    outdir: 'out',
    loader: {
      '.ttf': 'dataurl',
    },
    define: {
      'process.env.NODE_ENV': '"production"',
    },
  })

  const jsCode =
    result.outputFiles.find((f) => f.path.endsWith('.js'))?.text ?? ''

  const cssCode =
    result.outputFiles.find((f) => f.path.endsWith('.css'))?.text ?? ''

  app.get(bundlePath, (_req, res) =>
    res.type('application/javascript').send(jsCode),
  )
  app.get(cssPath, (_req, res) => res.type('text/css').send(cssCode))

  app.get(uiPath, (_req, res) => {
    res.type('html').send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>GraphiQL</title>
  <link rel="stylesheet" href="${cssPath}" />
  <style>body { margin: 0; height: 100vh; overflow: hidden; } #graphiql { height: 100%; }</style>
</head>
<body>
  <div id="graphiql"></div>
  <script src="${bundlePath}"></script>
</body>
</html>`)
  })
}
