/**
 * 最小静态服务器：托管 vite 构建产物 dist，
 * 真实文件优先，其余路径回退 index.html（配合 vue-router 的 history 模式）。
 */
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const root = process.argv[2]
const port = Number(process.argv[3] ?? '8123')

const MIME = {
  '.html': 'text/html;charset=utf-8',
  '.js': 'text/javascript;charset=utf-8',
  '.css': 'text/css;charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${port}`)
  let pathname = decodeURIComponent(url.pathname)
  let filePath = normalize(join(root, pathname))
  if (!filePath.startsWith(root)) {
    res.writeHead(403).end('forbidden')
    return
  }
  try {
    const stat = await readFile(filePath)
    res.writeHead(200, { 'content-type': MIME[extname(filePath)] ?? 'application/octet-stream' })
    res.end(stat)
  } catch {
    const fallback = await readFile(join(root, 'index.html'))
    res.writeHead(200, { 'content-type': 'text/html;charset=utf-8' })
    res.end(fallback)
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`static server on http://127.0.0.1:${port} serving ${root}`)
})
