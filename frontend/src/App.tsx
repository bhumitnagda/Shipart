import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { WalletProvider } from './lib/wallet'
import Home from './pages/Home'
import Admin from './pages/Admin'
import Manufacturer from './pages/Manufacturer'
import { Distributor, Retailer } from './pages/Custody'
import Verify from './pages/Verify'
import Scan from './pages/Scan'

export default function App() {
  return (
    <WalletProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="scan" element={<Scan />} />
            <Route path="verify" element={<Verify />} />
            <Route path="admin" element={<Admin />} />
            <Route path="manufacturer" element={<Manufacturer />} />
            <Route path="distributor" element={<Distributor />} />
            <Route path="retailer" element={<Retailer />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </WalletProvider>
  )
}
