import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import Chat from '../Chat'
import {
  chatWithAnnexureFollowUp,
  chatWithLAQs,
  uploadAnnexureViaProxy,
} from '../../services/api'

vi.mock('../../services/api', () => ({
  chatWithLAQs: vi.fn(),
  chatWithAnnexureFollowUp: vi.fn(),
  uploadAnnexureViaProxy: vi.fn(),
}))

const baseChatResponse = {
  answer: 'Primary LAQ answer from assistant.',
  sources: [
    {
      question: 'Question?',
      answer: 'Answer',
      similarity_score: 91.2,
      metadata: {
        laq_number: 'LAQ 012',
        date: '2025-01-01',
        minister: 'Minister Name',
      },
      attachment_urls: [],
      reply_document_url: null,
    },
  ],
}

describe('Chat annexure follow-up UX', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    uploadAnnexureViaProxy.mockResolvedValue({ success: true })
  })

  it('shows follow-up action under LAQ answer', async () => {
    chatWithLAQs.mockResolvedValue(baseChatResponse)
    const user = userEvent.setup()

    render(<Chat />)

    await user.type(
      screen.getByPlaceholderText('Enter an LAQ or policy-related query...'),
      'What is the allocation?'
    )
    await user.click(screen.getByRole('button', { name: 'Submit Query' }))

    expect(await screen.findByText('Primary LAQ answer from assistant.')).toBeInTheDocument()
    expect(screen.getByTestId('ask-annexure-btn')).toBeInTheDocument()
  })

  it('renders successful annexure follow-up answer', async () => {
    chatWithLAQs.mockResolvedValue(baseChatResponse)
    chatWithAnnexureFollowUp.mockResolvedValue({
      sourceType: 'annexure_followup',
      laqNumber: 'LAQ 012',
      answer: 'Department-wise breakup: Education 100, Health 50.',
      hasAnnexureData: true,
      annexureData: [{ department: 'Education', value: 100 }],
      queryUsed: { laq_number: 'LAQ 012' },
    })

    const user = userEvent.setup()
    render(<Chat />)

    await user.type(
      screen.getByPlaceholderText('Enter an LAQ or policy-related query...'),
      'Tell me details'
    )
    await user.click(screen.getByRole('button', { name: 'Submit Query' }))

    await screen.findByText('Primary LAQ answer from assistant.')
    await user.click(screen.getByTestId('ask-annexure-btn'))
    await user.type(
      screen.getByTestId('annexure-followup-input'),
      'Show department-wise breakup'
    )
    await user.click(screen.getByTestId('annexure-followup-submit'))

    expect(await screen.findByTestId('annexure-followup-result')).toBeInTheDocument()
    expect(screen.getByText('Department-wise breakup: Education 100, Health 50.')).toBeInTheDocument()
  })

  it('renders user-friendly follow-up failure message', async () => {
    chatWithLAQs.mockResolvedValue(baseChatResponse)
    chatWithAnnexureFollowUp.mockRejectedValue({
      response: {
        data: {
          detail: {
            message: 'Annexure service temporarily unavailable',
            errorCode: 'ANNEXURE_SERVICE_UNAVAILABLE',
          },
        },
      },
    })

    const user = userEvent.setup()
    render(<Chat />)

    await user.type(
      screen.getByPlaceholderText('Enter an LAQ or policy-related query...'),
      'Tell me details'
    )
    await user.click(screen.getByRole('button', { name: 'Submit Query' }))

    await screen.findByText('Primary LAQ answer from assistant.')
    await user.click(screen.getByTestId('ask-annexure-btn'))
    await user.type(screen.getByTestId('annexure-followup-input'), 'Show breakup')
    await user.click(screen.getByTestId('annexure-followup-submit'))

    await waitFor(() => {
      expect(screen.getByTestId('annexure-followup-error')).toHaveTextContent(
        'Annexure service temporarily unavailable'
      )
    })
  })
})
