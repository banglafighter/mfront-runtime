import axios, { AxiosHeaders, type AxiosProgressEvent, type AxiosRequestConfig, type AxiosResponse } from "axios"
import type { HTTPClient, HTTPContext, HTTPHeaders, HTTPProgress, HTTPRequest, HTTPResponse } from "./http-types.ts"
import { HTTPUtil } from "./http-util.ts"
import { HTTPHeader } from "./http-header.ts"
import { HTTPMethod } from "./http-method.ts"
import { HTTPResponseType } from "./http-response-type.ts"
import { MimeType } from "./mime-type.ts"

export class AxiosHTTPClient implements HTTPClient {
    private getAppContext?: () => HTTPContext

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
            const result = await this.execute(request, context)
            if (result.isCancelled) {
                await request.onCancel?.()
            } else if (result.error) {
                await request.onError?.(result.error, result)
            } else if (result.downloadFileName) {
                await request.onDownload?.(result.downloadFileName)
            } else {
                await request.onSuccess?.(result.body, result)
            }
            return result
        } finally {
            if (showLoader) {
                context?.stopLoading()
            }
            await options.onFinally?.()
        }
    }

    private async execute<T>(request: HTTPRequest<T> & { url: string }, context?: HTTPContext): Promise<HTTPResponse<T>> {
        const result: HTTPResponse<T> = { isSuccess: false, statusCode: 0, headers: {} }
        try {
            request.signal?.throwIfAborted()
            await request.onStart?.(request)
            request.signal?.throwIfAborted()
            if (!request.isAbsoluteUrl && request.baseURL === undefined) {
                request.baseURL = context?.config.apiBaseUrl
            }

            const response = await axios.request(this.prepareRequest(request))
            await this.prepareResponse(response, request, result)
        } catch (cause) {
            result.isSuccess = false
            result.isCancelled = request.signal?.aborted || axios.isCancel(cause)
            result.message = cause instanceof Error ? cause.message : "Request failed"
            result.error = { statusCode: result.statusCode, message: result.message, cause: cause }
        }
        return result
    }

    private prepareRequest<T>(options: HTTPRequest<T> & { url: string }): AxiosRequestConfig {
        const { url, signal, download, params, data } = options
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
        return {
            url, method, params, signal,
            baseURL: options.baseURL,
            headers: requestHeaders,
            data: body,
            timeout: options.timeout,
            responseType: binary ? HTTPResponseType.arrayBuffer : type,
            paramsSerializer: { indexes: null },
            onUploadProgress: this.progress(options.onUploadProgress),
            onDownloadProgress: this.progress(options.onDownloadProgress),
            validateStatus: () => true,
        }
    }

    private async prepareResponse<T>(response: AxiosResponse, options: HTTPRequest<T>, result: HTTPResponse<T>): Promise<void> {
        const { signal, download } = options
        const type = download ? HTTPResponseType.blob : options.responseType
        const statusCode = response.status
        result.statusCode = statusCode
        const headers = result.headers
        for (const [name, value] of Object.entries(response.headers)) {
            if (value != null) {
                headers[name.toLowerCase()] = String(value)
            }
        }
        signal?.throwIfAborted()
        const isSuccess = statusCode >= 200 && statusCode < 300
        result.isSuccess = isSuccess
        if (statusCode === 204 || (options.method === HTTPMethod.head && isSuccess)) {
            return
        }
        let content = response.data
        if ((type === HTTPResponseType.blob || type === HTTPResponseType.arrayBuffer) && ArrayBuffer.isView(content)) {
            content = new Uint8Array(content.buffer, content.byteOffset, content.byteLength).slice().buffer
        }
        if (type === HTTPResponseType.blob && !(content instanceof Blob)) {
            content = new Blob([content], { type: headers[HTTPHeader.contentType.toLowerCase()] })
        }
        if (download && content instanceof Blob) {
            const file = await HTTPUtil.handleDownload(content, headers, download, isSuccess, signal)
            result.downloadFileName = file.downloadFileName
            result.body = file.body
        } else {
            result.body = content
        }
        if (!isSuccess) {
            result.message = response.statusText || "HTTP " + statusCode
            result.error = { statusCode, message: result.message }
        }
    }

    private progress(callback?: (event: HTTPProgress) => void) {
        if (callback) {
            return ({ loaded, total }: AxiosProgressEvent) => {
                const percent = total ? Math.min(100, Math.round(loaded * 100 / total)) : undefined
                callback({ loaded, total, percent })
            }
        }
    }
}
