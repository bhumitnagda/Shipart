import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { defineConfig } from 'vite'

// The browser never talks to the Hardhat node directly: every JSON-RPC call
// goes to /rpc on this server, which proxies it to the node. That keeps the
// page working over HTTPS (needed for the phone camera) without mixed content.
const RPC_TARGET = process.env.RPC_TARGET ?? 'http://127.0.0.1:8545'
const useHttps = process.env.HTTPS === '1'

const proxy = {
  '/rpc': {
    target: RPC_TARGET,
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/rpc/, ''),
  },
}

export default defineConfig({
  plugins: [react(), ...(useHttps ? [basicSsl()] : [])],
  server: { host: true, proxy },
  preview: { host: true, proxy },
})
