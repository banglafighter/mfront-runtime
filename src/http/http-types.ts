import type { HTTPMethod } from "./http-method.ts"
import type { HTTPResponseType } from "./http-response-type.ts"

export type HTTPHeaders = Record<string, string>
export type HTTPParam = string | number | boolean | null | undefined
export type HTTPParams = Record<string, HTTPParam | readonly HTTPParam[]>

export interface HTTPProgress {
    loaded: number
    total?: number
    percent?: number
}

export interface HTTPError {
    statusCode: number
    message: string
    cause?: unknown
}

export interface HTTPResponse<T = unknown> {
    isSuccess: boolean
    statusCode: number
    headers: HTTPHeaders
    body?: T
    message?: string
    error?: HTTPError
    isCancelled?: boolean
    downloadFileName?: string
}

export interface HTTPRequest<T = unknown> {
    method?: HTTPMethod
    baseURL?: string
    isAbsoluteUrl?: boolean
    params?: HTTPParams
    json?: unknown
    text?: string
    data?: FormData | Record<string, unknown>
    headers?: HTTPHeaders
    timeout?: number
    responseType?: HTTPResponseType
    signal?: AbortSignal
    showLoader?: boolean
    download?: boolean | string
    onStart?: (request: HTTPRequest<T> & { url: string }) => void | Promise<void>
    onSuccess?: (body: T | undefined, response: HTTPResponse<T>) => void
    onError?: (error: HTTPError, response: HTTPResponse<T>) => void
    onDownload?: (filename: string) => void
    onCancel?: () => void
    onFinally?: () => void
    onUploadProgress?: (progress: HTTPProgress) => void
    onDownloadProgress?: (progress: HTTPProgress) => void
}

export interface HTTPContext {
    config: { apiBaseUrl?: string }
    startLoading(): void
    stopLoading(): void
}

export interface HTTPClient {
    setAppContext(getContext: () => HTTPContext): void
    request<T = unknown>(url: string, options?: HTTPRequest<T>): Promise<HTTPResponse<T>>
    get<T = unknown>(url: string, options?: HTTPRequest<T>): Promise<HTTPResponse<T>>
    post<T = unknown>(url: string, options?: HTTPRequest<T>): Promise<HTTPResponse<T>>
    put<T = unknown>(url: string, options?: HTTPRequest<T>): Promise<HTTPResponse<T>>
    delete<T = unknown>(url: string, options?: HTTPRequest<T>): Promise<HTTPResponse<T>>
}
