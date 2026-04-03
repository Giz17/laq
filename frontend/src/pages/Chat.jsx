import { useState } from 'react'
import { HiDocument, HiPaperClip, HiDownload } from 'react-icons/hi'
import { chatWithAnnexureFollowUp, chatWithLAQs, uploadAnnexureViaProxy } from '../services/api'
import './Chat.css'

function Chat() {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [showFollowUp, setShowFollowUp] = useState(false)
  const [followUpQuestion, setFollowUpQuestion] = useState('')
  const [followUpLoading, setFollowUpLoading] = useState(false)
  const [followUpResult, setFollowUpResult] = useState(null)
  const [followUpError, setFollowUpError] = useState('')
  const [uploadFile, setUploadFile] = useState(null)
  const [annexureNumber, setAnnexureNumber] = useState('')
  const [uploadDescription, setUploadDescription] = useState('')
  const [uploadLoading, setUploadLoading] = useState(false)
  const [toast, setToast] = useState(null)

  const canUploadAnnexure = import.meta.env.VITE_ENABLE_ANNEXURE_UPLOAD === 'true'
  const currentLaqNumber = result?.sources?.[0]?.metadata?.laq_number || ''

  const getErrorMessage = (err, fallback) => {
    return err?.response?.data?.detail?.message || err?.response?.data?.detail || err?.message || fallback
  }

  const triggerToast = (type, message) => {
    setToast({ type, message })
    window.setTimeout(() => {
      setToast(null)
    }, 3000)
  }

  const resetAnnexureState = () => {
    setShowFollowUp(false)
    setFollowUpQuestion('')
    setFollowUpResult(null)
    setFollowUpError('')
    setUploadFile(null)
    setAnnexureNumber('')
    setUploadDescription('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!query.trim()) return

    setLoading(true)
    try {
      const response = await chatWithLAQs(query)
      setResult(response)
      resetAnnexureState()
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleFollowUpSubmit = async (e) => {
    e.preventDefault()
    if (!currentLaqNumber) {
      setFollowUpError('No LAQ number found in current response context')
      return
    }
    if (!followUpQuestion.trim() || followUpQuestion.trim().length < 3) {
      setFollowUpError('Follow-up question must be at least 3 characters')
      return
    }

    setFollowUpLoading(true)
    setFollowUpError('')
    try {
      const response = await chatWithAnnexureFollowUp({
        laqNumber: currentLaqNumber,
        followUpQuestion: followUpQuestion.trim(),
        parentAnswerText: result?.answer || '',
      })
      setFollowUpResult(response)
    } catch (err) {
      setFollowUpError(getErrorMessage(err, 'Annexure follow-up failed'))
    } finally {
      setFollowUpLoading(false)
    }
  }

  const handleUploadSubmit = async (e) => {
    e.preventDefault()
    if (!uploadFile) {
      triggerToast('error', 'Please choose an annexure file')
      return
    }
    if (!annexureNumber.trim()) {
      triggerToast('error', 'Please enter annexure number')
      return
    }
    if (!currentLaqNumber) {
      triggerToast('error', 'No LAQ number found in current response context')
      return
    }

    setUploadLoading(true)
    try {
      await uploadAnnexureViaProxy({
        laqNumber: currentLaqNumber,
        annexureNumber: annexureNumber.trim(),
        file: uploadFile,
        description: uploadDescription.trim(),
      })
      triggerToast('success', 'Annexure uploaded successfully')
      setUploadFile(null)
      setAnnexureNumber('')
      setUploadDescription('')
    } catch (err) {
      triggerToast('error', getErrorMessage(err, 'Annexure upload failed'))
    } finally {
      setUploadLoading(false)
    }
  }

  const getFileIcon = (url) => {
    if (url.endsWith('.pdf')) return '📄'
    if (url.endsWith('.xlsx') || url.endsWith('.xls')) return '📊'
    if (url.endsWith('.docx') || url.endsWith('.doc')) return '📝'
    return '📎'
  }

  const getFileName = (url) => {
    const parts = url.split('/')
    return decodeURIComponent(parts[parts.length - 1])
  }

  return (
    <div className="chat-page">
      <div className="chat-header">
        <h2>Chat with LAQ Knowledge Base</h2>
        <p>Ask questions about legislative assembly proceedings and policies</p>
      </div>

      <form onSubmit={handleSubmit} className="chat-form">
        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Enter an LAQ or policy-related query..."
          rows="4"
        />
        <button type="submit" disabled={loading} className="chat-submit-btn">
          {loading ? 'Processing...' : 'Submit Query'}
        </button>
      </form>

      {result && (
        <div className="assistant-result">
          <div className="answer-section">
            <h3>Response</h3>
            <div className="answer-text">{result.answer}</div>

            <div className="annexure-followup-section">
              <div className="annexure-followup-header">
                <button
                  type="button"
                  className="annexure-action-btn"
                  onClick={() => setShowFollowUp((prev) => !prev)}
                  data-testid="ask-annexure-btn"
                >
                  Ask on annexure
                </button>
                {currentLaqNumber && (
                  <span className="annexure-context" data-testid="annexure-laq-context">
                    Context: {currentLaqNumber}
                  </span>
                )}
              </div>

              {showFollowUp && (
                <div className="annexure-inline-panel" data-testid="annexure-followup-panel">
                  <form onSubmit={handleFollowUpSubmit} className="annexure-followup-form">
                    <input
                      type="text"
                      value={followUpQuestion}
                      onChange={(e) => setFollowUpQuestion(e.target.value)}
                      placeholder="Ask a follow-up about annexure data..."
                      data-testid="annexure-followup-input"
                    />
                    <button type="submit" disabled={followUpLoading} data-testid="annexure-followup-submit">
                      {followUpLoading ? 'Asking...' : 'Submit'}
                    </button>
                  </form>

                  {followUpError && (
                    <div className="annexure-error" data-testid="annexure-followup-error">
                      {followUpError}
                    </div>
                  )}

                  {followUpResult && (
                    <div className="annexure-followup-result" data-testid="annexure-followup-result">
                      <h4>Annexure Follow-up Answer</h4>
                      <div className="answer-text">{followUpResult.answer}</div>
                    </div>
                  )}

                  {canUploadAnnexure && (
                    <form onSubmit={handleUploadSubmit} className="annexure-upload-form" data-testid="annexure-upload-form">
                      <h5>Upload Annexure</h5>
                      <input
                        type="text"
                        value={annexureNumber}
                        onChange={(e) => setAnnexureNumber(e.target.value)}
                        placeholder="Annexure number"
                      />
                      <input
                        type="text"
                        value={uploadDescription}
                        onChange={(e) => setUploadDescription(e.target.value)}
                        placeholder="Description (optional)"
                      />
                      <input
                        type="file"
                        onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                        accept=".xls,.xlsx,.pdf,.csv"
                      />
                      <button type="submit" disabled={uploadLoading}>
                        {uploadLoading ? 'Uploading...' : 'Upload'}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>

          {result.sources && result.sources.length > 0 && (
            <div className="sources-section">
              <h4>Referenced LAQs ({result.sources.length})</h4>
              
              {result.sources.map((src, i) => (
                <div key={i} className="source-card">
                  <div className="source-header">
                    <div className="source-meta">
                      <span className="source-number">LAQ #{src.metadata.laq_number}</span>
                      <span className="source-date">{src.metadata.date}</span>
                      <span className="source-similarity">{src.similarity_score.toFixed(1)}% match</span>
                    </div>
                  </div>

                  <div className="source-content">
                    <div className="source-question">
                      <strong>Q:</strong> {src.question}
                    </div>
                    <div className="source-answer">
                      <strong>A:</strong> {src.answer}
                    </div>
                  </div>

                  <div className="source-metadata">
                    <span><strong>Minister:</strong> {src.metadata.minister}</span>
                    {src.metadata.mla_name && src.metadata.mla_name !== 'N/A' && (
                      <span><strong>MLA:</strong> {src.metadata.mla_name}</span>
                    )}
                  </div>

                  {/* File Links Section */}
                  <div className="source-files">
                    {/* Reply Document Link */}
                    {src.reply_document_url && (
                      <div className="file-link-section">
                        <HiDocument className="file-section-icon" />
                        <span className="file-section-label">Reply Document:</span>
                        <a 
                          href={src.reply_document_url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="file-link reply-link"
                          download
                        >
                          {getFileIcon(src.reply_document_url)} {getFileName(src.reply_document_url)}
                          <HiDownload className="download-icon" />
                        </a>
                      </div>
                    )}

                    {/* Annexure Files Links */}
                    {src.attachment_urls && src.attachment_urls.length > 0 && (
                      <div className="file-link-section">
                        <HiPaperClip className="file-section-icon" />
                        <span className="file-section-label">Annexures ({src.attachment_urls.length}):</span>
                        <div className="annexure-links">
                          {src.attachment_urls.map((url, idx) => (
                            <a 
                              key={idx}
                              href={url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="file-link annexure-link"
                              download
                            >
                              {getFileIcon(url)} {getFileName(url)}
                              <HiDownload className="download-icon" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {toast && (
        <div className={`annexure-toast ${toast.type === 'error' ? 'is-error' : 'is-success'}`} data-testid="annexure-toast">
          {toast.message}
        </div>
      )}
    </div>
  )
}

export default Chat