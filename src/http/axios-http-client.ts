import axios, { AxiosHeaders, type AxiosProgressEvent } from "axios"
import type { HTTPClient, HTTPContext, HTTPHeaders, HTTPProgress, HTTPRequest, HTTPResponse } from "./http-types.ts"
import { HTTPUtil } from "./http-util.ts"
import { HTTPHeader } from "./http-header.ts"
import { HTTPMethod } from "./http-method.ts"
import { HTTPResponseType } from "./http-response-type.ts"
import { MimeType } from "./mime-type.ts"

function progress(callback?: (event: HTTPProgress) => void) {
    if (callback) {
        return ({ loaded, total }: AxiosProgressEvent) => {
            const percent = total ? Math.min(100, Math.round(loaded * 100 / total)) : undefined
            callback({ loaded, total, percent })
        }
    }
}

export class AxiosHTTPClient implements HTTPClient {
    getAppContext?: () => HTTPContext

    setAppContext(getContext: () => HTTPContext): void {
        this.getAppContext = getContext
    }

    get<T = unknown>(url: string, options?: HTTPRequest<T>) {
        return this.request<T>(url, { ...options, method: HTTPMethod.get })
    }

    post<T = unknown>(url: string, options?: HTTPRequest<T>) {
        return this.request<T>(url, { ...options, method: HTTPMethod.post })
    }

    put<T = unknown>(url: string, options?: HTTPRequest<T>) {
        return this.request<T>(url, { ...options, method: HTTPMethod.put })
    }

    delete<T = unknown>(url: string, options?: HTTPRequest<T>) {
        return this.request<T>(url, { ...options, method: HTTPMethod.delete })
    }

    async request<T = unknown>(url: string, options: HTTPRequest<T> = {}): Promise<HTTPResponse<T>> {
        const context = this.getAppContext?.()
        const request = { ...options, url: url }
        const showLoader = options.showLoader !== false && !options.signal?.aborted

        if (showLoader) {
            context?.startLoading()
        }

        try {
            if (!request.signal?.aborted) {
                await options.onStart?.(request)
            }
            if (!request.isAbsoluteUrl && request.baseURL === undefined) {
                request.baseURL = context?.config.apiBaseUrl
            }

            const result = await this.execute<T>(request.url, request)
            if (result.isCancelled) {
                await request.onCancel?.()
            } else if (!result.isSuccess) {
                const error = result.error ?? { statusCode: result.statusCode, message: result.message ?? "Request failed" }
                await request.onError?.(error, result)
            } else if (result.downloadFileName) {
                await request.onDownload?.(result.downloadFileName)
            } else {
                await request.onSuccess?.(result.body as T, result)
            }
            return result
        } finally {
            if (showLoader) {
                context?.stopLoading()
            }
            await options.onFinally?.()
        }
    }

    private async execute<T>(url: string, options: HTTPRequest<T>): Promise<HTTPResponse<T>> {
        const { signal, download, params, data } = options
        let statusCode = 0
        const headers: HTTPHeaders = {}
        try {
            signal?.throwIfAborted()
            const hasJson = Object.hasOwn(options, "json")
            const hasBody = hasJson || data !== undefined || options.text !== undefined
            const method = options.method ?? (hasBody ? HTTPMethod.post : HTTPMethod.get)
            if ([hasJson, data !== undefined, options.text !== undefined].filter(Boolean).length > 1) {
                throw new TypeError("Supply only one of json, data or text")
            }
            if (hasBody && (method === HTTPMethod.get || method === HTTPMethod.head)) {
                throw new TypeError(method + " cannot contain a request body")
            }

            const requestHeaders = new AxiosHeaders(options.headers)
            let body: FormData | string | undefined
            if (data !== undefined) {
                requestHeaders.delete(HTTPHeader.contentType)
                body = HTTPUtil.jsonToFormData(data)
            } else if (options.text !== undefined) {
                requestHeaders.set(HTTPHeader.contentType, MimeType.text, false)
                body = options.text
            } else if (hasJson) {
                requestHeaders.set(HTTPHeader.contentType, MimeType.json)
                body = JSON.stringify(options.json)
                if (body === undefined) {
                    throw new TypeError("Invalid JSON request body")
                }
            }

            const type = download ? HTTPResponseType.blob : options.responseType
            const binary = type === HTTPResponseType.blob || type === HTTPResponseType.arrayBuffer
            const response = await axios.request({
                url, method, params, signal,
                baseURL: options.baseURL,
                headers: requestHeaders,
                data: body,
                timeout: options.timeout,
                responseType: binary ? HTTPResponseType.arrayBuffer : type,
                paramsSerializer: { indexes: null },
                onUploadProgress: progress(options.onUploadProgress),
                onDownloadProgress: progress(options.onDownloadProgress),
                validateStatus: () => true,
            })
            statusCode = response.status
            for (const [name, value] of Object.entries(response.headers)) {
                if (value != null) {
                    headers[name.toLowerCase()] = String(value)
                }
            }
            signal?.throwIfAborted()
            const isSuccess = statusCode >= 200 && statusCode < 300
            const result: HTTPResponse<T> = { isSuccess, statusCode, headers }
            let content = response.data
            if (binary && ArrayBuffer.isView(content)) {
                content = new Uint8Array(content.buffer, content.byteOffset, content.byteLength).slice().buffer
            }
            if (type === HTTPResponseType.blob && !(content instanceof Blob)) {
                content = new Blob([content], { type: headers[HTTPHeader.contentType.toLowerCase()] })
            }
            if (download && content instanceof Blob) {
                const file = await HTTPUtil.handleDownload(content, headers, download, isSuccess && statusCode !== 204, signal)
                result.downloadFileName = file.downloadFileName
                result.body = file.body
            } else {
                result.body = content
            }
            if (!isSuccess) {
                result.message = response.statusText || "HTTP " + statusCode
                result.error = { statusCode, message: result.message }
            }
            return result
        } catch (cause) {
            const isCancelled = signal?.aborted || axios.isCancel(cause)
            const message = cause instanceof Error ? cause.message : "Request failed"
            return { isSuccess: false, statusCode, headers, isCancelled, message, error: { statusCode, message, cause } }
        }
    }
}
