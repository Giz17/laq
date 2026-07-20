import { useState } from 'react'
import { uploadAnnexureViaProxy } from '../services/api'
import './AnnexureUpload.css'

function AnnexureUpload() {
  const [laqNumber, setLaqNumber] = useState('')
  const [annexureNumber, setAnnexureNumber] = useState('')
  const [file, setFile] = useState(null)
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState(null)

  const triggerToast = (type, message) => {
    setToast({ type, message })
    window.setTimeout(() => {
      setToast(null)
    }, 3000)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!laqNumber.trim()) {
      triggerToast('error', 'Please enter LAQ number')
      return
    }

    if (!annexureNumber.trim()) {
      triggerToast('error', 'Please enter annexure number')
      return
    }

    if (!file) {
      triggerToast('error', 'Please select a file')
      return
    }

    setLoading(true)
    try {
      await uploadAnnexureViaProxy({
        laqNumber: laqNumber.trim(),
        annexureNumber: annexureNumber.trim(),
        file,
        description: description.trim(),
      })
      triggerToast('success', 'Annexure uploaded successfully')
      
      // Reset form
      setLaqNumber('')
      setAnnexureNumber('')
      setFile(null)
      setDescription('')
    } catch (err) {
      const errorMsg = err?.response?.data?.detail?.message || 
                      err?.response?.data?.detail || 
                      err?.message || 
                      'Upload failed'
      triggerToast('error', errorMsg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="annexure-upload-page">
      <div className="annexure-upload-header">
        <h2>Upload Annexure Files</h2>
        <p>Upload supporting documents and data files for LAQs</p>
      </div>

      <form onSubmit={handleSubmit} className="annexure-upload-form-page">
        <div className="form-section">
          <label>LAQ Number *</label>
          <input
            type="text"
            value={laqNumber}
            onChange={(e) => setLaqNumber(e.target.value)}
            placeholder="e.g., LAQ 029 or 029"
            required
          />
          <small>Enter the LAQ number to attach the annexure to</small>
        </div>

        <div className="form-section">
          <label>Annexure Number *</label>
          <input
            type="text"
            value={annexureNumber}
            onChange={(e) => setAnnexureNumber(e.target.value)}
            placeholder="e.g., 1, 2, Annexure A"
            required
          />
          <small>Identifier for this annexure (e.g., Annexure 1)</small>
        </div>

        <div className="form-section">
          <label>File *</label>
          <input
            type="file"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            accept=".pdf,.doc,.docx,.xls,.xlsx,.csv"
            required
          />
          <small>Supported: PDF, DOC, DOCX, XLS, XLSX, CSV</small>
          {file && (
            <div className="file-info">
              <strong>Selected:</strong> {file.name} ({Math.round(file.size / 1024)} KB)
            </div>
          )}
        </div>

        <div className="form-section">
          <label>Description (Optional)</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief description of this annexure (optional)"
            rows="3"
          />
        </div>

        <button 
          type="submit" 
          disabled={loading}
          className="upload-btn"
        >
          {loading ? 'Uploading...' : 'Upload Annexure'}
        </button>
      </form>

      {toast && (
        <div className={`toast ${toast.type}`}>
          {toast.message}
        </div>
      )}
    </div>
  )
}

export default AnnexureUpload
