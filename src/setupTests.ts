import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'
import { vi } from 'vitest'

// Rendering a whole page or dialog can outlast the default 1s wait on a busy machine
configure({ asyncUtilTimeout: 4000 })

// Node 24 compatibility: Mock AbortController/AbortSignal for React Router
if (typeof global.AbortController === 'undefined') {
  const MockAbortSignal = class extends EventTarget {
    aborted = false
    onabort: ((this: AbortSignal, ev: Event) => any) | null = null
    reason: any = undefined
    throwIfAborted() {}
    static abort() { return new MockAbortSignal() as AbortSignal }
  }
  
  global.AbortController = class {
    signal = new MockAbortSignal() as AbortSignal
    abort() {}
  } as any
  
  global.AbortSignal = MockAbortSignal as any
}

// Mock matchMedia for MUI
Object.defineProperty(window, 'matchMedia', {
  value: () => ({
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  })
})

// Mock localStorage for Node 25 compatibility
class LocalStorageMock implements Storage {
  private store: Record<string, string> = {}

  clear() {
    this.store = {}
  }

  getItem(key: string) {
    return this.store[key] || null
  }

  setItem(key: string, value: string) {
    this.store[key] = String(value)
  }

  removeItem(key: string) {
    delete this.store[key]
  }

  get length() {
    return Object.keys(this.store).length
  }

  key(index: number) {
    const keys = Object.keys(this.store)
    return keys[index] || null
  }
}

Object.defineProperty(window, 'localStorage', {
  value: new LocalStorageMock(),
  writable: true
})

Object.defineProperty(window, 'sessionStorage', {
  value: new LocalStorageMock(),
  writable: true
})

// Mock environment variables
Object.defineProperty(window, '_env_', {
  value: {
    GOOGLE_CLIENT_ID: 'test-client-id',
    GITHUB_CLIENT_ID: 'test-client-id',
    EMAIL_VERIFICATION_RESEND_COOLDOWN_SECONDS: '120',
    GAMES_URL: 'http://localhost:8000',
    AUTH_URL: 'http://localhost:8001'
  }
})

// jsdom has no scrolling; paging scrolls the window to the top
window.scrollTo = vi.fn() as typeof window.scrollTo
Element.prototype.scrollIntoView = vi.fn()
