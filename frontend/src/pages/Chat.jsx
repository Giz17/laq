import { useState } from 'react'
import { HiDocument, HiPaperClip, HiDownload } from 'react-icons/hi'
import { chatWithAnnexureFollowUp, chatWithLAQs, searchLAQs } from '../services/api'
import './Chat.css'

function Chat() {
  const [query, setQuery] = useState('')
  const [answerResult, setAnswerResult] = useState(null)
  const [rawResults, setRawResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [viewMode, setViewMode] = useState('answer')

  const [showRefine, setShowRefine] = useState(false)
  const [refineQuery, setRefineQuery] = useState('')

  const [showFollowUp, setShowFollowUp] = useState(false)
  const [followUpQuestion, setFollowUpQuestion] = useState('')
  const [followUpLoading, setFollowUpLoading] = useState(false)
  const [followUpResult, setFollowUpResult] = useState(null)
  const [followUpError, setFollowUpError] = useState(null)

  const evidenceSources = answerResult?.sources || []
  const currentLaqNumber = evidenceSources?.[0]?.metadata?.laq_number || ''

  const getErrorMessage = (err, fallback) => {
    return err?.response?.data?.detail?.message || err?.response?.data?.detail || err?.message || fallback
  }

  const getBestSourceUrl = (source) => {
    if (source?.reply_document_url) return source.reply_document_url
    if (source?.attachment_urls && source.attachment_urls.length > 0) return source.attachment_urls[0]
    return ''
  }

  const openBestSource = (source) => {
    const url = getBestSourceUrl(source)
    if (!url) return
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const resetAnnexureState = () => {
    setShowFollowUp(false)
    setFollowUpQuestion('')
    setFollowUpResult(null)
    setFollowUpError(null)
  }

  const runUnifiedQuery = async (questionText) => {
    setLoading(true)
    setError(null)

    try {
      const [chatResponse, searchResponse] = await Promise.allSettled([
        chatWithLAQs(questionText),
        searchLAQs(questionText),
      ])

      if (chatResponse.status === 'fulfilled') {
        setAnswerResult(chatResponse.value)
      } else {
        setAnswerResult(null)
      }

      if (searchResponse.status === 'fulfilled') {
        setRawResults(searchResponse.value?.results || [])
      } else {
        setRawResults([])
      }

      if (chatResponse.status === 'rejected' && searchResponse.status === 'rejected') {
        setError(getErrorMessage(chatResponse.reason, 'Failed to fetch answer and search results'))
      }

      if (chatResponse.status === 'rejected' && searchResponse.status === 'fulfilled') {
        setError('Answer generation failed, but raw matches are shown below.')
        setViewMode('raw')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!query.trim()) return

    resetAnnexureState()
    setShowRefine(false)
    setRefineQuery(query.trim())
    await runUnifiedQuery(query.trim())
  }

  const handleRefineSubmit = async (e) => {
    e.preventDefault()
    if (!refineQuery.trim()) return

    const refined = refineQuery.trim()
    setQuery(refined)
    resetAnnexureState()
    await runUnifiedQuery(refined)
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
        parentAnswerText: answerResult?.answer || '',
      })
      setFollowUpResult(response)
    } catch (err) {
      setFollowUpError(getErrorMessage(err, 'Annexure follow-up failed'))
    } finally {
      setFollowUpLoading(false)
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
        <h2>Ask LAQ</h2>
        <p>Get an AI answer and verify it with direct LAQ evidence in one place</p>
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

      {(answerResult || rawResults.length > 0) && (
        <div className="view-toggle" role="tablist" aria-label="Result view mode">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'answer'}
            className={`view-toggle-btn ${viewMode === 'answer' ? 'active' : ''}`}
            onClick={() => setViewMode('answer')}
          >
            Answer View
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'raw'}
            className={`view-toggle-btn ${viewMode === 'raw' ? 'active' : ''}`}
            onClick={() => setViewMode('raw')}
          >
            Raw Search View
          </button>
        </div>
      )}

      {error && <div className="unified-error">{error}</div>}

      {viewMode === 'answer' && answerResult && (
        <div className="assistant-result">
          <div className="answer-section">
            <h3>AI Answer</h3>
            <div className="answer-text">{answerResult.answer}</div>

            <div className="quick-actions">
              <button
                type="button"
                className="secondary-action-btn"
                onClick={() => {
                  setShowRefine((prev) => !prev)
                  setRefineQuery(query)
                }}
              >
                Refine
              </button>
              <button
                type="button"
                className="annexure-action-btn"
                onClick={() => setShowFollowUp((prev) => !prev)}
                data-testid="ask-annexure-btn"
              >
                Ask on annexure
              </button>
            </div>

            {showRefine && (
              <div className="refine-panel">
                <form onSubmit={handleRefineSubmit} className="refine-form">
                  <input
                    type="text"
                    value={refineQuery}
                    onChange={(e) => setRefineQuery(e.target.value)}
                    placeholder="Refine your question..."
                  />
                  <button type="submit" disabled={loading}>Apply</button>
                </form>
              </div>
            )}

            <div className="annexure-followup-section">
              <div className="annexure-followup-header">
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
                </div>
              )}
            </div>
          </div>

          {evidenceSources.length > 0 && (
            <div className="sources-section">
              <h4>Evidence (Matched LAQs: {evidenceSources.length})</h4>
              
              {evidenceSources.map((src, i) => (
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

                  <div className="source-actions">
                    <button
                      type="button"
                      className="open-source-btn"
                      disabled={!getBestSourceUrl(src)}
                      onClick={() => openBestSource(src)}
                    >
                      Open source
                    </button>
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

      {viewMode === 'raw' && rawResults.length > 0 && (
        <div className="sources-section">
          <h4>Raw Search Results ({rawResults.length})</h4>

          {rawResults.map((src, i) => (
            <div key={i} className="source-card">
              <div className="source-header">
                <div className="source-meta">
                  <span className="source-number">LAQ #{src.metadata?.laq_number || 'N/A'}</span>
                  <span className="source-date">{src.metadata?.date || 'N/A'}</span>
                  <span className="source-similarity">{src.similarity_score?.toFixed?.(1) || '0.0'}% match</span>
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

              <div className="source-actions">
                <button
                  type="button"
                  className="open-source-btn"
                  disabled={!getBestSourceUrl(src)}
                  onClick={() => openBestSource(src)}
                >
                  Open source
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default Chat