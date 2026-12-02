import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowDownLeft, ArrowDownRight, ArrowLeftRight, ArrowRight, ArrowUpRight,
  AtSign, Bell, Bot, CalendarDays, ChevronDown, CircleDollarSign, Coffee, Copy,
  CircleAlert, CreditCard, Download, Ellipsis, Eye, EyeOff, FileText, Headphones, Home, Leaf, Mail,
  KeyRound, LockKeyhole, MessageCircle, Search, Send, ShieldCheck, ShoppingBag, Snowflake, Sparkles,
  UserRound, X,
} from 'lucide-react'
import './styles.css'

const API_URL = import.meta.env.VITE_API_URL || ''
const ranges = ['7D', '30D', '90D']
const chartValues = {
  '7D': '0,114 44,98 88,105 132,69 176,82 220,53 264,62 308,34 352,42 396,14',
  '30D': '0,115 44,103 88,112 132,77 176,84 220,58 264,66 308,43 352,50 396,16',
  '90D': '0,116 44,105 88,80 132,94 176,64 220,70 264,44 308,57 352,29 396,15',
}

function money(cents, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency, minimumFractionDigits: 2,
  }).format(cents / 100)
}

function dateInputValue(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return localDate.toISOString().slice(0, 10)
}

function displayDate(value) {
  if (!value) return '—'
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  })
}

function storedAccessToken() {
  return sessionStorage.getItem('tizpay_access_token') || ''
}

function App() {
  const [experience, setExperience] = useState(() => {
    if (new URLSearchParams(window.location.search).has('reset_token')) return 'auth'
    return storedAccessToken() ? 'dashboard' : 'home'
  })
  const [authView, setAuthView] = useState(() => {
    const resetToken = new URLSearchParams(window.location.search).get('reset_token')
    return resetToken ? 'reset' : 'login'
  })
  const [authEmail, setAuthEmail] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [authError, setAuthError] = useState(false)
  const [authSubmitting, setAuthSubmitting] = useState(false)
  const [resetToken, setResetToken] = useState(
    () => new URLSearchParams(window.location.search).get('reset_token') || '',
  )
  const [accessToken, setAccessToken] = useState(storedAccessToken)
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [range, setRange] = useState('30D')
  const [query, setQuery] = useState('')
  const [transferOpen, setTransferOpen] = useState(false)
  const [depositOpen, setDepositOpen] = useState(false)
  const [receiveOpen, setReceiveOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [cardsOpen, setCardsOpen] = useState(false)
  const [cardFrozen, setCardFrozen] = useState(false)
  const [cardDetailsVisible, setCardDetailsVisible] = useState(false)
  const [statementOpen, setStatementOpen] = useState(false)
  const [statementEndDate, setStatementEndDate] = useState(() => dateInputValue(new Date()))
  const [statementStartDate, setStatementStartDate] = useState(() => {
    const start = new Date()
    start.setDate(start.getDate() - 29)
    return dateInputValue(start)
  })
  const [statementTransactions, setStatementTransactions] = useState([])
  const [statementLoading, setStatementLoading] = useState(false)
  const [statementError, setStatementError] = useState('')
  const [statementDownloadStatus, setStatementDownloadStatus] = useState('')
  const [statementDownloading, setStatementDownloading] = useState(false)
  const [profile, setProfile] = useState({ full_name: '', email: '' })
  const [profileEditorOpen, setProfileEditorOpen] = useState(false)
  const [profileDraft, setProfileDraft] = useState({ full_name: '', owner_name: '', currency: 'USD' })
  const [profileSaving, setProfileSaving] = useState(false)
  const [accountAction, setAccountAction] = useState('')
  const [accountActionNotice, setAccountActionNotice] = useState('')
  const [accountActionSaving, setAccountActionSaving] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [chatDraft, setChatDraft] = useState('')
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', text: 'Hi Yasir! I’m TizChat. What can I help you with today?' },
  ])
  const [sending, setSending] = useState(false)
  const [depositing, setDepositing] = useState(false)
  const [notice, setNotice] = useState('')
  const chatEndRef = useRef(null)

  function transitionToAuth(view = 'login') {
    const showAuth = () => {
      setAuthView(view)
      setAuthNotice('')
      setAuthError(false)
      setExperience('auth')
    }
    if (document.startViewTransition) {
      document.startViewTransition(showAuth)
      return
    }
    showAuth()
  }

  useEffect(() => {
    if (!resetToken) return
    const url = new URL(window.location.href)
    url.searchParams.delete('reset_token')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }, [])

  function signOut() {
    sessionStorage.removeItem('tizpay_access_token')
    setAccessToken('')
    setOverview(null)
    setProfile({ full_name: '', email: '' })
    setProfileEditorOpen(false)
    setAccountAction('')
    setAccountActionNotice('')
    setExperience('auth')
    setAuthView('login')
    setAccountOpen(false)
    setNotice('')
  }

  function closeAccount() {
    setAccountOpen(false)
    setAccountAction('')
    setAccountActionNotice('')
  }

  async function apiFetch(url, options = {}) {
    const headers = new Headers(options.headers || {})
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
    const response = await fetch(url, { ...options, headers })
    if (response.status === 401 && accessToken) signOut()
    return response
  }

  async function loadOverview() {
    if (!accessToken) return
    try {
      const response = await apiFetch(`${API_URL}/api/overview`)
      if (!response.ok) throw new Error('Could not load your wallet.')
      setOverview(await response.json())
      setError('')
    } catch {
      setError('Your wallet is offline. Start the API and database to see live data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!accessToken) return
    setLoading(true)
    loadOverview()
  }, [accessToken])

  async function loadAccountProfile() {
    if (!accessToken) return
    try {
      const response = await apiFetch(`${API_URL}/api/auth/me`)
      if (!response.ok) throw new Error('Could not load account details.')
      const user = await response.json()
      setProfile({ full_name: user.full_name || '', email: user.email || '' })
      setProfileDraft((current) => ({
        full_name: user.full_name || current.full_name || '',
        owner_name: overview?.owner_name || current.owner_name || user.full_name || '',
        currency: overview?.currency || current.currency || 'USD',
      }))
    } catch {
      setProfile({ full_name: '', email: '' })
    }
  }

  useEffect(() => {
    if (!accessToken) return
    loadAccountProfile()
  }, [accessToken])

  useEffect(() => {
    if (!overview) return
    setProfileDraft((current) => ({
      full_name: profile.full_name || current.full_name || '',
      owner_name: overview.owner_name || current.owner_name || '',
      currency: overview.currency || current.currency || 'USD',
    }))
  }, [overview, profile.full_name])

  useEffect(() => {
    if (!statementOpen) return undefined
    if (!statementStartDate || !statementEndDate || statementStartDate > statementEndDate) {
      setStatementTransactions([])
      setStatementError('Choose a valid date range.')
      setStatementLoading(false)
      return undefined
    }

    const controller = new AbortController()
    async function loadStatement() {
      setStatementLoading(true)
      setStatementError('')
      setStatementDownloadStatus('')
      try {
        const params = new URLSearchParams({ start_date: statementStartDate, end_date: statementEndDate })
        const response = await apiFetch(`${API_URL}/api/transactions?${params}`, { signal: controller.signal })
        const result = await response.json()
        if (!response.ok) throw new Error(result.detail || 'Could not load the statement.')
        setStatementTransactions(result)
      } catch (err) {
        if (!controller.signal.aborted) {
          setStatementError(err.message || 'Could not load the statement.')
          setStatementTransactions([])
        }
      } finally {
        if (!controller.signal.aborted) setStatementLoading(false)
      }
    }
    loadStatement()
    return () => controller.abort()
  }, [accessToken, statementOpen, statementStartDate, statementEndDate])

  const transactions = useMemo(() => {
    const items = overview?.transactions || []
    return items.filter((item) =>
      `${item.title} ${item.category}`.toLowerCase().includes(query.toLowerCase()),
    )
  }, [overview, query])

  async function sendTransfer(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const amount = Math.round(Number(form.get('amount')) * 100)
    const recipient = String(form.get('recipient')).trim()
    if (!Number.isFinite(amount) || amount < 1) {
      setNotice('Enter an amount greater than $0.00.')
      return
    }
    setSending(true)
    setNotice('')
    try {
      const response = await apiFetch(`${API_URL}/api/transfers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient, amount_cents: amount }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.detail || 'Transfer could not be sent.')
      setTransferOpen(false)
      setNotice(`Sent ${money(amount, overview?.currency)} to ${recipient}.`)
      await loadOverview()
    } catch (err) {
      setNotice(err.message || 'Could not reach the payment service.')
    } finally {
      setSending(false)
    }
  }

  async function addDeposit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const amount = Math.round(Number(form.get('amount')) * 100)
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 10_000_000) {
      setNotice('Enter an amount between $0.01 and $100,000.00.')
      return
    }
    setDepositing(true)
    setNotice('')
    try {
      const response = await apiFetch(`${API_URL}/api/deposits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount_cents: amount }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.detail || 'Money could not be added.')
      setDepositOpen(false)
      setNotice(`Added ${money(amount, currency)} in simulated funds. No real payment was processed.`)
      await loadOverview()
    } catch (err) {
      setNotice(err.message || 'Could not reach the payment service.')
    } finally {
      setDepositing(false)
    }
  }

  async function copyWalletName() {
    try {
      await navigator.clipboard.writeText(ownerName)
      setNotice('Wallet name copied to clipboard.')
    } catch {
      setNotice(`Share this wallet name with the sender: ${ownerName}`)
    }
    setReceiveOpen(false)
  }

  const currency = overview?.currency || 'USD'
  const ownerName = overview?.owner_name || 'Yasir Ali'
  const firstName = ownerName.split(' ')[0]
  const initials = ownerName.split(/\s+/).map((name) => name[0]).slice(0, 2).join('').toUpperCase()
  const username = `@${ownerName.toLowerCase().replace(/[^a-z0-9]+/g, '')}`
  const todayDate = dateInputValue(new Date())
  const statementTotals = statementTransactions.reduce((totals, transaction) => {
    if (transaction.direction === 'in') totals.income += transaction.amount_cents
    else totals.spending += transaction.amount_cents
    return totals
  }, { income: 0, spending: 0 })

  async function saveProfile(event) {
    event.preventDefault()
    const fullName = profileDraft.full_name.trim()
    const ownerNameValue = profileDraft.owner_name.trim()
    const currencyValue = profileDraft.currency.trim().toUpperCase()
    if (!fullName || !ownerNameValue || !currencyValue) {
      setNotice('Please complete your profile before saving.')
      return
    }
    if (currencyValue.length !== 3 || !/^[A-Z]+$/.test(currencyValue)) {
      setNotice('Currency codes must be exactly 3 letters, like USD or EUR.')
      return
    }

    setProfileSaving(true)
    setNotice('')
    try {
      const response = await apiFetch(`${API_URL}/api/account`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          owner_name: ownerNameValue,
          currency: currencyValue,
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.detail || 'Profile could not be updated.')
      setProfile({ full_name: result.full_name, email: result.email })
      setOverview((current) => current ? {
        ...current,
        owner_name: result.owner_name,
        email: result.email,
        currency: result.currency,
      } : current)
      setProfileDraft({
        full_name: result.full_name,
        owner_name: result.owner_name,
        currency: result.currency,
      })
      setProfileEditorOpen(false)
      setNotice('Profile updated successfully.')
    } catch (err) {
      setNotice(err.message || 'Could not update your profile.')
    } finally {
      setProfileSaving(false)
    }
  }

  function finishAccountAction(message, email = profile.email) {
    signOut()
    setAuthEmail(email)
    setAuthNotice(message)
    setAuthError(false)
  }

  async function changeEmail(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setAccountActionSaving(true)
    setAccountActionNotice('')
    try {
      const response = await apiFetch(`${API_URL}/api/auth/email`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: String(formData.get('email') || '').trim(),
          current_password: String(formData.get('current_password') || ''),
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.detail || 'Email address could not be updated.')
      setProfile((current) => ({ ...current, email: result.email }))
      setAccountAction('')
      setAccountActionNotice(result.message)
    } catch (err) {
      setAccountActionNotice(err.message || 'Could not update your email address.')
    } finally {
      setAccountActionSaving(false)
    }
  }

  async function changePassword(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const newPassword = String(formData.get('new_password') || '')
    if (newPassword !== String(formData.get('confirm_password') || '')) {
      setAccountActionNotice('The new passwords do not match.')
      return
    }

    setAccountActionSaving(true)
    setAccountActionNotice('')
    try {
      const response = await apiFetch(`${API_URL}/api/auth/password`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_password: String(formData.get('current_password') || ''),
          new_password: newPassword,
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.detail || 'Password could not be updated.')
      finishAccountAction(result.message, profile.email)
    } catch (err) {
      setAccountActionNotice(err.message || 'Could not update your password.')
    } finally {
      setAccountActionSaving(false)
    }
  }

  async function deleteAccount(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    if (String(formData.get('confirmation') || '') !== 'DELETE') {
      setAccountActionNotice('Type DELETE exactly to confirm account deletion.')
      return
    }

    setAccountActionSaving(true)
    setAccountActionNotice('')
    try {
      const response = await apiFetch(`${API_URL}/api/auth/account`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_password: String(formData.get('current_password') || ''),
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.detail || 'Account could not be deleted.')
      finishAccountAction(result.message, '')
    } catch (err) {
      setAccountActionNotice(err.message || 'Could not delete your account.')
    } finally {
      setAccountActionSaving(false)
    }
  }

  async function downloadStatementPdf() {
    setStatementDownloading(true)
    setStatementDownloadStatus('')
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ])
      const document = new jsPDF()
      const pageWidth = document.internal.pageSize.getWidth()
      document.setFillColor(35, 41, 31)
      document.roundedRect(15, 15, pageWidth - 30, 34, 4, 4, 'F')
      document.setTextColor(201, 247, 101)
      document.setFontSize(9)
      document.setFont('helvetica', 'bold')
      document.text('TIZPAY', 22, 24)
      document.setTextColor(255, 255, 255)
      document.setFontSize(17)
      document.text('Account statement', 22, 40)
      document.setTextColor(54, 61, 49)
      document.setFontSize(10)
      document.text(`Account holder: ${ownerName}`, 15, 60)
      document.setTextColor(115, 122, 109)
      document.setFontSize(9)
      document.text(`Statement period: ${displayDate(statementStartDate)} – ${displayDate(statementEndDate)}`, 15, 67)

      const summaryY = 76
      const summaryGap = 4
      const summaryWidth = (pageWidth - 30 - summaryGap * 2) / 3
      const summaryCards = [
        ['MONEY IN', money(statementTotals.income, currency)],
        ['MONEY OUT', money(statementTotals.spending, currency)],
        ['TRANSACTIONS', String(statementTransactions.length)],
      ]
      summaryCards.forEach(([label, value], index) => {
        const x = 15 + index * (summaryWidth + summaryGap)
        document.setFillColor(246, 248, 242)
        document.roundedRect(x, summaryY, summaryWidth, 25, 2, 2, 'F')
        document.setTextColor(119, 128, 109)
        document.setFontSize(7)
        document.text(label, x + 4, summaryY + 8)
        document.setTextColor(49, 57, 44)
        document.setFontSize(index === 2 ? 11 : 9)
        document.text(value, x + 4, summaryY + 18)
      })

      const rows = statementTransactions.map((transaction) => [
        displayDate(transaction.created_at.slice(0, 10)),
        transaction.title,
        transaction.category,
        transaction.status,
        `${transaction.direction === 'in' ? '+' : '−'}${money(transaction.amount_cents, currency)}`,
      ])
      autoTable(document, {
        startY: 110,
        head: [['Date', 'Description', 'Category', 'Status', 'Amount']],
        body: rows.length ? rows : [['—', 'No activity during this period', '—', '—', '—']],
        theme: 'grid',
        margin: { left: 15, right: 15 },
        styles: { font: 'helvetica', fontSize: 8, cellPadding: 3, textColor: [62, 69, 58], lineColor: [231, 234, 226] },
        headStyles: { fillColor: [239, 244, 231], textColor: [68, 82, 53], fontStyle: 'bold' },
        columnStyles: { 0: { cellWidth: 29 }, 2: { cellWidth: 30 }, 3: { cellWidth: 25 }, 4: { halign: 'right', cellWidth: 32 } },
      })
      document.save(`tizpay-statement-${statementStartDate}-to-${statementEndDate}.pdf`)
      setStatementDownloadStatus('Your PDF statement is ready.')
    } catch {
      setStatementDownloadStatus('Could not create the PDF. Please try again.')
    } finally {
      setStatementDownloading(false)
    }
  }

  useEffect(() => {
    if (chatOpen) chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [chatMessages, chatOpen])

  function getChatReply(message) {
    const text = message.toLowerCase()
    if (/balance|funds|money do i have/.test(text)) {
      return `Your available balance is ${money(overview?.balance_cents || 0, currency)}.`
    }
    if (/send|transfer|pay someone/.test(text)) {
      return 'To send money, use the Send money button in the top bar or on your wallet card. You’ll need the recipient’s name and an amount.'
    }
    if (/receive|request|get paid/.test(text)) {
      return `To receive money, share your TizPay username ${username}. Incoming payments are not available yet.`
    }
    if (/username|account|profile|password|personal detail/.test(text)) {
      return `Your TizPay username is ${username}. Click your profile avatar to see your account details. Passwords are stored as secure hashes and are never displayed.`
    }
    if (/activity|transaction|recent|history/.test(text)) {
      const recent = overview?.transactions?.slice(0, 3) || []
      return recent.length
        ? `Your latest activity includes ${recent.map((item) => item.title).join(', ')}. See the Recent activity section for amounts and dates.`
        : 'There are no recent transactions to show yet.'
    }
    if (/help|support|contact/.test(text)) {
      return 'I can help with your balance, transfers, receiving money, profile details, and recent activity. TizChat is an automated support assistant.'
    }
    return 'I can help with your balance, sending or receiving money, account details, and recent activity. What would you like to know?'
  }

  function sendChatMessage(event) {
    event.preventDefault()
    const message = chatDraft.trim()
    if (!message) return
    setChatMessages((messages) => [
      ...messages,
      { role: 'user', text: message },
      { role: 'assistant', text: getChatReply(message) },
    ])
    setChatDraft('')
  }

  async function handleAuthSubmit(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const invalidInput = Array.from(formElement.elements).find(
      (element) => element.required && !element.validity.valid,
    )
    if (invalidInput) {
      const fieldName = invalidInput.name === 'name' ? 'your full name'
        : invalidInput.name === 'email' ? 'your email address'
          : 'your password'
      const message = invalidInput.validity.valueMissing
        ? `Please enter ${fieldName}.`
        : invalidInput.validity.typeMismatch
          ? 'Enter a valid email address.'
          : invalidInput.validity.tooShort
            ? invalidInput.name === 'name'
              ? 'Your name must be at least 2 characters.'
              : 'Your password must be at least 8 characters.'
            : 'Please check this field and try again.'
      setAuthError(true)
      setAuthNotice(message)
      invalidInput.focus()
      return
    }

    const email = String(form.get('email') || '').trim()
    setAuthNotice('')
    setAuthError(false)
    setAuthSubmitting(true)
    try {
      if (authView === 'forgot') {
        const response = await fetch(`${API_URL}/api/auth/password-reset`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.detail || 'Could not request a password reset.')
        setAuthNotice(result.message)
        return
      }

      if (authView === 'reset') {
        const response = await fetch(`${API_URL}/api/auth/password-reset/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: resetToken,
            new_password: String(form.get('password') || ''),
          }),
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.detail || 'Could not reset your password.')
        signOut()
        setAuthNotice(result.message)
        setAuthView('login')
        setResetToken('')
        window.history.replaceState(null, '', window.location.pathname)
        return
      }

      const signup = authView === 'signup'
      const response = await fetch(`${API_URL}/api/auth/${signup ? 'signup' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password: String(form.get('password') || ''),
          ...(authView === 'login' ? { remember_me: form.get('remember') === 'on' } : {}),
          ...(signup ? { full_name: String(form.get('name') || '').trim() } : {}),
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.detail || 'Could not sign in.')

      if (signup) {
        setAuthEmail(email)
        setAuthView('login')
        setAuthNotice(result.message || 'Account created successfully. Please sign in.')
        return
      }

      sessionStorage.removeItem('tizpay_access_token')
      sessionStorage.setItem('tizpay_access_token', result.access_token)
      setOverview(null)
      setAccessToken(result.access_token)
      setExperience('dashboard')
      setNotice('Signed in successfully.')
    } catch (err) {
      setAuthError(true)
      setAuthNotice(err.message || 'Could not reach the authentication service.')
    } finally {
      setAuthSubmitting(false)
    }
  }

  return (
    experience === 'home' ? <LandingPage
      onLogin={() => transitionToAuth('login')}
      onSignup={() => transitionToAuth('signup')}
    /> : experience === 'auth' ? <main className="auth-page">
      <nav className="auth-nav" aria-label="Authentication navigation">
        <a className="auth-brand" href="#signin" aria-label="TizPay"><img src="/tizpay-logo.png" alt="TizPay" /></a>
        <div className="auth-nav-trust"><ShieldCheck size={15} /> A little more clarity, every day</div>
      </nav>
      <div className="auth-layout">
        <section className="auth-intro">
          <div className="auth-intro-orb"><img src="/tizpay-mark.png" alt="" /><i /><i /><i /></div>
          <p className="auth-eyebrow">YOUR MONEY, AT A GLANCE</p>
          <h1>Make room for<br /><span>what matters.</span></h1>
          <p className="auth-intro-copy">One thoughtful place for your everyday money. See your balance, follow your activity, and feel more in control.</p>
          <div className="auth-benefits"><span><i /> A clear view of your wallet</span><span><i /> Your activity, all in one place</span></div>
          <div className="auth-trust-card"><ShieldCheck size={17} /><span><strong>Your money, your view.</strong><small>A simple, private-feeling space to stay on top of things.</small></span></div>
        </section>
        <section className="auth-card" aria-labelledby="auth-title">
          {authView !== 'forgot' && authView !== 'reset' && <div className="auth-tabs" role="tablist" aria-label="Account access">
            <button className={authView === 'login' ? 'auth-tab active' : 'auth-tab'} role="tab" aria-selected={authView === 'login'} onClick={() => { setAuthView('login'); setAuthNotice('') }}>Sign in</button>
            <button className={authView === 'signup' ? 'auth-tab active' : 'auth-tab'} role="tab" aria-selected={authView === 'signup'} onClick={() => { setAuthView('signup'); setAuthNotice('') }}>Create account</button>
          </div>}
          <div className="auth-card-heading">
            <span className="auth-heading-icon">{authView === 'forgot' || authView === 'reset' ? <KeyRound size={19} /> : authView === 'signup' ? <UserRound size={19} /> : <LockKeyhole size={19} />}</span>
            <p className="auth-eyebrow">{authView === 'forgot' || authView === 'reset' ? 'ACCOUNT RECOVERY' : authView === 'signup' ? 'A FRESH START' : 'WELCOME BACK'}</p>
            <h2 id="auth-title">{authView === 'forgot' ? 'Reset your password' : authView === 'reset' ? 'Choose a new password' : authView === 'signup' ? 'Create your account' : 'Good to see you.'}</h2>
            <p>{authView === 'forgot' ? 'Enter your email and we’ll send a one-time reset link if email delivery is configured.' : authView === 'reset' ? 'Choose a new password for your TizPay account.' : authView === 'signup' ? 'A clearer view of your money starts here.' : 'Sign in to your personal money space.'}</p>
          </div>
          <form className="auth-form" noValidate onInput={() => { if (authError) { setAuthError(false); setAuthNotice('') } }} onSubmit={handleAuthSubmit}>
            {authView === 'signup' && <label>Full name<span className="auth-input"><UserRound size={16} /><input autoComplete="name" name="name" placeholder="Your full name" minLength="2" required /></span></label>}
            {authView !== 'reset' && <label>Email address<span className="auth-input"><Mail size={16} /><input autoComplete="email" name="email" type="email" placeholder="you@example.com" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} required /></span></label>}
            {authView !== 'forgot' && <label>{authView === 'reset' ? 'New password' : 'Password'}<span className="auth-input"><LockKeyhole size={16} /><input autoComplete={authView === 'login' ? 'current-password' : 'new-password'} name="password" type="password" placeholder={authView === 'login' ? 'Your password' : 'Uppercase, lowercase, and number'} pattern={authView === 'login' ? undefined : '(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{8,128}'} minLength={authView === 'login' ? undefined : 8} maxLength="128" required /></span></label>}
            {authView === 'login' && <div className="auth-form-options"><button type="button" onClick={() => { setAuthView('forgot'); setAuthNotice('') }}>Forgot password?</button></div>}
            {authNotice && <div className={`auth-feedback ${authError ? 'auth-feedback-error' : 'auth-feedback-success'}`} role={authError ? 'alert' : 'status'}>
              <span className="auth-feedback-icon">{authError ? <CircleAlert size={17} /> : <ShieldCheck size={17} />}</span>
              <span className="auth-feedback-copy"><strong>{authError ? 'Let’s fix that' : 'You’re all set'}</strong><span>{authNotice}</span></span>
            </div>}
            <button className="auth-submit" type="submit" disabled={authSubmitting}>{authSubmitting ? 'Please wait…' : authView === 'forgot' ? 'Send reset instructions' : authView === 'reset' ? 'Update password' : authView === 'signup' ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></button>
          </form>
          {authView === 'forgot' || authView === 'reset' ? <button className="auth-back" type="button" onClick={() => { setAuthView('login'); setAuthNotice(''); setAuthError(false) }}>Back to sign in</button>
            : <p className="auth-switch">{authView === 'signup' ? 'Already have an account?' : 'New to TizPay?'} <button type="button" onClick={() => { setAuthView(authView === 'signup' ? 'login' : 'signup'); setAuthNotice(''); setAuthError(false) }}>{authView === 'signup' ? 'Sign in' : 'Create an account'}</button></p>}
          <p className="auth-security-note">Passwords are stored as secure hashes. Wallet data is available only after signing in.</p>
        </section>
      </div>
      <section className="auth-feature-section" aria-labelledby="auth-feature-title">
        <div className="auth-feature-inner">
          <p className="auth-eyebrow">EVERYDAY MONEY, MADE CLEAR</p>
          <h2 id="auth-feature-title">A clearer view of your money.</h2>
          <p className="auth-feature-lead">Welcome to the official TizPay wallet app. View balances and activity, review spending, and explore wallet tools. Funds and transactions are simulated; no real payments are processed.</p>
          <div className="auth-feature-grid">
            <article className="auth-feature-card">
              <span className="auth-feature-icon"><CircleDollarSign size={18} /></span>
              <h3>Your wallet at a glance</h3>
              <p>Check your available balance and see money in and out in one place.</p>
            </article>
            <article className="auth-feature-card">
              <span className="auth-feature-icon"><ArrowLeftRight size={18} /></span>
              <h3>Activity made easier</h3>
              <p>Browse recent transactions, search activity, and download a statement.</p>
            </article>
            <article className="auth-feature-card">
              <span className="auth-feature-icon"><FileText size={18} /></span>
              <h3>Spending in view</h3>
              <p>Review your spending summary and keep everyday money organized.</p>
            </article>
            <article className="auth-feature-card">
              <span className="auth-feature-icon"><ShieldCheck size={18} /></span>
              <h3>Explore with simulated funds</h3>
              <p>Explore wallet actions with simulated funds—no real transfers or payments.</p>
            </article>
          </div>
        </div>
      </section>
      <footer className="auth-footer"><span>© 2025 TizPay</span><span>Built for everyday clarity</span></footer>
    </main> : (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#overview" aria-label="Tiz Pay home">
          <img className="brand-logo" src="/tizpay-logo.png" alt="" />
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          <a className="nav-link selected" href="#overview"><Home size={17} /> Overview</a>
          <a className="nav-link" href="#activity"><ArrowLeftRight size={17} /> Activity</a>
          <button className={`nav-link ${cardsOpen ? 'selected' : ''}`} onClick={() => setCardsOpen(true)}>
            <CreditCard size={17} /> Cards <span className="nav-tag">1</span>
          </button>
        </nav>

        <div className="workspace-label tools-label">YOUR TOOLS</div>
        <nav className="primary-nav" aria-label="Wallet tools">
          <button className="nav-link" onClick={() => setNotice('Spending insights are coming soon.')}>
            <Sparkles size={17} /> Insights
          </button>
          <button className="nav-link" onClick={() => setNotice('Statements are coming soon.')}>
            <FileText size={17} /> Statements
          </button>
        </nav>

        <div className="sidebar-spacer" />
        <div className="help-link"><Headphones size={17} /><span>Need a hand?</span><ArrowRight size={14} /></div>
        <div className="profile-row">
          <button className="profile-account" aria-label="Open personal account details" onClick={() => setAccountOpen(true)}>
            <span className="avatar">{initials}</span>
            <span className="profile-copy"><strong>{ownerName}</strong><span>Personal account</span></span>
          </button>
          <button className="icon-button profile-menu" title="Account options" onClick={() => setNotice('Account settings are coming soon.')}><Ellipsis size={19} /></button>
        </div>
      </aside>

      <main className="main-content" id="overview">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>Overview</strong></div>
          <div className="top-actions">
            <button className="header-action header-deposit" aria-label="Add money" onClick={() => setDepositOpen(true)}><CircleDollarSign size={14} /><span>Add money</span></button>
            <button className="header-action header-send" aria-label="Send money" onClick={() => setTransferOpen(true)}><Send size={14} /><span>Send money</span></button>
            <button className="header-action header-receive" aria-label="Receive money" onClick={() => setReceiveOpen(true)}><ArrowDownLeft size={15} /><span>Receive money</span></button>
            <span className="secure-label"><ShieldCheck size={14} /> Secure space</span>
            <button className="icon-button notification-button" title="Notifications" onClick={() => setNotice('You are all caught up.')}>
              <Bell size={18} /><span className="notification-dot" />
            </button>
            <button className="top-avatar" title="Personal account details" onClick={() => setAccountOpen(true)}>{initials}<ChevronDown size={13} /></button>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-row">
            <div>
              <div className="eyebrow">YOUR MONEY, IN MOTION <span className="eyebrow-rule" /></div>
              <h1>Good morning, {firstName}<span className="heading-period">.</span></h1>
              <p className="welcome-subtitle">Here’s your financial snapshot for today.</p>
            </div>
            <button className="date-button" onClick={() => setStatementOpen(true)} aria-label="Choose statement date range"><CalendarDays size={15} /> Statement <ChevronDown size={14} /></button>
          </section>

          <div className="connection-banner" role="note">Wallet activity and card details are simulated. TizPay does not process real payments.</div>
          {error && <div className="connection-banner" role="status">{error}</div>}
          {notice && <div className="notice-banner" role="status"><span>{notice}</span><button className="icon-button" title="Dismiss" onClick={() => setNotice('')}><X size={16} /></button></div>}

          <section className="overview-grid" aria-label="Wallet overview">
            <div className="balance-panel">
              <div className="panel-kicker"><span>AVAILABLE BALANCE</span><span className="live-indicator"><i /> LIVE</span></div>
              <div className="balance-amount">{loading ? <span className="loading-dash">—</span> : money(overview?.balance_cents || 0, currency)}</div>
              <div className="balance-foot"><span><span className="balance-dot" /> Personal wallet</span><span>USD <ChevronDown size={13} /></span></div>
              <div className="balance-actions">
                <button className="send-button" onClick={() => setTransferOpen(true)}><Send size={15} /> Send money <ArrowUpRight size={15} /></button>
                <button className="request-button" onClick={() => setReceiveOpen(true)}><ArrowDownLeft size={16} /> Receive money</button>
              </div>
              <button className="manage-card-link" onClick={() => setCardsOpen(true)}><CreditCard size={14} /> Manage Visa card <ArrowRight size={13} /></button>
              <span className="balance-orbit orbit-one" /><span className="balance-orbit orbit-two" />
            </div>

            <div className="insight-panel">
              <div className="section-topline"><div><div className="panel-kicker dark-kicker">CASH FLOW <span className="trend-chip"><ArrowUpRight size={13} /> 12.8%</span></div><h2>Your money, at a glance</h2></div><button className="icon-button chart-menu" title="More chart options"><Ellipsis size={19} /></button></div>
              <div className="flow-legend"><span><i className="legend-in" /> In <strong>{money(overview?.income_cents || 0, currency)}</strong></span><span><i className="legend-out" /> Out <strong>{money(overview?.spending_cents || 0, currency)}</strong></span></div>
              <div className="chart-wrap" aria-label={`Balance trend for the last ${range}`}>
                <div className="chart-y-labels"><span>$5k</span><span>$3k</span><span>$1k</span></div>
                <svg className="balance-chart" viewBox="0 0 396 132" preserveAspectRatio="none" role="img" aria-label="Upward balance trend">
                  <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#c8f660" stopOpacity=".25" /><stop offset="100%" stopColor="#c8f660" stopOpacity="0" /></linearGradient></defs>
                  <path className="chart-gridline" d="M0 25H396 M0 65H396 M0 105H396" />
                  <polygon className="chart-area" points={`0,132 ${chartValues[range]} 396,132`} />
                  <polyline className="chart-line" points={chartValues[range]} />
                  <circle className="chart-point" cx="396" cy="14" r="4" />
                </svg>
                <div className="chart-x-labels"><span>01 Jun</span><span>08 Jun</span><span>15 Jun</span><span>22 Jun</span><span>Today</span></div>
              </div>
              <div className="range-switch" aria-label="Chart range">{ranges.map((item) => <button className={range === item ? 'range-active' : ''} key={item} onClick={() => setRange(item)}>{item}</button>)}</div>
            </div>
          </section>

          <section className="lower-grid">
            <div className="activity-panel" id="activity">
              <div className="activity-heading"><div><div className="panel-kicker dark-kicker">THE LATEST</div><h2>Recent activity</h2></div><div className="activity-controls"><label className="search-field"><Search size={15} /><input aria-label="Search activity" placeholder="Search" value={query} onChange={(event) => setQuery(event.target.value)} /></label><button className="all-activity" onClick={() => document.getElementById('activity-list')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}>See all <ArrowRight size={14} /></button></div></div>
              <div className="transaction-list" id="activity-list">
                {transactions.length ? transactions.map((transaction, index) => <TransactionRow key={transaction.id} transaction={transaction} currency={currency} index={index} />) : <div className="empty-state">{loading ? 'Loading activity…' : 'No matching activity.'}</div>}
              </div>
            </div>

            <aside className="side-stack">
              <div className="spending-panel">
                <div className="section-topline"><div><div className="panel-kicker dark-kicker">THIS MONTH</div><h2>Spending</h2></div><button className="icon-button" title="Spending options"><Ellipsis size={19} /></button></div>
                <div className="spending-total">{money(overview?.spending_cents || 0, currency)} <span>of $2,500</span></div>
                <div className="spend-track"><span /></div>
                <div className="spend-foot"><span><span className="spend-dot" /> 74% of monthly budget</span><span className="under-budget">On track</span></div>
              </div>
              <div className="savings-panel"><div className="savings-icon"><Leaf size={17} /></div><div className="savings-copy"><strong>Small steps add up.</strong><span>Set a savings goal for what’s next.</span></div><button className="icon-button savings-arrow" title="Explore savings" onClick={() => setNotice('Savings goals are coming soon.')}><ArrowRight size={17} /></button></div>
            </aside>
          </section>

          <footer className="page-footer"><span>© 2025 Tiz Pay, Inc.</span><span><ShieldCheck size={13} /> Your money is protected</span><button onClick={() => setNotice('Support: hello@tizpay.example')}>Help center</button></footer>
        </div>
      </main>

      {transferOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setTransferOpen(false) }}>
        <section className="transfer-modal" role="dialog" aria-modal="true" aria-labelledby="transfer-title">
          <div className="modal-top"><div className="modal-icon"><ArrowUpRight size={19} /></div><button className="icon-button" title="Close" onClick={() => setTransferOpen(false)}><X size={19} /></button></div>
          <div className="eyebrow">QUICK TRANSFER</div><h2 id="transfer-title">Send money</h2><p className="modal-description">Move money from your wallet in just a moment.</p>
          <form onSubmit={sendTransfer}>
            <label className="form-label" htmlFor="recipient">Send to</label><input className="form-input" id="recipient" name="recipient" placeholder="Name or email address" minLength="2" maxLength="100" required />
            <label className="form-label amount-label" htmlFor="amount">Amount</label><div className="amount-input-wrap"><span>$</span><input className="amount-input" id="amount" name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" required /></div>
            <div className="available-note">Available balance <strong>{money(overview?.balance_cents || 0, currency)}</strong></div>
            <button className="modal-submit" type="submit" disabled={sending}>{sending ? 'Sending…' : 'Review transfer'} <ArrowRight size={16} /></button>
          </form>
        </section>
      </div>}
      {depositOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDepositOpen(false) }}>
        <section className="transfer-modal" role="dialog" aria-modal="true" aria-labelledby="deposit-title">
          <div className="modal-top"><div className="modal-icon"><CircleDollarSign size={19} /></div><button className="icon-button" title="Close" onClick={() => setDepositOpen(false)}><X size={19} /></button></div>
          <div className="eyebrow">WALLET TOP-UP</div><h2 id="deposit-title">Add money</h2><p className="modal-description">Add simulated funds to explore your wallet. No real payment is processed.</p>
          <form onSubmit={addDeposit}>
            <label className="form-label amount-label" htmlFor="deposit-amount">Amount</label><div className="amount-input-wrap"><span>$</span><input className="amount-input" id="deposit-amount" name="amount" type="number" inputMode="decimal" min="0.01" max="100000" step="0.01" placeholder="0.00" required /></div>
            <div className="available-note"><span>Current balance</span><strong>{money(overview?.balance_cents || 0, currency)}</strong></div>
            <button className="modal-submit" type="submit" disabled={depositing}>{depositing ? 'Adding money…' : 'Add funds'} <ArrowRight size={16} /></button>
          </form>
        </section>
      </div>}
      {receiveOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setReceiveOpen(false) }}>
        <section className="transfer-modal" role="dialog" aria-modal="true" aria-labelledby="receive-title">
          <div className="modal-top"><div className="modal-icon"><ArrowDownLeft size={19} /></div><button className="icon-button" title="Close" onClick={() => setReceiveOpen(false)}><X size={19} /></button></div>
          <div className="eyebrow">GET PAID</div><h2 id="receive-title">Receive money</h2><p className="modal-description">Share your wallet name with the sender. Incoming payments are not available yet.</p>
          <div className="wallet-share"><span>Wallet name</span><strong>{ownerName}</strong></div>
          <button className="modal-submit" type="button" onClick={copyWalletName}>Copy wallet name <Copy size={16} /></button>
        </section>
      </div>}
      {accountOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeAccount() }}>
        <section className="account-modal" role="dialog" aria-modal="true" aria-labelledby="account-title">
          <div className="account-modal-top"><div><div className="eyebrow">YOUR PROFILE</div><h2 id="account-title">Personal account</h2></div><button className="icon-button" title="Close" onClick={closeAccount}><X size={19} /></button></div>
          <div className="account-identity"><span className="account-avatar">{initials}</span><div><strong>{ownerName}</strong><span>Personal wallet · {currency}</span></div><ShieldCheck size={19} /></div>
          <div className="account-details">
            <div className="account-detail"><span className="account-detail-icon"><CircleDollarSign size={16} /></span><div><small>Full name</small><strong>{profile.full_name || ownerName}</strong></div></div>
            <div className="account-detail"><span className="account-detail-icon"><Mail size={16} /></span><div><small>Email address</small><strong>{profile.email || overview?.email || '—'}</strong></div></div>
            <div className="account-detail"><span className="account-detail-icon"><AtSign size={16} /></span><div><small>TizPay username</small><strong>{username}</strong></div></div>
            <div className="account-detail"><span className="account-detail-icon"><ShieldCheck size={16} /></span><div><small>Account type</small><strong>Personal account</strong></div></div>
          </div>
          <button className="account-edit-button" type="button" onClick={() => setProfileEditorOpen((open) => !open)}>{profileEditorOpen ? 'Close editor' : 'Edit profile'}</button>
          {profileEditorOpen && <form className="account-editor" onSubmit={saveProfile}>
            <label className="profile-field"><span>Full name</span><input value={profileDraft.full_name} onChange={(event) => setProfileDraft((draft) => ({ ...draft, full_name: event.target.value }))} required /></label>
            <label className="profile-field"><span>Wallet name</span><input value={profileDraft.owner_name} onChange={(event) => setProfileDraft((draft) => ({ ...draft, owner_name: event.target.value }))} required /></label>
            <label className="profile-field"><span>Currency</span><input value={profileDraft.currency} maxLength={3} onChange={(event) => setProfileDraft((draft) => ({ ...draft, currency: event.target.value.toUpperCase() }))} required /></label>
            <div className="profile-actions">
              <button type="button" className="profile-cancel" onClick={() => setProfileEditorOpen(false)}>Cancel</button>
              <button type="submit" className="profile-save" disabled={profileSaving}>{profileSaving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>}
          <div className="account-security-actions">
            <button type="button" className="account-security-button" onClick={() => { setAccountAction(accountAction === 'email' ? '' : 'email'); setAccountActionNotice('') }}>Change email</button>
            <button type="button" className="account-security-button" onClick={() => { setAccountAction(accountAction === 'password' ? '' : 'password'); setAccountActionNotice('') }}>Change password</button>
          </div>
          {accountAction === 'email' && <form className="account-editor" onSubmit={changeEmail}>
            <label className="profile-field"><span>New email address</span><input type="email" name="email" defaultValue={profile.email} autoComplete="email" maxLength={320} required /></label>
            <label className="profile-field"><span>Current password</span><input type="password" name="current_password" autoComplete="current-password" maxLength={128} required /></label>
            <div className="profile-actions">
              <button type="button" className="profile-cancel" onClick={() => setAccountAction('')}>Cancel</button>
              <button type="submit" className="profile-save" disabled={accountActionSaving}>{accountActionSaving ? 'Saving…' : 'Update email'}</button>
            </div>
          </form>}
          {accountAction === 'password' && <form className="account-editor" onSubmit={changePassword}>
            <label className="profile-field"><span>Current password</span><input type="password" name="current_password" autoComplete="current-password" maxLength={128} required /></label>
            <label className="profile-field"><span>New password</span><input type="password" name="new_password" autoComplete="new-password" minLength={8} maxLength={128} pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}" title="Use 8-128 characters with an uppercase letter, a lowercase letter, and a number." required /></label>
            <label className="profile-field"><span>Confirm new password</span><input type="password" name="confirm_password" autoComplete="new-password" minLength={8} maxLength={128} required /></label>
            <div className="profile-actions">
              <button type="button" className="profile-cancel" onClick={() => setAccountAction('')}>Cancel</button>
              <button type="submit" className="profile-save" disabled={accountActionSaving}>{accountActionSaving ? 'Saving…' : 'Update password'}</button>
            </div>
          </form>}
          {accountActionNotice && <p className="account-action-notice" role="status">{accountActionNotice}</p>}
          {accountAction !== 'delete' && <button type="button" className="account-delete-button" onClick={() => { setAccountAction('delete'); setAccountActionNotice('') }}>Delete account</button>}
          {accountAction === 'delete' && <form className="account-editor account-delete-editor" onSubmit={deleteAccount}>
            <p className="account-delete-warning">This permanently deletes your account, wallet, and transaction history.</p>
            <label className="profile-field"><span>Current password</span><input type="password" name="current_password" autoComplete="current-password" maxLength={128} required /></label>
            <label className="profile-field"><span>Type DELETE to confirm</span><input name="confirmation" autoComplete="off" required /></label>
            <div className="profile-actions">
              <button type="button" className="profile-cancel" onClick={() => setAccountAction('')}>Cancel</button>
              <button type="submit" className="account-delete-confirm" disabled={accountActionSaving}>{accountActionSaving ? 'Deleting…' : 'Delete permanently'}</button>
            </div>
          </form>}
          <button className="account-done" onClick={closeAccount}>Done</button>
          <button className="account-signout" onClick={signOut}>Sign out</button>
          <p className="account-security-note">Your password is stored as a secure hash and can’t be viewed here.</p>
        </section>
      </div>}
      {statementOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setStatementOpen(false) }}>
        <section className="statement-modal" role="dialog" aria-modal="true" aria-labelledby="statement-title">
          <div className="statement-modal-top"><div><div className="eyebrow">ACCOUNT ACTIVITY</div><h2 id="statement-title">Your statement</h2></div><button className="icon-button" title="Close" onClick={() => setStatementOpen(false)}><X size={19} /></button></div>
          <p className="statement-description">Choose a date range to review and download your account activity. The default is the last 30 days.</p>
          <div className="statement-date-range">
            <label>From<input type="date" value={statementStartDate} max={statementEndDate || todayDate} onChange={(event) => setStatementStartDate(event.target.value)} /></label>
            <ArrowRight size={16} />
            <label>To<input type="date" value={statementEndDate} min={statementStartDate} max={todayDate} onChange={(event) => setStatementEndDate(event.target.value)} /></label>
          </div>
          <div className="statement-period-label">{displayDate(statementStartDate)} – {displayDate(statementEndDate)}</div>
          <div className="statement-stats">
            <div><span>Money in</span><strong>{money(statementTotals.income, currency)}</strong></div>
            <div><span>Money out</span><strong>{money(statementTotals.spending, currency)}</strong></div>
            <div><span>Transactions</span><strong>{statementTransactions.length}</strong></div>
          </div>
          <div className="statement-preview" aria-live="polite">
            {statementLoading ? <div className="statement-message">Loading statement…</div>
              : statementError ? <div className="statement-message statement-error">{statementError}</div>
                : statementTransactions.length ? statementTransactions.map((transaction) => <div className="statement-row" key={transaction.id}>
                  <div><strong>{transaction.title}</strong><span>{displayDate(transaction.created_at.slice(0, 10))} · {transaction.category}</span></div>
                  <strong className={transaction.direction === 'in' ? 'statement-income' : ''}>{transaction.direction === 'in' ? '+' : '−'}{money(transaction.amount_cents, currency)}</strong>
                </div>)
                  : <div className="statement-message">No transactions in this date range.</div>}
          </div>
          {statementDownloadStatus && <div className="statement-download-status" role="status">{statementDownloadStatus}</div>}
          <button className="statement-download" onClick={downloadStatementPdf} disabled={statementLoading || statementDownloading || Boolean(statementError)}><Download size={16} /> {statementDownloading ? 'Preparing PDF…' : 'Download PDF statement'}</button>
        </section>
      </div>}
      {cardsOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCardsOpen(false) }}>
        <section className="cards-modal" role="dialog" aria-modal="true" aria-labelledby="cards-title">
          <div className="cards-modal-top"><div><div className="eyebrow">YOUR WALLET</div><h2 id="cards-title">Your cards</h2></div><button className="icon-button" title="Close" onClick={() => setCardsOpen(false)}><X size={19} /></button></div>
          <p className="cards-description">Your TizPay card preview and security controls.</p>
          <div className={`visa-card ${cardFrozen ? 'visa-card-frozen' : ''}`}>
            <div className="visa-card-top"><div className="visa-brand"><span className="visa-brand-mark"><img src="/tizpay-mark.png" alt="" /></span><span>tiz<span>pay</span></span></div><span className="visa-contactless">)))</span></div>
            <div className="visa-chip"><span /></div>
            <div className="visa-number" aria-label="Card number">
              <span>4242</span><span>{cardDetailsVisible ? '5618' : '••••'}</span><span>{cardDetailsVisible ? '0395' : '••••'}</span><span>1842</span>
            </div>
            <div className="visa-card-bottom"><div><small>CARD HOLDER</small><strong>{ownerName.toUpperCase()}</strong></div><div><small>EXPIRES</small><strong>08/29</strong></div><div><small>CVC</small><strong>{cardDetailsVisible ? '482' : '•••'}</strong></div><span className="visa-wordmark">VISA</span></div>
            {cardFrozen && <div className="frozen-overlay"><Snowflake size={17} /> CARD FROZEN</div>}
          </div>
          <div className="card-security-note"><ShieldCheck size={15} /><span>This card is a visual preview only and is not connected to a payment network.</span></div>
          <div className="card-controls">
            <button className="card-detail-toggle" onClick={() => setCardDetailsVisible((visible) => !visible)}>{cardDetailsVisible ? <EyeOff size={16} /> : <Eye size={16} />}{cardDetailsVisible ? 'Hide preview details' : 'Reveal preview details'}<span>{cardDetailsVisible ? '••••' : '••••'}</span></button>
            <button className={`freeze-card-button ${cardFrozen ? 'is-frozen' : ''}`} onClick={() => setCardFrozen((frozen) => !frozen)}><Snowflake size={17} /><span><strong>{cardFrozen ? 'Unfreeze card' : 'Freeze card'}</strong><small>{cardFrozen ? 'Resume card use' : 'Temporarily lock this card'}</small></span><span className={`freeze-switch ${cardFrozen ? 'switch-on' : ''}`}><i /></span></button>
          </div>
          <p className="card-preview-note">Card details are illustrative only. No real card or payment network is connected.</p>
        </section>
      </div>}
      <div className="tizchat-widget">
        {chatOpen && <section className="tizchat-panel" aria-label="TizChat assistant">
          <header className="tizchat-header">
            <span className="tizchat-avatar"><Bot size={19} /></span>
            <div className="tizchat-heading"><strong>TizChat</strong><span><i /> Here to help</span></div>
            <button className="tizchat-close" aria-label="Close TizChat" onClick={() => setChatOpen(false)}><X size={17} /></button>
          </header>
          <div className="tizchat-messages" aria-live="polite">
            {chatMessages.map((message, index) => <div className={`tizchat-message ${message.role}`} key={`${message.role}-${index}`}>
              {message.role === 'assistant' && <span className="message-avatar"><Bot size={13} /></span>}
              <p>{message.text}</p>
            </div>)}
            {chatMessages.length === 1 && <div className="tizchat-quick-actions">
              <button onClick={() => { setChatOpen(false); setTransferOpen(true) }}>Send money</button>
              <button onClick={() => { setChatOpen(false); setReceiveOpen(true) }}>Receive money</button>
            </div>}
            <div ref={chatEndRef} />
          </div>
          <form className="tizchat-composer" onSubmit={sendChatMessage}>
            <input aria-label="Message TizChat" placeholder="Ask about your wallet…" value={chatDraft} onChange={(event) => setChatDraft(event.target.value)} />
            <button aria-label="Send message" type="submit" disabled={!chatDraft.trim()}><Send size={16} /></button>
          </form>
          <div className="tizchat-footnote">TizChat is an automated support assistant.</div>
        </section>}
        <button className={`tizchat-launcher ${chatOpen ? 'chat-is-open' : ''}`} aria-label={chatOpen ? 'Close TizChat' : 'Open TizChat'} aria-expanded={chatOpen} onClick={() => setChatOpen((open) => !open)}>
          {chatOpen ? <X size={20} /> : <MessageCircle size={20} />}<span>TizChat</span>
        </button>
      </div>
    </div>
    )
  )
}

function LandingPage({ onLogin, onSignup }) {
  const features = [
    { icon: <CircleDollarSign size={20} />, title: 'Wallet overview', text: 'See your balance and money-in and money-out totals together.' },
    { icon: <ArrowLeftRight size={20} />, title: 'Activity in one place', text: 'Browse, search, and review wallet activity in a simple timeline.' },
    { icon: <FileText size={20} />, title: 'Useful everyday tools', text: 'Explore statements, account settings, and a wallet-card preview.' },
    { icon: <ShieldCheck size={20} />, title: 'Wallet tools', text: 'Explore wallet actions with simulated funds—no real payments are processed.' },
  ]
  const faqs = [
    { question: 'What is TizPay?', answer: 'TizPay is a personal wallet app for viewing balances, activity, and account tools.' },
    { question: 'Can I send or receive real money?', answer: 'No. Transfers, top-ups, and card details are simulated. No payment network or real card is connected.' },
    { question: 'What happens when I create an account?', answer: 'You can sign in to a private wallet. Use test information only; do not add real payment details or funds.' },
  ]

  return (
    <main className="marketing-page" id="home">
      <header className="marketing-header">
        <div className="marketing-header-inner">
          <a className="marketing-brand" href="#home" aria-label="TizPay home">
            <img src="/tizpay-logo.png" alt="TizPay" />
          </a>
          <nav className="marketing-nav" aria-label="Main navigation">
            <a href="#features">Features <ChevronDown size={14} /></a>
            <a href="#about">About</a>
            <a href="#security">Security</a>
            <a href="#faq">FAQ</a>
            <a href="#contact">Contact</a>
          </nav>
          <div className="marketing-actions">
            <button className="marketing-login" onClick={onLogin}>Login</button>
            <button className="marketing-start" onClick={onSignup}>Get Started <ArrowRight size={16} /></button>
          </div>
        </div>
      </header>

      <section className="marketing-hero" aria-labelledby="marketing-title">
        <div className="marketing-hero-copy">
          <p className="marketing-kicker"><Sparkles size={16} /> OFFICIAL <i /> TIZPAY <i /> WALLET</p>
          <h1 id="marketing-title">Your money,<br />made <span>clear.</span></h1>
          <p className="marketing-hero-description">A personal wallet dashboard to follow balances, review activity, and explore everyday money tools—all in one place.</p>
          <div className="marketing-hero-actions">
            <button className="marketing-start marketing-primary-cta" onClick={onSignup}>Create your account <ArrowRight size={17} /></button>
            <button className="marketing-watch-cta" onClick={onLogin}><span><ArrowRight size={16} /></span> Sign in to explore</button>
          </div>
          <div className="marketing-hero-points">
            <span><ShieldCheck size={22} /> Account-based<br />wallet access</span>
            <span><ArrowLeftRight size={22} /> Activity in<br />one view</span>
            <span><CircleDollarSign size={22} /> Simulated<br />funds only</span>
          </div>
          <p className="marketing-payment-notice">Wallet activity is simulated. TizPay does not process real payments or transfers.</p>
        </div>

        <div className="marketing-hero-visual" role="img" aria-label="Illustration of the TizPay wallet preview with an example balance and simulated activity">
          <div className="hero-visual-glow" />
          <div className="hero-float-icon hero-send-icon"><Send size={23} /></div>
          <div className="hero-float-icon hero-shield-icon"><ShieldCheck size={25} /></div>
          <div className="hero-phone">
            <div className="hero-phone-camera" />
            <div className="hero-phone-screen">
              <div className="hero-phone-header"><img src="/tizpay-mark.png" alt="" /><strong>TizPay</strong><Bell size={16} /></div>
              <div className="hero-balance-card">
                <span>PREVIEW BALANCE</span>
                <strong>$2,750.00</strong>
                <small>Simulated funds</small>
              </div>
              <div className="hero-shortcuts">
                <span><Send size={15} />Send</span>
                <span><ArrowDownLeft size={16} />Receive</span>
                <span><CircleDollarSign size={16} />Add</span>
              </div>
              <div className="hero-activity-heading"><strong>Recent activity</strong><small>PREVIEW</small></div>
              <div className="hero-activity-row"><i className="activity-in"><ArrowDownRight size={14} /></i><span><strong>Example deposit</strong><small>Today · Illustrative</small></span><b>+$200</b></div>
              <div className="hero-activity-row"><i><ArrowUpRight size={14} /></i><span><strong>Example transfer</strong><small>Yesterday · Illustrative</small></span><b>−$50</b></div>
              <div className="hero-phone-footnote">Illustrative preview · not a real account</div>
            </div>
          </div>
          <div className="hero-wallet-card">
            <div className="hero-wallet-card-top"><img src="/tizpay-mark.png" alt="" /><strong>TizPay</strong><span>PREVIEW</span></div>
            <div className="hero-wallet-chip" />
            <div className="hero-wallet-number">•••• &nbsp; •••• &nbsp; •••• &nbsp; 0000</div>
            <div className="hero-wallet-card-foot"><span>WALLET CARD</span><strong>NOT FOR PAYMENTS</strong></div>
          </div>
          <span className="hero-visual-note">Illustrative data only</span>
        </div>
      </section>

      <section className="marketing-section marketing-features" id="features" aria-labelledby="features-title">
        <div className="marketing-section-heading">
          <p className="marketing-section-kicker">A CLEARER EVERYDAY VIEW</p>
          <h2 id="features-title">The essentials, all together.</h2>
          <p>Explore a simple wallet experience with helpful tools for keeping your activity in view.</p>
        </div>
        <div className="marketing-feature-grid">
          {features.map((feature) => (
            <article className="marketing-feature-card" key={feature.title}>
              <span className="marketing-feature-icon">{feature.icon}</span>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="marketing-about-section" id="about" aria-labelledby="about-title">
        <div className="marketing-about-mark"><img src="/tizpay-mark.png" alt="" /></div>
        <div>
          <p className="marketing-section-kicker">ABOUT TIZPAY</p>
          <h2 id="about-title">A calmer way to understand your wallet.</h2>
          <p>TizPay brings a wallet snapshot, recent activity, and account tools into one straightforward app. Balances, transfers, and card details are simulated; TizPay is not a payment service.</p>
        </div>
      </section>

      <section className="marketing-security-section" id="security" aria-labelledby="security-title">
        <div>
          <p className="marketing-section-kicker">SECURITY &amp; PRIVACY</p>
          <h2 id="security-title">Thoughtful safeguards. Honest limits.</h2>
          <p>Passwords are stored as secure hashes, and private wallet actions require an authenticated account. This app does not process payments. Don’t use real payment details or funds.</p>
        </div>
        <span className="marketing-security-icon"><ShieldCheck size={32} /></span>
      </section>

      <section className="marketing-section marketing-faq" id="faq" aria-labelledby="faq-title">
        <div className="marketing-section-heading">
          <p className="marketing-section-kicker">GOOD TO KNOW</p>
          <h2 id="faq-title">Frequently asked questions</h2>
        </div>
        <div className="marketing-faq-list">
          {faqs.map((item) => (
            <details key={item.question}>
              <summary>{item.question}<ChevronDown size={17} /></summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="marketing-bottom-cta" id="contact" aria-labelledby="contact-title">
        <div>
          <p className="marketing-section-kicker">YOUR MONEY, MADE CLEAR</p>
          <h2 id="contact-title">Take a look around.</h2>
          <p>Create an account to explore the TizPay wallet. Wallet activity uses simulated funds; no real money is involved.</p>
        </div>
        <button className="marketing-start" onClick={onSignup}>Get Started <ArrowRight size={16} /></button>
      </section>

      <footer className="marketing-footer">
        <a className="marketing-brand" href="#home" aria-label="TizPay home"><img src="/tizpay-logo.png" alt="TizPay" /></a>
        <span>© 2025 TizPay · Official wallet app</span>
        <a href="#security">Security &amp; payment details</a>
      </footer>
    </main>
  )
}

function TransactionRow({ transaction, currency, index }) {
  const icon = transaction.category === 'Income' ? <ArrowDownRight size={17} />
    : transaction.category === 'Transfer' ? <ArrowLeftRight size={16} />
      : transaction.category === 'Food & drink' ? <Coffee size={16} />
        : transaction.category === 'Subscriptions' ? <Headphones size={16} />
          : <ShoppingBag size={16} />
  const date = new Date(transaction.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return <div className="transaction-row" style={{ '--row-index': index }}>
    <div className={`transaction-icon ${transaction.direction === 'in' ? 'income-icon' : ''}`}>{icon}</div>
    <div className="transaction-copy"><strong>{transaction.title}</strong><span>{transaction.category}</span></div>
    <span className="transaction-date">{date}</span>
    <span className={`transaction-amount ${transaction.direction === 'in' ? 'amount-in' : ''}`}>{transaction.direction === 'in' ? '+' : '−'}{money(transaction.amount_cents, currency)}</span>
  </div>
}

export default App

createRoot(document.getElementById('root')).render(<App />)