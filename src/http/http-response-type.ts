export const HTTPResponseType = {
    json: "json",
    text: "text",
    blob: "blob",
    arrayBuffer: "arraybuffer",
} as const

export type HTTPResponseType = typeof HTTPResponseType[keyof typeof HTTPResponseType]
