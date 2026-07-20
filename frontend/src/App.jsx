import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/layout/Layout'
import Dashboard from './pages/Dashboard'
import Chat from './pages/Chat'
import Upload from './pages/Upload'
import ManualLAQEntry from './pages/ManualLAQEntry'
import AnnexureUpload from './pages/AnnexureUpload'
import Database from './pages/Database'
import Validation from './pages/Validation'

function App() {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/search" element={<Navigate to="/chat" replace />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/upload" element={<Upload />} />
          <Route path="/manual-entry" element={<ManualLAQEntry />} />
          <Route path="/annexure-upload" element={<AnnexureUpload />} />
          <Route path="/database" element={<Database />} />
          <Route path="/validation" element={<Validation />} />
        </Routes>
      </Layout>
    </Router>
  )
}

export default App
