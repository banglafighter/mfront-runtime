import type { HTTPHeaders } from "./http-types.ts"
import { HTTPHeader } from "./http-header.ts"

export class HTTPUtil {
    static jsonToFormData(data: FormData | Record<string, unknown>): FormData {
        if (data instanceof FormData) {
            return data
        }

        const form = new FormData()
        for (const [name, value] of Object.entries(data)) {
            if (value === undefined) {
                continue
            }
            if (value instanceof Blob) {
                form.append(name, value)
            } else if (Array.isArray(value) && value.length && value.every(item => item instanceof Blob)) {
                for (const file of value) {
                    form.append(name, file)
                }
            } else if (typeof value === "object") {
                form.append(name, JSON.stringify(value))
            } else {
                form.append(name, String(value))
            }
        }
        return form
    }

    private static getFileName(disposition: string, fallback: string) {
        const encoded = /filename\*\s*=\s*UTF-8'[^']*'([^;]+)/i.exec(disposition)
        const plain = /filename\s*=\s*(?:"([^"]+)"|([^;]+))/i.exec(disposition)
        let name = encoded?.[1] || plain?.[1] || plain?.[2]
        if (name) {
            try {
                name = decodeURIComponent(name.trim())
            } catch {
                // Keep literal percent signs in filenames.
            }
        }
        return (name || fallback).split(/[\\/]/).pop()?.replace(/[\x00-\x1f<>:"|?*]/g, "_").trim().replace(/[. ]+$/, "") || "download"
    }

    static async handleDownload(blob: Blob, headers: HTTPHeaders, download: boolean | string, success: boolean, signal?: AbortSignal) {
        const disposition = headers[HTTPHeader.contentDisposition.toLowerCase()] ?? headers[HTTPHeader.contentDisposition] ?? ""
        const contentType = headers[HTTPHeader.contentType.toLowerCase()] || headers[HTTPHeader.contentType] || blob.type
        if (!success || !/^\s*attachment\b/i.test(disposition)) {
            if (/[/+]json(?:\s*;|$)/i.test(contentType)) {
                const text = await blob.text()
                return { body: text ? JSON.parse(text) : null }
            }
            return { body: blob }
        }

        signal?.throwIfAborted()
        const filename = HTTPUtil.getFileName(disposition, typeof download === "string" ? download : "download")
        const link = document.createElement("a")
        const url = URL.createObjectURL(blob)
        try {
            link.href = url
            link.download = filename
            document.body.appendChild(link)
            link.click()
        } finally {
            link.remove()
            setTimeout(() => URL.revokeObjectURL(url), 1000)
        }
        return { downloadFileName: filename }
    }
}
